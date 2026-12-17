import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';
import webpush from 'npm:web-push@3.6.7';

webpush.setVapidDetails(
  'mailto:CDBUSTARVIEJO@GMAIL.COM',
  Deno.env.get('VAPID_PUBLIC_KEY'),
  Deno.env.get('VAPID_PRIVATE_KEY')
);

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();

    // Any signed-in user may test push, but only to their own account.
    if (!user?.email) {
      return Response.json({ error: 'Debes iniciar sesión para probar las notificaciones.' }, { status: 401 });
    }

    const usuario_email = user.email;
    const subscriptions = await base44.asServiceRole.entities.PushSubscription.filter({
      usuario_email,
      activa: true
    });

    if (!subscriptions.length) {
      return Response.json({
        success: false,
        sent: 0,
        total: 0,
        error: 'Esta cuenta no tiene suscripciones push activas.'
      });
    }

    const title = '🔔 Prueba de notificación';
    const body = '¡Las notificaciones funcionan correctamente!';
    const tag = 'self-test-' + crypto.randomUUID();
    const results = [];

    for (const sub of subscriptions) {
      const deliveryId = crypto.randomUUID();
      const sentAt = new Date().toISOString();

      try {
        await base44.asServiceRole.entities.PushDelivery.create({
          delivery_id: deliveryId,
          usuario_email,
          endpoint_hash: String(sub.endpoint).slice(-24),
          user_agent: sub.user_agent || '',
          title,
          tag,
          source: 'sendOwnPushTest',
          sent_at: sentAt,
          delivered: false
        });

        const toBase64Url = (value) => (value || '')
          .replace(/\\+/g, '-')
          .replace(/\\//g, '_')
          .replace(/=+$/, '');

        await webpush.sendNotification({
          endpoint: sub.endpoint,
          keys: {
            auth: toBase64Url(sub.auth_key || (sub.keys && sub.keys.auth)),
            p256dh: toBase64Url(sub.p256dh_key || (sub.keys && sub.keys.p256dh))
          }
        }, JSON.stringify({
          title,
          body,
          tag,
          badgeCount: 1,
          requireInteraction: false,
          deliveryId,
          data: { url: '/NotificationPreferences', timestamp: sentAt, deliveryId }
        }), { urgency: 'high', TTL: 86400 });

        results.push({ delivery_id: deliveryId, status: 'sent' });
      } catch (error) {
        const message = error?.message || String(error);
        try {
          const records = await base44.asServiceRole.entities.PushDelivery.filter({ delivery_id: deliveryId });
          if (records[0]) {
            await base44.asServiceRole.entities.PushDelivery.update(records[0].id, { send_error: message });
          }
        } catch {}

        if (error?.statusCode === 410 || error?.statusCode === 404) {
          try {
            await base44.asServiceRole.entities.PushSubscription.update(sub.id, { activa: false });
          } catch {}
        }
        results.push({ delivery_id: deliveryId, status: 'error', error: message });
      }
    }

    const sent = results.filter(result => result.status === 'sent').length;
    return Response.json({
      success: sent > 0,
      sent,
      total: results.length,
      results,
      ...(sent === 0 ? { error: 'No se pudo enviar la prueba a ninguno de tus dispositivos.' } : {})
    });
  } catch (error) {
    console.error('Error en sendOwnPushTest:', error);
    return Response.json({ error: error?.message || 'Error interno al enviar la prueba.' }, { status: 500 });
  }
});
