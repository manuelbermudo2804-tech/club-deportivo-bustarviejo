import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();

    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (user.role !== 'admin') {
      return Response.json({ error: 'Forbidden: Admin access required' }, { status: 403 });
    }

    // Configuración de temporada activa y validaciones
    const configs = await base44.asServiceRole.entities.SeasonConfig.list();
    const activeConfigs = configs.filter((c) => c.activa === true);
    if (activeConfigs.length !== 1) {
      return Response.json({ error: 'Debe existir exactamente una SeasonConfig activa. No se ha modificado ningún jugador ni se han enviado avisos.' }, { status: 409 });
    }
    const activeConfig = activeConfigs[0];
    if (!activeConfig.permitir_renovaciones) {
      return Response.json({ error: 'La opción permitir_renovaciones está desactivada' }, { status: 400 });
    }
    const temporada = activeConfig.temporada;

    // Renovación por equipos: solo se preparan (y avisan) los equipos ya abiertos.
    const porEquipos = activeConfig.renovaciones_por_equipos === true;
    const equiposAbiertos = Array.isArray(activeConfig.renovaciones_equipos_abiertos) ? activeConfig.renovaciones_equipos_abiertos : [];
    const jugadoresAbiertos = Array.isArray(activeConfig.renovaciones_jugadores_abiertos) ? activeConfig.renovaciones_jugadores_abiertos : [];
    if (porEquipos && equiposAbiertos.length === 0 && jugadoresAbiertos.length === 0) {
      return Response.json({ error: 'Has elegido abrir solo a algunos, pero no hay ningún equipo ni jugador abierto todavía.' }, { status: 400 });
    }
    const plazosEquipo = Array.isArray(activeConfig.renovaciones_plazos_por_equipo) ? activeConfig.renovaciones_plazos_por_equipo : [];
    const fechaLimiteJugador = (p) => {
      const categoria = String(p.categoria_principal || p.deporte || '').trim();
      return plazosEquipo.find((x) => String(x.equipo || '').trim() === categoria)?.fecha_limite || activeConfig.fecha_limite_renovaciones || null;
    };
    const equipoAbierto = (p) => {
      if (!porEquipos) return true;
      if (jugadoresAbiertos.includes(p.id)) return true;
      const categoria = String(p.categoria_principal || p.deporte || '').trim();
      if (!equiposAbiertos.includes(categoria)) return false;
      const fecha = fechaLimiteJugador(p);
      const limite = fecha ? new Date(`${String(fecha).slice(0, 10)}T23:59:59`) : null;
      return !!limite && !Number.isNaN(limite.getTime()) && limite >= new Date();
    };

    // Solo preparar jugadores activos del club para la temporada siguiente.
    // No incluir fichas históricas/inactivas ni desactivar a quienes siguen jugando.
    const allPlayers = await base44.asServiceRole.entities.Player.list('-updated_date', 20000);
    // Incluye también a los que el cambio de temporada dejó inactivos y pendientes de esta temporada.
    const eligiblePlayers = allPlayers.filter((p) => (p.activo === true || (
      p.temporada_renovacion === temporada && ['pendiente', 'renovado'].includes(p.estado_renovacion)
    )) && equipoAbierto(p));
    const adultPlayerEmails = new Set();

    // Preparar cambios
    let updatedCount = 0;
    let skippedNoRenueva = 0;
    const affectedFamilies = new Set();

    for (const p of eligiblePlayers) {
      // ⚠️ FIX: Respetar jugadores ya marcados como "no_renueva" PARA ESTA TEMPORADA
      // (no se les vuelve a marcar pendiente ni se les notifica)
      if (p.estado_renovacion === 'no_renueva' && p.temporada_renovacion === temporada) {
        skippedNoRenueva += 1;
        continue;
      }
      // Ya renovado para esta temporada: no volver a marcarlo pendiente al abrir otro equipo.
      if (p.estado_renovacion === 'renovado' && p.temporada_renovacion === temporada) continue;

      // Ya pendiente y ya avisado de la apertura: no repetir el aviso.
      const yaPendiente = p.temporada_renovacion === temporada && p.estado_renovacion === 'pendiente';
      const enviados = Array.isArray(p.recordatorios_renovacion_enviados) ? p.recordatorios_renovacion_enviados : [];
      if (yaPendiente && enviados.includes('apertura')) continue;

      await base44.asServiceRole.entities.Player.update(p.id, {
        temporada_renovacion: temporada,
        estado_renovacion: 'pendiente',
        // Mantener activo: preparar la temporada siguiente no debe desactivar al jugador actual.
        fecha_renovacion: null,
        recordatorios_renovacion_enviados: [...(yaPendiente ? enviados : []), 'apertura'],
      });
      updatedCount += 1;

      if (p.email_padre) affectedFamilies.add(p.email_padre);
      if (p.email_tutor_2) affectedFamilies.add(p.email_tutor_2);
      // Jugadores +18 que se gestionan solos
      if (p.es_mayor_edad && p.email_jugador) adultPlayerEmails.add(p.email_jugador);
    }

    // Notificar a familias afectadas
    const familiesNotified = [];
    if (updatedCount > 0 && affectedFamilies.size > 0) {
      for (const email of affectedFamilies) {
        if (!email) continue;
        await base44.asServiceRole.entities.AppNotification.create({
          usuario_email: email,
          titulo: 'Es hora de renovar la plaza',
          mensaje: `Ya puedes renovar a tus jugadores para la temporada ${temporada}. Ve a Mis Jugadores y pulsa Renovar/Activar.`,
          tipo: 'importante',
          icono: '🗓️',
          enlace: 'ParentPlayers',
          vista: false,
        });
        try {
          await base44.functions.invoke('sendEmail', {
            to: email,
            subject: `Renovaciones abiertas – Temporada ${temporada}`,
            html: `Hola,<br/><br/>Ya puedes renovar a tus jugadores para la temporada <b>${temporada}</b>.<br/>Entra en la app → <b>Mis Jugadores</b> → <b>Renovar/Activar</b> en cada jugador.<br/><br/>Si necesitas ayuda, responde a este correo.<br/><br/>CD Bustarviejo`,
          });
        } catch (_e) {}
        familiesNotified.push(email);
      }
    }

    // Notificar a jugadores +18 por separado
    const adultPlayersNotified = [];
    if (updatedCount > 0 && adultPlayerEmails.size > 0) {
      for (const email of adultPlayerEmails) {
        if (!email) continue;
        await base44.asServiceRole.entities.AppNotification.create({
          usuario_email: email,
          titulo: '⚽ Es hora de renovar tu plaza',
          mensaje: `Ya puedes renovar tu inscripción para la temporada ${temporada}. Entra en tu panel de jugador para confirmar.`,
          tipo: 'importante',
          icono: '🗓️',
          enlace: 'PlayerDashboard',
          vista: false,
        });
        try {
          await base44.functions.invoke('sendEmail', {
            to: email,
            subject: `⚽ Renovaciones abiertas – Temporada ${temporada}`,
            html: `Hola,<br/><br/>Ya puedes renovar tu inscripción como jugador para la temporada <b>${temporada}</b>.<br/>Entra en la app → Tu panel de jugador → <b>Renovar mi plaza</b>.<br/><br/>Si necesitas ayuda, responde a este correo.<br/><br/>CD Bustarviejo`,
          });
        } catch (_e) {}
        adultPlayersNotified.push(email);
      }
    }

    return Response.json({
      success: true,
      temporada,
      updatedPlayers: updatedCount,
      eligiblePlayers: eligiblePlayers.length,
      skippedNoRenueva,
      familiesNotified: Array.from(new Set(familiesNotified)).length,
      adultPlayersNotified: adultPlayersNotified.length,
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});