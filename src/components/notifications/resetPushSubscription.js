import { base44 } from '@/api/base44Client';
import { withPushSyncLock } from './pushSyncLock';

const toBase64Url = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)))
  .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

const vapidToKey = (vapidKey) => {
  const b64 = (vapidKey + '='.repeat((4 - vapidKey.length % 4) % 4)).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(b64);
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
};

/**
 * Sincroniza la suscripción del navegador con una cuenta sin invalidar
 * el endpoint compartido por otras cuentas del mismo dispositivo.
 */
export async function resetPushSubscription(email) {
  if (!email) throw new Error('No se ha identificado la cuenta');
  await withPushSyncLock(async () => {
    let reg;
    try {
      reg = await navigator.serviceWorker.register('/functions/sw', { scope: '/' });
      const ready = await navigator.serviceWorker.ready;
      if (ready?.pushManager && ready.scope === reg.scope) reg = ready;
    } catch (error) {
      throw new Error(`No se pudo iniciar el servicio de notificaciones: ${error?.message || error}`);
    }
    if (!reg?.pushManager) throw new Error('No se pudo iniciar el servicio de notificaciones');

    // Reutilizar la suscripción existente: nunca hacer unsubscribe aquí.
    let sub = await reg.pushManager.getSubscription();
    if (!sub) {
      const res = await base44.functions.invoke('getVapidPublicKey', {});
      const vapidKey = res.data?.publicKey;
      if (!vapidKey) throw new Error('Falta la clave pública de notificaciones');
      sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: vapidToKey(vapidKey)
      });
    }

    const data = {
      usuario_email: email,
      endpoint: sub.endpoint,
      p256dh_key: toBase64Url(sub.getKey('p256dh')),
      auth_key: toBase64Url(sub.getKey('auth')),
      activa: true,
      user_agent: navigator.userAgent.slice(0, 200),
    };

    // Activar o crear solo el registro de esta cuenta y este dispositivo.
    const existing = await base44.entities.PushSubscription.filter({
      usuario_email: email,
      endpoint: sub.endpoint
    });
    if (existing.length > 0) {
      await base44.entities.PushSubscription.update(existing[0].id, data);
    } else {
      await base44.entities.PushSubscription.create(data);
    }
  });
}