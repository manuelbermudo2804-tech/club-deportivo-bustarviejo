import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();

    if (user?.role !== 'admin') {
      return Response.json({ error: 'Forbidden: Admin access required' }, { status: 403 });
    }

    // Obtener configuración activa
    const configs = await base44.asServiceRole.entities.SeasonConfig.filter({ activa: true });
    if (configs.length !== 1) {
      return Response.json({ message: 'Debe existir exactamente una temporada activa; no se ha modificado ningún jugador', processed: 0 }, { status: 409 });
    }
    const activeConfig = configs[0];

    if (!activeConfig || !activeConfig.permitir_renovaciones) {
      return Response.json({ message: 'No hay renovaciones activas', processed: 0 });
    }

    const hoy = new Date();
    const plazosEquipo = Array.isArray(activeConfig.renovaciones_plazos_por_equipo) ? activeConfig.renovaciones_plazos_por_equipo : [];
    const equiposAbiertos = Array.isArray(activeConfig.renovaciones_equipos_abiertos) ? activeConfig.renovaciones_equipos_abiertos : [];
    const jugadoresAbiertos = Array.isArray(activeConfig.renovaciones_jugadores_abiertos) ? activeConfig.renovaciones_jugadores_abiertos : [];
    const fechaLimiteDe = (p) => {
      const categoria = String(p.categoria_principal || p.deporte || '').trim();
      return plazosEquipo.find((x) => String(x.equipo || '').trim() === categoria)?.fecha_limite || activeConfig.fecha_limite_renovaciones || null;
    };
    const pendientes = (await base44.asServiceRole.entities.Player.filter({
      estado_renovacion: 'pendiente',
      temporada_renovacion: activeConfig.temporada
    })).filter((p) => {
      if (activeConfig.renovaciones_por_equipos === true &&
          !jugadoresAbiertos.includes(p.id) &&
          !equiposAbiertos.includes(String(p.categoria_principal || p.deporte || '').trim())) return false;
      const raw = fechaLimiteDe(p);
      if (!raw) return false;
      const deadline = new Date(`${String(raw).slice(0, 10)}T23:59:59`);
      return !Number.isNaN(deadline.getTime()) && hoy > deadline;
    });

    if (pendientes.length === 0) {
      return Response.json({ message: 'No hay jugadores pendientes de renovación', processed: 0 });
    }

    console.log(`[autoCloseRenewals] ${pendientes.length} jugadores sin renovar`);

    // Marcar como "no_renueva" y desactivar
    const processed = [];
    for (const player of pendientes) {
      await base44.asServiceRole.entities.Player.update(player.id, {
        estado_renovacion: 'no_renueva',
        activo: false,
        fecha_renovacion: new Date().toISOString(),
        observaciones: `${player.observaciones || ''}\n[Sistema] No renovado antes de fecha límite (${fechaLimiteDe(player)})`.trim()
      });
      processed.push({ id: player.id, nombre: player.nombre, deporte: player.deporte, email_padre: player.email_padre });
    }

    // Notificar al admin
    try {
      await base44.asServiceRole.integrations.Core.SendEmail({
        to: 'info@cdbustarviejo.com',
        subject: `🔒 Cierre Automático de Renovaciones - ${processed.length} jugadores no renovados`,
        body: `Se han alcanzado las fechas límite individuales de los equipos.\n\nEl sistema ha procesado automáticamente ${processed.length} jugador(es) que no renovaron:\n\n${processed.map(p => `• ${p.nombre} (${p.deporte}) - Familia: ${p.email_padre}`).join('\n')}\n\nEstos jugadores han sido marcados como "no_renueva" y desactivados.\n\nTemporada: ${activeConfig.temporada}`
      });
    } catch (emailErr) {
      console.error('[autoCloseRenewals] Error enviando email:', emailErr?.message);
    }

    return Response.json({
      success: true,
      processed: processed.length,
      details: processed,
      temporada: activeConfig.temporada
    });
  } catch (error) {
    console.error('[autoCloseRenewals] Error:', error);
    return Response.json({ error: error.message }, { status: 500 });
  }
});