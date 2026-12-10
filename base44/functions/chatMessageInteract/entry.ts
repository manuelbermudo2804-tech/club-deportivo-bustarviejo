import { createClientFromRequest } from 'npm:@base44/sdk@0.8.49';

// Interacciones sobre mensajes de chat de grupo que NO son del propio usuario:
// marcar como leído, reaccionar y votar encuestas.
// Solo se permite si el usuario puede LEER el mensaje (misma regla que el chat).
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json();
    const { action, messageIds, messageId, emoji, optionIndex } = body;
    const now = new Date().toISOString();

    // Carga el mensaje con permisos del usuario: si no puede leerlo, no puede tocarlo.
    // El RLS de ChatMessage está desincronizado con grupo_id, así que validamos
    // el acceso igual que chatGetTeamMessages (jugadores reales / categorías que entrena).
    const norm = (s) => (s || '').toString()
      .replace(/\(.*?\)/g, '').replace(/_/g, ' ')
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .trim().replace(/\s+/g, '_').toLowerCase();
    let myGids = null;
    const getMyGids = async () => {
      if (myGids) return myGids;
      const cats = [...(user.categorias_entrena || []), ...(user.categorias_coordina || [])];
      const players = await base44.asServiceRole.entities.Player.filter({
        $or: [{ email_padre: user.email }, { email_tutor_2: user.email }, { email_jugador: user.email }],
        activo: true,
      });
      players.forEach((p) => cats.push(p.categoria_principal, p.deporte, ...(Array.isArray(p.categorias) ? p.categorias : [])));
      myGids = new Set(cats.filter(Boolean).map(norm));
      return myGids;
    };
    const loadAllowed = async (id) => {
      const msg = (await base44.asServiceRole.entities.ChatMessage.filter({ id }))[0];
      if (!msg) return null;
      if (user.role === 'admin' || user.es_coordinador === true) return msg;
      if (msg.remitente_email === user.email) return msg;
      const gids = await getMyGids();
      return gids.has(norm(msg.grupo_id || msg.deporte)) ? msg : null;
    };

    if (action === 'mark_read') {
      const ids = (Array.isArray(messageIds) ? messageIds : []).slice(0, 50);
      let updated = 0;
      for (const id of ids) {
        const msg = await loadAllowed(id);
        if (!msg) continue;
        const leido = msg.leido_por || [];
        if (leido.some((l) => l.email === user.email)) continue;
        await base44.asServiceRole.entities.ChatMessage.update(id, {
          leido_por: [...leido, { email: user.email, nombre: user.full_name, fecha: now }],
        });
        updated++;
      }
      return Response.json({ ok: true, updated });
    }

    if (action === 'delete') {
      const own = (await base44.asServiceRole.entities.ChatMessage.filter({ id: messageId }))[0];
      if (!own) return Response.json({ error: 'Mensaje no encontrado' }, { status: 404 });
      if ((own.remitente_email || '').toLowerCase() !== (user.email || '').toLowerCase()) return Response.json({ error: 'Solo puedes borrar tus mensajes' }, { status: 403 });
      await base44.asServiceRole.entities.ChatMessage.update(messageId, { eliminado: true, mensaje: 'Este mensaje fue eliminado' });
      return Response.json({ ok: true });
    }

    if (action === 'edit') {
      const texto = String(body.mensaje || '').trim();
      if (!texto) return Response.json({ error: 'El mensaje no puede estar vacío' }, { status: 400 });
      const own = (await base44.asServiceRole.entities.ChatMessage.filter({ id: messageId }))[0];
      if (!own || own.eliminado) return Response.json({ error: 'Mensaje no encontrado' }, { status: 404 });
      if ((own.remitente_email || '').toLowerCase() !== (user.email || '').toLowerCase()) return Response.json({ error: 'Solo puedes editar tus mensajes' }, { status: 403 });
      await base44.asServiceRole.entities.ChatMessage.update(messageId, { mensaje: texto, editado: true, fecha_edicion: now });
      return Response.json({ ok: true });
    }

    const msg = await loadAllowed(messageId);
    if (!msg) return Response.json({ error: 'Mensaje no encontrado' }, { status: 404 });

    if (action === 'delete_legacy') {
      // Solo el autor puede borrar su propio mensaje
      if (msg.remitente_email !== user.email) return Response.json({ error: 'Solo puedes borrar tus mensajes' }, { status: 403 });
      await base44.asServiceRole.entities.ChatMessage.update(messageId, { eliminado: true, mensaje: 'Este mensaje fue eliminado' });
      return Response.json({ ok: true });
    }

    if (action === 'react') {
      if (!emoji) return Response.json({ error: 'Falta emoji' }, { status: 400 });
      const reacciones = msg.reacciones || [];
      const ya = reacciones.some((r) => r.user_email === user.email && r.emoji === emoji);
      const nuevas = ya
        ? reacciones.filter((r) => !(r.user_email === user.email && r.emoji === emoji))
        : [...reacciones, { user_email: user.email, user_nombre: user.full_name, emoji, fecha: now }];
      await base44.asServiceRole.entities.ChatMessage.update(messageId, { reacciones: nuevas });
      return Response.json({ ok: true, reacciones: nuevas });
    }

    if (action === 'vote') {
      const campo = msg.encuesta ? 'encuesta' : (msg.poll ? 'poll' : null);
      if (!campo) return Response.json({ error: 'El mensaje no tiene encuesta' }, { status: 400 });
      const poll = msg[campo];
      if (poll.cerrada) return Response.json({ error: 'La encuesta está cerrada' }, { status: 400 });
      // Un voto por persona: sustituye el anterior si ya había votado
      const votos = (poll.votos || []).filter((v) => v.usuario_email !== user.email);
      votos.push({ usuario_email: user.email, usuario_nombre: user.full_name, opcion_index: Number(optionIndex), fecha: now });
      await base44.asServiceRole.entities.ChatMessage.update(messageId, { [campo]: { ...poll, votos } });
      return Response.json({ ok: true });
    }

    // Listas de apuntados (tipo WhatsApp): cada uno se añade o quita a sí mismo
    if (action === 'lista_add' || action === 'lista_remove' || action === 'lista_toggle') {
      if (!msg.lista) return Response.json({ error: 'El mensaje no tiene lista' }, { status: 400 });
      const lista = msg.lista;
      const apuntados = lista.apuntados || [];
      const esAutor = msg.remitente_email === user.email || user.role === 'admin';

      if (action === 'lista_toggle') {
        if (!esAutor) return Response.json({ error: 'Solo quien creó la lista puede cerrarla' }, { status: 403 });
        await base44.asServiceRole.entities.ChatMessage.update(messageId, { lista: { ...lista, cerrada: !lista.cerrada } });
        return Response.json({ ok: true });
      }
      if (lista.cerrada) return Response.json({ error: 'La lista está cerrada' }, { status: 400 });

      if (action === 'lista_add') {
        const nombre = String(body.nombre || '').trim().slice(0, 80);
        if (!nombre) return Response.json({ error: 'Escribe un nombre' }, { status: 400 });
        if (apuntados.some((a) => a.nombre.toLowerCase() === nombre.toLowerCase())) {
          return Response.json({ error: 'Ese nombre ya está en la lista' }, { status: 400 });
        }
        const nuevos = [...apuntados, { nombre, usuario_email: user.email, usuario_nombre: user.full_name, fecha: now }];
        await base44.asServiceRole.entities.ChatMessage.update(messageId, { lista: { ...lista, apuntados: nuevos } });
        return Response.json({ ok: true });
      }

      const idx = Number(body.index);
      const item = apuntados[idx];
      if (!item) return Response.json({ error: 'No encontrado' }, { status: 404 });
      if (item.usuario_email !== user.email && !esAutor) return Response.json({ error: 'Solo puedes quitar tus nombres' }, { status: 403 });
      await base44.asServiceRole.entities.ChatMessage.update(messageId, { lista: { ...lista, apuntados: apuntados.filter((_, i) => i !== idx) } });
      return Response.json({ ok: true });
    }

    return Response.json({ error: 'Acción no soportada' }, { status: 400 });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});