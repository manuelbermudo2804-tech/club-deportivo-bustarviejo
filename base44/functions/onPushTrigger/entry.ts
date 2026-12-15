import { createClientFromRequest } from 'npm:@base44/sdk@0.8.23';
import webpush from 'npm:web-push@3.6.7';

const VAPID_PUBLIC = Deno.env.get('VAPID_PUBLIC_KEY');
const VAPID_PRIVATE = Deno.env.get('VAPID_PRIVATE_KEY');

if (VAPID_PUBLIC && VAPID_PRIVATE) {
  webpush.setVapidDetails('mailto:info@cdbustarviejo.com', VAPID_PUBLIC, VAPID_PRIVATE);
}

const toGroupId = (s) => (s || '').toString().replace(/\(.*?\)/g, '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().replace(/\s+/g, '_').toLowerCase();

// Guarda el aviso en la campana de la app para TODOS los destinatarios
// (tengan o no las push activadas). Los chats tienen su propio contador y se excluyen.
async function saveToBell(base44, emails, title, body, url, tag) {
  if (!emails.length || /^(chat|private|coord|admin|staff)-/.test(tag || '')) return;
  try {
    const sr = base44.asServiceRole.entities.AppNotification;
    const ya = tag ? await sr.filter({ tag }, '-created_date', 2000) : [];
    const yaSet = new Set(ya.map(n => (n.usuario_email || '').toLowerCase()));
    const nuevos = emails.filter(e => e && !yaSet.has(e.toLowerCase())).map(e => ({
      usuario_email: e, titulo: title, mensaje: body || '', tipo: 'info', enlace: url || '/', tag: tag || '', vista: false,
    }));
    for (let i = 0; i < nuevos.length; i += 200) await sr.bulkCreate(nuevos.slice(i, i + 200));
  } catch (e) { console.error('[bell] error', e.message); }
}

// Los chats siguen exactamente igual que siempre (envío uno a uno, sin registro).
const CHAT_TAG = /^(chat|private|coord|admin|staff)-/;
const toB64Url = (k) => (k || '').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

// Envío para todo lo que NO es chat: registra cada entrega (PushDelivery) para saber
// si llegó al móvil, normaliza claves antiguas y envía en bloques en paralelo.
async function sendTracked(base44, subsByEmail, title, body, url, tag, opts) {
  const sr = base44.asServiceRole.entities;
  const sentAt = new Date().toISOString();
  const items = [];
  for (const [email, subs] of Object.entries(subsByEmail)) {
    for (const sub of subs) items.push({ email, sub, deliveryId: crypto.randomUUID() });
  }
  const records = items.map(it => ({
    delivery_id: it.deliveryId, usuario_email: it.email, endpoint_hash: String(it.sub.endpoint).slice(-24),
    user_agent: it.sub.user_agent || '', title, tag: tag || 'notification', source: opts.source || 'onPushTrigger',
    sent_at: sentAt, delivered: false,
  }));
  for (let i = 0; i < records.length; i += 200) {
    try { await sr.PushDelivery.bulkCreate(records.slice(i, i + 200)); } catch (e) { console.error('[delivery] log error', e.message); }
  }

  let sent = 0, failed = 0;
  const errors = [];
  for (let i = 0; i < items.length; i += 6) {
    const batch = items.slice(i, i + 6);
    const results = await Promise.allSettled(batch.map(({ sub, deliveryId }) => webpush.sendNotification(
      { endpoint: sub.endpoint, keys: { auth: toB64Url(sub.auth_key || sub.keys?.auth), p256dh: toB64Url(sub.p256dh_key || sub.keys?.p256dh) } },
      JSON.stringify({
        title, body, tag: tag || 'notification', badgeCount: 1, renotify: true,
        requireInteraction: !!opts.requireInteraction, deliveryId,
        data: { url: url || '/', timestamp: sentAt, deliveryId }
      }),
      { urgency: 'high', TTL: 86400 }
    )));
    results.forEach((r, idx) => {
      if (r.status === 'fulfilled') { sent++; return; }
      failed++;
      const err = r.reason || {};
      errors.push({ deliveryId: batch[idx].deliveryId, msg: `${err.statusCode || ''} ${err.message || ''}`.trim(), sub: batch[idx].sub, code: err.statusCode });
    });
  }

  // Marcar errores y desactivar móviles muertos
  for (let i = 0; i < errors.length; i += 6) {
    await Promise.allSettled(errors.slice(i, i + 6).map(async (e) => {
      if (e.code === 410 || e.code === 404) await sr.PushSubscription.update(e.sub.id, { activa: false });
      const m = await sr.PushDelivery.filter({ delivery_id: e.deliveryId });
      if (m[0]) await sr.PushDelivery.update(m[0].id, { send_error: e.msg.slice(0, 300) });
    }));
  }
  return { sent, failed };
}

async function sendPushToEmails(base44, emails, title, body, url, tag, opts = {}) {
  const uniqueEmails = [...new Set(emails.filter(Boolean))];
  if (opts.bell !== false) await saveToBell(base44, uniqueEmails, title, body, url, tag);
  if (!uniqueEmails.length || !VAPID_PUBLIC || !VAPID_PRIVATE) return { sent: 0, failed: 0 };

  // OPTIMIZACIÓN: filtrar por email en la query en vez de traer TODAS las subs activas.
  // Para listas grandes (anuncios, convocatorias) caemos al modo legacy (1 query global).
  // Para mensajes 1-a-1 (privados, coordinador, admin) usamos queries paralelas pequeñas.
  let targetSubs = [];
  if (uniqueEmails.length <= 5) {
    const subsArrays = await Promise.all(
      uniqueEmails.map(email =>
        base44.asServiceRole.entities.PushSubscription.filter({ usuario_email: email, activa: true })
          .catch(() => [])
      )
    );
    targetSubs = subsArrays.flat();
  } else {
    const allSubs = await base44.asServiceRole.entities.PushSubscription.filter({ activa: true }, '-created_date', 5000);
    targetSubs = allSubs.filter(s => uniqueEmails.includes(s.usuario_email));
  }
  if (targetSubs.length === 0) return { sent: 0, failed: 0 };

  const subsByEmail = {};
  for (const sub of targetSubs) {
    if (!subsByEmail[sub.usuario_email]) subsByEmail[sub.usuario_email] = [];
    subsByEmail[sub.usuario_email].push(sub);
  }

  if (!CHAT_TAG.test(tag || '')) return await sendTracked(base44, subsByEmail, title, body, url, tag, opts);

  let sent = 0, failed = 0;
  for (const [email, subs] of Object.entries(subsByEmail)) {
    // Badge fijo a 1: evita una query de AppNotification POR CADA destinatario,
    // que en chats de grupo (decenas de familias) disparaba el rate limit.
    const badgeCount = 1;

    const payload = JSON.stringify({
      title, body, tag: tag || 'notification', badgeCount, renotify: true, requireInteraction: false,
      data: { url: url || '/', timestamp: new Date().toISOString() }
    });

    for (const sub of subs) {
      try {
        await webpush.sendNotification(
          { endpoint: sub.endpoint, keys: { auth: sub.auth_key, p256dh: sub.p256dh_key } },
          payload, { urgency: 'high', TTL: 86400 }
        );
        sent++;
      } catch (err) {
        failed++;
        if (err.statusCode === 410 || err.statusCode === 404) {
          // Endpoint muerto → desactivar (mantener histórico, no borrar)
          try { await base44.asServiceRole.entities.PushSubscription.update(sub.id, { activa: false }); } catch {}
        }
      }
    }
  }
  return { sent, failed };
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const payload = await req.json().catch(() => ({}));

    // ==========================================
    // 0. ENVÍO DIRECTO desde otras funciones del club (recordatorios, pagos, subvenciones...)
    //    Solo se acepta con la clave interna derivada de la clave privada de push.
    // ==========================================
    if (payload.direct) {
      const raw = new TextEncoder().encode(VAPID_PRIVATE || '');
      const hash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', raw))).map(b => b.toString(16).padStart(2, '0')).join('');
      if (!VAPID_PRIVATE || payload.internal_key !== hash) return Response.json({ error: 'Forbidden' }, { status: 403 });
      const d = payload.direct;
      if (!Array.isArray(d.emails) || !d.title || !d.tag) return Response.json({ error: 'emails, title y tag son obligatorios' }, { status: 400 });
      if (CHAT_TAG.test(d.tag)) return Response.json({ error: 'tag no permitido' }, { status: 400 });
      const result = await sendPushToEmails(base44, d.emails, d.title, d.body || '', d.url || '/', d.tag, {
        bell: d.bell, source: d.source, requireInteraction: d.requireInteraction,
      });
      return Response.json({ type: 'direct', recipients: d.emails.length, ...result });
    }

    const { event, data, old_data } = payload;

    if (!event || !data) return Response.json({ error: 'Missing event/data' }, { status: 400 });

    const entityName = event.entity_name;
    const senderEmail = data.created_by || data.remitente_email || data.autor_email || data.entrenador_email || '';

    // ==========================================
    // 1. CHAT MESSAGES (grupo)
    // ==========================================
    if (entityName === 'ChatMessage') {
      const grupoId = data.grupo_id || data.deporte || '';
      const senderName = data.remitente_nombre || 'Alguien';
      const msgPreview = (data.mensaje || '').substring(0, 80);
      if (!grupoId) return Response.json({ skipped: 'no grupo_id' });

      // Skip automatic callup/cancel/reschedule chat messages — those have their own targeted push to convocados only
      const msgBody = (data.mensaje || '').toLowerCase();
      if (data.tipo === 'entrenador_a_grupo' && (
        msgBody.includes('nueva convocatoria') ||
        msgBody.includes('convocatoria cancelada') ||
        msgBody.includes('convocatoria reprogramada') ||
        msgBody.includes('convocatoria pendiente')
      )) {
        return Response.json({ skipped: 'callup chat notification - push handled separately for convocados only' });
      }

      const normalizedCat = toGroupId(grupoId);
      const [allPlayers, allUsers] = await Promise.all([
        base44.asServiceRole.entities.Player.filter({ activo: true }, '-created_date', 5000),
        base44.asServiceRole.entities.User.list('-created_date', 5000)
      ]);

      const targetEmails = [];
      for (const p of allPlayers) {
        const playerCat = toGroupId(p.categoria_principal || p.deporte || '');
        if (playerCat !== normalizedCat) continue;
        if (p.email_padre) targetEmails.push(p.email_padre);
        if (p.email_tutor_2) targetEmails.push(p.email_tutor_2);
        if (p.email_jugador) targetEmails.push(p.email_jugador);
      }
      for (const u of allUsers) {
        if (u.es_entrenador && (u.categorias_entrena || []).some(c => toGroupId(c) === normalizedCat)) targetEmails.push(u.email);
        if (u.es_coordinador && (u.categorias_coordina || []).some(c => toGroupId(c) === normalizedCat)) targetEmails.push(u.email);
      }

      const filtered = [...new Set(targetEmails)].filter(e => e !== senderEmail);
      const result = await sendPushToEmails(base44, filtered, `💬 ${senderName}`, msgPreview || '📎 Archivo adjunto', '/FamilyChatsHub', `chat-${normalizedCat}-${event.entity_id}`);
      return Response.json({ type: 'chat', ...result });
    }

    // ==========================================
    // 2. CONVOCATORIAS
    // ==========================================
    if (entityName === 'Convocatoria') {
      // 2a. Cancelación o reprogramación
      const estado = data.estado_convocatoria;
      // Publicada ahora desde borrador → siempre se trata como nueva publicación (2c),
      // aunque la Federación la haya marcado antes como reprogramada.
      const recienPublicada = event.type === 'update' && old_data && !old_data.publicada;
      if (estado === 'cancelada' || (estado === 'reprogramada' && !recienPublicada)) {
        // Cancelación: avisar solo al cambiar realmente a cancelada.
        if (estado === 'cancelada' && (event.type !== 'update' || !old_data || old_data.estado_convocatoria === 'cancelada')) {
          return Response.json({ skipped: 'cancelación ya notificada' });
        }
        // Reprogramación: avisar solo cuando cambia realmente la fecha/hora federativa.
        // El estado reprogramada es informativo; no genera avisos por sí mismo.
        if (estado === 'reprogramada' && (event.type !== 'update' || !old_data || (old_data.fecha_partido === data.fecha_partido && old_data.hora_partido === data.hora_partido))) {
          return Response.json({ skipped: 'sin cambio real de fecha/hora' });
        }
        const jugadores = data.jugadores_convocados || [];
        const targetEmails = [];
        for (const j of jugadores) {
          if (j.email_padre) targetEmails.push(j.email_padre);
          if (j.email_jugador) targetEmails.push(j.email_jugador);
        }
        // Also fetch tutor2 and minor emails from Player entity
        const allPlayersData = await base44.asServiceRole.entities.Player.filter({ activo: true }, '-created_date', 5000);
        for (const j of jugadores) {
          if (!j.jugador_id) continue;
          const p = allPlayersData.find(pl => pl.id === j.jugador_id);
          if (p?.email_tutor_2) targetEmails.push(p.email_tutor_2);
          if (p?.acceso_menor_email && p?.acceso_menor_autorizado && !p?.acceso_menor_revocado) targetEmails.push(p.acceso_menor_email);
        }
        const filtered = [...new Set(targetEmails)].filter(e => e !== senderEmail);
        const titulo = data.titulo || 'Convocatoria';
        const rival = data.rival ? ` vs ${data.rival}` : '';
        if (estado === 'cancelada') {
          const result = await sendPushToEmails(base44, filtered, `🚫 CANCELADA: ${titulo}${rival}`, `Motivo: ${data.motivo_cambio || 'Ver app'}`, '/ParentCallups', `callup-cancel-${event.entity_id}`);
          return Response.json({ type: 'callup_cancel', ...result });
        } else {
          // Una reprogramación se comunica exactamente igual que una convocatoria normal.
          // 'reprogramada' queda como dato interno; la push solo informa fecha/hora vigentes.
          const fecha = data.fecha_partido || '';
          const hora = data.hora_partido || '';
          const result = await sendPushToEmails(base44, filtered, `⚽ ${titulo}${rival}`, `${fecha}${hora ? ' a las ' + hora : ''} - Confirma asistencia`, '/ParentCallups', `callup-${event.entity_id}-${fecha}-${hora}`);
          return Response.json({ type: 'callup', reprogramada: true, ...result });
        }
      }

      // 2b. Check if all players responded → notify coach ONCE
      if (data.publicada && event.type === 'update' && !recienPublicada) {
        const jugadores = data.jugadores_convocados || [];
        if (jugadores.length > 0) {
          const allResponded = jugadores.every(j => j.confirmacion && j.confirmacion !== 'pendiente');
          if (allResponded) {
            // Find coach(es) for this category
            const allUsers = await base44.asServiceRole.entities.User.list('-created_date', 5000);
            const coachEmails = [];
            for (const u of allUsers) {
              if (u.es_entrenador && (u.categorias_entrena || []).includes(data.categoria)) coachEmails.push(u.email);
            }
            if (coachEmails.length > 0) {
              const asistiran = jugadores.filter(j => j.confirmacion === 'asistire').length;
              const noAsistiran = jugadores.filter(j => j.confirmacion === 'no_asistire').length;
              const duda = jugadores.filter(j => j.confirmacion === 'duda').length;
              const result = await sendPushToEmails(base44, coachEmails, `✅ Todos han respondido`, `${data.titulo || data.categoria}: ${asistiran} asisten, ${noAsistiran} no${duda ? `, ${duda} duda` : ''}`, '/CoachCallups', `callup-allresponded-${event.entity_id}`);
              return Response.json({ type: 'callup_all_responded', ...result });
            }
          }
        }
        // Individual confirmations: do NOT push coach (avoid 20 pushes)
        return Response.json({ skipped: 'callup update - no coach push for individual confirmations' });
      }

      // 2c. Nueva publicación
      if (!data.publicada) return Response.json({ skipped: 'not published' });
      // Borradores creados por el sistema: solo avisar cuando una persona los publica
      if (data.entrenador_email === 'sistema@cdbustarviejo.es' && !data.publicada_por) return Response.json({ skipped: 'system callup - never auto-notify' });
      const jugadores = data.jugadores_convocados || [];
      const targetEmails = [];
      for (const j of jugadores) {
        if (j.email_padre) targetEmails.push(j.email_padre);
        if (j.email_tutor_2) targetEmails.push(j.email_tutor_2);
        if (j.email_jugador) targetEmails.push(j.email_jugador);
      }
      // Completar con la ficha: segundo tutor y menor con acceso autorizado
      const ids = jugadores.map(j => j.jugador_id).filter(Boolean);
      if (ids.length > 0) {
        const fichas = await base44.asServiceRole.entities.Player.filter({ id: { $in: ids } }, '-created_date', 500);
        for (const p of fichas) {
          if (p.email_padre) targetEmails.push(p.email_padre);
          if (p.email_tutor_2) targetEmails.push(p.email_tutor_2);
          if (p.email_jugador) targetEmails.push(p.email_jugador);
          if (p.acceso_menor_email && p.acceso_menor_autorizado && !p.acceso_menor_revocado) targetEmails.push(p.acceso_menor_email);
        }
      }
      const filtered = [...new Set(targetEmails)].filter(e => e !== senderEmail);
      const titulo = data.titulo || 'Nueva convocatoria';
      const fecha = data.fecha_partido || '';
      const hora = data.hora_partido || '';
      const result = await sendPushToEmails(base44, filtered, `⚽ ${titulo}`, `${fecha}${hora ? ' a las ' + hora : ''} - Confirma asistencia`, '/ParentCallups', `callup-${event.entity_id}`);
      return Response.json({ type: 'callup', ...result });
    }

    // ==========================================
    // 3. ANNOUNCEMENTS
    // ==========================================
    if (entityName === 'Announcement') {
      if (!data.publicado) return Response.json({ skipped: 'not published' });
      // Guardia anti-duplicado: si otra función (onAnnouncementPush) ya la envió, saltar.
      if (data.push_enviada) return Response.json({ skipped: 'already pushed' });
      const titulo = data.titulo || 'Nuevo anuncio';
      const prioridad = data.prioridad || 'Normal';
      const rawCategories = Array.isArray(data.destinatarios_tipos) && data.destinatarios_tipos.length ? data.destinatarios_tipos : [data.destinatarios_tipo || 'Todos'];
      const destinatarios = rawCategories.includes('Todos') ? ['Todos'] : rawCategories;
      const targetEmails = [];
      if (data.destinatarios_modo === 'individual') {
        // Seguridad: un anuncio individual nunca puede caer en el envío por categoría.
        targetEmails.push(...(Array.isArray(data.destinatarios_emails) ? data.destinatarios_emails : []));
        if (targetEmails.length === 0) {
          return Response.json({ skipped: 'individual announcement without recipients' });
        }
      } else {
        if (Array.isArray(data.destinatarios_emails)) targetEmails.push(...data.destinatarios_emails);
        const allPlayers = await base44.asServiceRole.entities.Player.filter({ activo: true }, '-created_date', 5000);
        for (const p of allPlayers) {
          const playerCategories = [p.categoria_principal, p.deporte, p.categoria].filter(Boolean);
          const matchCategory = destinatarios.includes('Todos') || playerCategories.some(category => destinatarios.includes(category));
          if (!matchCategory) continue;
          if (p.email_padre) targetEmails.push(p.email_padre);
          if (p.email_tutor_2) targetEmails.push(p.email_tutor_2);
          if (p.email_jugador) targetEmails.push(p.email_jugador);
        }
      }
      const filtered = [...new Set(targetEmails)].filter(e => e !== senderEmail);
      const icon = prioridad === 'Urgente' ? '🚨' : prioridad === 'Importante' ? '📢' : '📋';
      const result = await sendPushToEmails(base44, filtered, `${icon} ${titulo}`, (data.contenido || '').substring(0, 100), '/Announcements', `announcement-${event.entity_id}`);
      // Marcar como enviada para que onAnnouncementPush no la vuelva a procesar.
      try { await base44.asServiceRole.entities.Announcement.update(event.entity_id, { push_enviada: true }); } catch {}
      return Response.json({ type: 'announcement', ...result });
    }

    // ==========================================
    // 4. PLAYER (federation signatures)
    // ==========================================
    if (entityName === 'Player') {
      const hasNewFirmaJugador = data.enlace_firma_jugador && !data.firma_jugador_completada;
      const hasNewFirmaTutor = data.enlace_firma_tutor && !data.firma_tutor_completada;
      if (!hasNewFirmaJugador && !hasNewFirmaTutor) return Response.json({ skipped: 'no pending signatures' });
      const targetEmails = [];
      if (data.email_padre) targetEmails.push(data.email_padre);
      if (data.email_tutor_2) targetEmails.push(data.email_tutor_2);
      if (data.email_jugador) targetEmails.push(data.email_jugador);
      const filtered = [...new Set(targetEmails)].filter(e => e !== senderEmail);
      const nombre = data.nombre || 'jugador';
      const result = await sendPushToEmails(base44, filtered, '✍️ Firma pendiente', `${nombre} tiene documentos de federación pendientes de firmar`, '/FederationSignatures', `signature-${event.entity_id}`);
      return Response.json({ type: 'signature', ...result });
    }

    // ==========================================
    // 5. PRIVATE MESSAGES (entrenador ↔ familia)
    // ==========================================
    if (entityName === 'PrivateMessage') {
      const convId = data.conversacion_id;
      if (!convId) return Response.json({ skipped: 'no conversacion_id' });
      try {
        const convs = await base44.asServiceRole.entities.PrivateConversation.filter({ id: convId });
        const conv = convs[0];
        if (!conv) return Response.json({ skipped: 'conversation not found' });
        const targetEmail = data.remitente_tipo === 'staff' ? conv.participante_familia_email : conv.participante_staff_email;
        if (!targetEmail || targetEmail === senderEmail) return Response.json({ skipped: 'no target' });
        const senderName = data.remitente_nombre || 'Alguien';
        const preview = (data.mensaje || '').substring(0, 80);
        const result = await sendPushToEmails(base44, [targetEmail], `💬 ${senderName}`, preview || '📎 Archivo adjunto', '/FamilyChatsHub', `private-${convId}-${event.entity_id}`);
        return Response.json({ type: 'private_message', ...result });
      } catch (e) { return Response.json({ error: e.message }, { status: 500 }); }
    }

    // ==========================================
    // 6. COORDINATOR MESSAGES
    // ==========================================
    if (entityName === 'CoordinatorMessage') {
      const convId = data.conversacion_id;
      if (!convId) return Response.json({ skipped: 'no conversacion_id' });
      try {
        const convs = await base44.asServiceRole.entities.CoordinatorConversation.filter({ id: convId });
        const conv = convs[0];
        if (!conv) return Response.json({ skipped: 'conversation not found' });
        // Si es del padre → notificar a coordinadores; si es del coordinador → notificar al padre
        const targetEmails = [];
        if (data.autor === 'padre') {
          // Notificar a todos los coordinadores
          const users = await base44.asServiceRole.entities.User.list('-created_date', 5000);
          for (const u of users) {
            // Durante la baja del coordinador, los administradores también reciben los mensajes nuevos.
            if (u.es_coordinador || u.role === 'admin') targetEmails.push(u.email);
          }
        } else {
          targetEmails.push(conv.padre_email);
        }
        const filtered = [...new Set(targetEmails)].filter(e => e !== senderEmail);
        const senderName = data.autor_nombre || 'Alguien';
        const preview = (data.mensaje || '').substring(0, 80);
        const result = await sendPushToEmails(base44, filtered, `📋 ${senderName}`, preview || '📎 Archivo', '/CoordinatorChatsHub', `coord-${convId}-${event.entity_id}`);
        return Response.json({ type: 'coordinator_message', ...result });
      } catch (e) { return Response.json({ error: e.message }, { status: 500 }); }
    }

    // ==========================================
    // 7. ADMIN MESSAGES
    // ==========================================
    if (entityName === 'AdminMessage') {
      if (data.es_nota_interna) return Response.json({ skipped: 'internal note' });
      const convId = data.conversacion_id;
      if (!convId) return Response.json({ skipped: 'no conversacion_id' });
      try {
        const convs = await base44.asServiceRole.entities.AdminConversation.filter({ id: convId });
        const conv = convs[0];
        if (!conv) return Response.json({ skipped: 'conversation not found' });
        const targetEmails = [];
        if (data.autor === 'padre') {
          const users = await base44.asServiceRole.entities.User.list('-created_date', 5000);
          for (const u of users) { if (u.role === 'admin') targetEmails.push(u.email); }
        } else {
          targetEmails.push(conv.padre_email);
        }
        const filtered = [...new Set(targetEmails)].filter(e => e !== senderEmail);
        const senderName = data.autor_nombre || 'Alguien';
        const preview = (data.mensaje || '').substring(0, 80);
        const result = await sendPushToEmails(base44, filtered, `🔒 ${senderName}`, preview || '📎 Archivo', '/AdminChatsHub', `admin-${convId}-${event.entity_id}`);
        return Response.json({ type: 'admin_message', ...result });
      } catch (e) { return Response.json({ error: e.message }, { status: 500 }); }
    }

    // ==========================================
    // 8. STAFF MESSAGES
    // ==========================================
    if (entityName === 'StaffMessage') {
      const convId = data.conversacion_id;
      if (!convId) return Response.json({ skipped: 'no conversacion_id' });
      try {
        const convs = await base44.asServiceRole.entities.StaffConversation.filter({ id: convId });
        const conv = convs[0];
        if (!conv) return Response.json({ skipped: 'conversation not found' });
        const targetEmails = (conv.participantes || []).map(p => p.email).filter(e => e !== senderEmail);
        // Los administradores también reciben los avisos de nuevos mensajes del chat de Staff.
        const allUsers = await base44.asServiceRole.entities.User.list('-created_date', 5000);
        for (const u of allUsers) {
          if (u.role === 'admin' && u.email !== senderEmail) targetEmails.push(u.email);
        }
        const senderName = data.autor_nombre || 'Alguien';
        const preview = (data.mensaje || '').substring(0, 80);
        const result = await sendPushToEmails(base44, targetEmails, `👥 Staff: ${senderName}`, preview || '📎 Archivo', '/StaffChat', `staff-${convId}-${event.entity_id}`);
        return Response.json({ type: 'staff_message', ...result });
      } catch (e) { return Response.json({ error: e.message }, { status: 500 }); }
    }

    // ==========================================
    // 9. PLAYER EVALUATIONS
    // ==========================================
    if (entityName === 'PlayerEvaluation') {
      if (!data.visible_para_padres) return Response.json({ skipped: 'not visible to parents' });
      const jugadorId = data.jugador_id;
      if (!jugadorId) return Response.json({ skipped: 'no jugador_id' });
      try {
        const players = await base44.asServiceRole.entities.Player.filter({ id: jugadorId });
        const player = players[0];
        if (!player) return Response.json({ skipped: 'player not found' });
        const targetEmails = [];
        if (player.email_padre) targetEmails.push(player.email_padre);
        if (player.email_tutor_2) targetEmails.push(player.email_tutor_2);
        if (player.email_jugador) targetEmails.push(player.email_jugador);
        if (player.acceso_menor_email && player.acceso_menor_autorizado && !player.acceso_menor_revocado) {
          targetEmails.push(player.acceso_menor_email);
        }
        const filtered = [...new Set(targetEmails)].filter(e => e !== senderEmail);
        const nombre = data.jugador_nombre || player.nombre;
        const result = await sendPushToEmails(base44, filtered, '⭐ Nueva evaluación', `${data.entrenador_nombre || 'Tu entrenador'} ha evaluado a ${nombre}`, '/PlayerEvaluations', `eval-${event.entity_id}`);
        return Response.json({ type: 'evaluation', ...result });
      } catch (e) { return Response.json({ error: e.message }, { status: 500 }); }
    }

    // ==========================================
    // 10. EVENTS (only important ones)
    // ==========================================
    if (entityName === 'Event') {
      if (!data.publicado) return Response.json({ skipped: 'not published' });
      if (!data.importante && data.tipo === 'Entrenamiento') return Response.json({ skipped: 'routine event' });
      const destinatarios = data.destinatario_categoria || 'Todos';
      const allPlayers = await base44.asServiceRole.entities.Player.filter({ activo: true }, '-created_date', 5000);
      const targetEmails = [];
      for (const p of allPlayers) {
        const match = destinatarios === 'Todos' || (p.categoria_principal || p.deporte) === destinatarios;
        if (!match) continue;
        if (p.email_padre) targetEmails.push(p.email_padre);
        if (p.email_tutor_2) targetEmails.push(p.email_tutor_2);
        if (p.email_jugador) targetEmails.push(p.email_jugador);
      }
      const filtered = [...new Set(targetEmails)].filter(e => e !== senderEmail);
      const titulo = data.titulo || 'Nuevo evento';
      const fecha = data.fecha || '';
      const hora = data.hora || '';
      const icon = data.importante ? '🔴' : '📅';
      const result = await sendPushToEmails(base44, filtered, `${icon} ${titulo}`, `${fecha}${hora ? ' a las ' + hora : ''}${data.ubicacion ? ' — ' + data.ubicacion : ''}`, '/CalendarAndSchedules', `event-${event.entity_id}`);
      return Response.json({ type: 'event', ...result });
    }

    // ==========================================
    // 11. EXTRA CHARGES
    // ==========================================
    if (entityName === 'ExtraCharge') {
      if (data.estado !== 'activo') return Response.json({ skipped: 'not active' });
      const allPlayers = await base44.asServiceRole.entities.Player.filter({ activo: true }, '-created_date', 5000);
      const targetEmails = [];
      // If asignado_a has specific player IDs, use those; otherwise all active players
      const assignedIds = data.asignado_a || [];
      for (const p of allPlayers) {
        if (assignedIds.length > 0 && !assignedIds.includes(p.id)) continue;
        if (p.email_padre) targetEmails.push(p.email_padre);
        if (p.email_tutor_2) targetEmails.push(p.email_tutor_2);
      }
      const filtered = [...new Set(targetEmails)].filter(e => e !== senderEmail);
      const titulo = data.titulo || 'Nuevo cobro extra';
      const result = await sendPushToEmails(base44, filtered, `💰 ${titulo}`, data.descripcion ? data.descripcion.substring(0, 100) : 'Tienes un nuevo cobro pendiente', '/', `extra-${event.entity_id}`);
      return Response.json({ type: 'extra_charge', ...result });
    }

    // ==========================================
    // 12. PUSH NOTIFICATION (manual admin)
    // ==========================================
    if (entityName === 'PushNotification') {
      if (data.enviada) return Response.json({ skipped: 'already sent' });
      const titulo = data.titulo || 'Notificación';
      const mensaje = data.mensaje || '';
      const tipoDestinatario = data.tipo_destinatario || 'todos';

      const [allPlayers, allUsers] = await Promise.all([
        base44.asServiceRole.entities.Player.filter({ activo: true }, '-created_date', 5000),
        base44.asServiceRole.entities.User.list('-created_date', 5000)
      ]);

      const targetEmails = [];
      if (tipoDestinatario === 'todos' || tipoDestinatario === 'padres') {
        for (const p of allPlayers) {
          if (tipoDestinatario === 'todos' || tipoDestinatario === 'padres') {
            if (data.categoria_destino && (p.categoria_principal || p.deporte) !== data.categoria_destino) continue;
            if (p.email_padre) targetEmails.push(p.email_padre);
            if (p.email_tutor_2) targetEmails.push(p.email_tutor_2);
          }
        }
      }
      if (tipoDestinatario === 'todos' || tipoDestinatario === 'entrenadores') {
        for (const u of allUsers) {
          if (u.es_entrenador) targetEmails.push(u.email);
        }
      }
      if (tipoDestinatario === 'todos' || tipoDestinatario === 'administradores') {
        for (const u of allUsers) {
          if (u.role === 'admin') targetEmails.push(u.email);
        }
      }
      if (tipoDestinatario === 'categoria' && data.categoria_destino) {
        for (const p of allPlayers) {
          if ((p.categoria_principal || p.deporte) !== data.categoria_destino) continue;
          if (p.email_padre) targetEmails.push(p.email_padre);
          if (p.email_tutor_2) targetEmails.push(p.email_tutor_2);
          if (p.email_jugador) targetEmails.push(p.email_jugador);
        }
      }

      const filtered = [...new Set(targetEmails)].filter(e => e !== senderEmail);
      const icon = data.icono || '📢';
      const result = await sendPushToEmails(base44, filtered, `${icon} ${titulo}`, mensaje.substring(0, 100), data.enlace_destino || '/', `manual-push-${event.entity_id}`);

      // Mark as sent
      try {
        await base44.asServiceRole.entities.PushNotification.update(event.entity_id, {
          enviada: true, fecha_envio: new Date().toISOString(), destinatarios_count: filtered.length
        });
      } catch {}

      return Response.json({ type: 'manual_push', ...result });
    }

    // ==========================================
    // 13. JUNIOR MAILBOX (respuesta al menor)
    // ==========================================
    if (entityName === 'JuniorMailbox') {
      // Only notify when admin responds (update with respuesta_admin)
      if (!data.respuesta_admin || !data.jugador_email) return Response.json({ skipped: 'no response or no email' });
      const result = await sendPushToEmails(base44, [data.jugador_email], '📬 ¡Te han respondido!', `${data.respondido_por_nombre || 'El club'} ha respondido a tu mensaje`, '/JuniorMailbox', `junior-reply-${event.entity_id}`);
      return Response.json({ type: 'junior_mailbox_reply', ...result });
    }

    // ==========================================
    // 14. SURVEYS (nueva encuesta)
    // ==========================================
    if (entityName === 'Survey') {
      if (!data.activa) return Response.json({ skipped: 'not active' });
      const destinatarios = data.destinatarios || 'Todos';
      const allPlayers = await base44.asServiceRole.entities.Player.filter({ activo: true }, '-created_date', 5000);
      const targetEmails = [];
      for (const p of allPlayers) {
        const match = destinatarios === 'Todos' || p.categoria_principal === destinatarios || p.deporte === destinatarios
          || (Array.isArray(p.categorias) && p.categorias.includes(destinatarios));
        if (!match) continue;
        if (p.email_padre) targetEmails.push(p.email_padre);
        if (p.email_tutor_2) targetEmails.push(p.email_tutor_2);
        if (p.email_jugador) targetEmails.push(p.email_jugador);
      }
      const filtered = [...new Set(targetEmails)].filter(e => e !== senderEmail);
      const result = await sendPushToEmails(base44, filtered, `📊 ${data.titulo || 'Nueva encuesta'}`, data.descripcion ? data.descripcion.substring(0, 100) : 'Hay una nueva encuesta disponible', '/Surveys', `survey-${event.entity_id}`);
      return Response.json({ type: 'survey', ...result });
    }

    // ==========================================
    // 15. CLOTHING ORDER — ELIMINADO (tienda externa, ya no aplica)
    // ==========================================

    // ==========================================
    // 16. MARKET RESERVATION (alguien reserva tu artículo)
    // ==========================================
    if (entityName === 'MarketReservation') {
      const listingId = data.listing_id;
      if (!listingId) return Response.json({ skipped: 'no listing_id' });
      try {
        const listings = await base44.asServiceRole.entities.MarketListing.filter({ id: listingId });
        const listing = listings[0];
        if (!listing || !listing.vendedor_email) return Response.json({ skipped: 'listing not found' });
        const compradorNombre = data.comprador_nombre || 'Alguien';
        const result = await sendPushToEmails(base44, [listing.vendedor_email], '🛒 ¡Reserva en Mercadillo!', `${compradorNombre} quiere tu artículo "${listing.titulo}"`, '/Mercadillo', `market-res-${event.entity_id}`);
        return Response.json({ type: 'market_reservation', ...result });
      } catch (e) { return Response.json({ error: e.message }, { status: 500 }); }
    }

    // (Section 17 removed — cancel/reschedule handled in section 2)

    // ==========================================
    // 18. VOLUNTARIADO (nueva oportunidad → todas las familias)
    // ==========================================
    if (entityName === 'VolunteerOpportunity') {
      if (data.estado === 'cerrada' || data.publicada === false) return Response.json({ skipped: 'not open' });
      const allPlayers = await base44.asServiceRole.entities.Player.filter({ activo: true }, '-created_date', 5000);
      const targetEmails = [];
      for (const p of allPlayers) {
        if (p.email_padre) targetEmails.push(p.email_padre);
        if (p.email_tutor_2) targetEmails.push(p.email_tutor_2);
        if (p.email_jugador) targetEmails.push(p.email_jugador);
      }
      const organizer = data.creado_por || '';
      const filtered = [...new Set(targetEmails)].filter(e => e !== senderEmail && e !== organizer);
      const fecha = data.fecha ? data.fecha.split('-').reverse().join('/') : '';
      const detalle = `${fecha}${data.hora ? ' a las ' + data.hora : ''}${data.plazas ? ` · Se necesitan ${data.plazas} personas` : ''}`;
      const result = await sendPushToEmails(base44, filtered, `🤝 Voluntariado: ${data.titulo || 'Nueva oportunidad'}`, detalle || '¿Nos echas una mano? Apúntate en la app', `/Voluntariado?opp_id=${event.entity_id}`, `volunteer-${event.entity_id}`);
      return Response.json({ type: 'volunteer_opportunity', recipients: filtered.length, ...result });
    }

    return Response.json({ skipped: 'unhandled entity', entityName });
  } catch (error) {
    console.error('onPushTrigger error:', error);
    return Response.json({ error: error.message }, { status: 500 });
  }
});