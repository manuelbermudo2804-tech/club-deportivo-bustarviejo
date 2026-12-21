import { base44 } from '@/api/base44Client';

const toBase64Url = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)))
  .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

const vapidToKey = (vapidKey) => {
  const b64 = (vapidKey + '='.repeat((4 - vapidKey.length % 4) % 4)).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(b64);
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
};

/**
 * Reinicio completo: borra la suscripción del navegador y desactiva todas las
 * del usuario en la BD; después crea una nueva y la guarda como única activa.
 */
export async function resetPushSubscription(email) {
  let step = 'inicio';
  try {
    await doReset(email, (s) => { step = s; });
  } catch (e) {
    const err = new Error(`[${step}] ${e?.message || e}`);
    err.name = e?.name || 'Error';
    throw err;
  }
}

async function doReset(email, setStep) {
  setStep('servicio');
  let reg = await navigator.serviceWorker.getRegistration('/');
  if (!reg || reg.scope.includes('/functions')) {
    reg = await navigator.serviceWorker.register('/functions/sw', { scope: '/' });
  }
  reg = await Promise.race([
    navigator.serviceWorker.ready,
    new Promise((resolve) => setTimeout(() => resolve(reg), 8000)),
  ]);
  if (!reg?.pushManager) throw new Error('No se pudo iniciar el servicio de notificaciones');

  setStep('limpieza móvil');
  const old = await reg.pushManager.getSubscription();
  if (old) await old.unsubscribe().catch(() => {});

  setStep('limpieza registros');
  const mine = await base44.entities.PushSubscription.filter({ usuario_email: email, activa: true });
  for (const s of mine) {
    await base44.entities.PushSubscription.update(s.id, { activa: false });
  }

  setStep('clave');
  const res = await base44.functions.invoke('getVapidPublicKey', {});
  const vapidKey = res.data?.publicKey;
  if (!vapidKey) throw new Error('Falta la clave de notificaciones');

  setStep('suscripción móvil');
  const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: vapidToKey(vapidKey) });
  const data = {
    usuario_email: email,
    endpoint: sub.endpoint,
    p256dh_key: toBase64Url(sub.getKey('p256dh')),
    auth_key: toBase64Url(sub.getKey('auth')),
    activa: true,
    user_agent: navigator.userAgent.slice(0, 200),
  };
  setStep('guardar');
  const existing = await base44.entities.PushSubscription.filter({ usuario_email: email, endpoint: sub.endpoint });
  if (existing.length > 0) await base44.entities.PushSubscription.update(existing[0].id, data);
  else await base44.entities.PushSubscription.create(data);
}