import { useEffect, useRef } from 'react';
import { base44 } from '@/api/base44Client';
import { withPushSyncLock } from './pushSyncLock';

/**
 * Componente silencioso que auto-suscribe al usuario a push notifications.
 * Se monta en el Layout y no renderiza nada.
 * 
 * Mejoras v2:
 * - NO usa attempted.current — comprueba CADA vez que la app se enfoca
 * - Detecta si el endpoint cambió (permisos revocados/reactivados) y actualiza la BD
 * - Limpia suscripciones inactivas viejas del mismo usuario
 */
export default function AutoPushSubscriber({ user }) {
  const lastEndpoint = useRef(null);

  // Ejecutar al montar y cuando la app vuelve al foco
  useEffect(() => {
    if (!user?.email) return;
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) return;

    // Ejecutar inmediatamente
    autoSubscribe(user.email, lastEndpoint);

    // También al volver a la app (tab/app focus)
    const onVisibility = () => {
      if (document.visibilityState === 'visible') autoSubscribe(user.email, lastEndpoint);
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [user?.email]);

  return null;
}

async function autoSubscribe(email, lastEndpointRef) {
  try {
    // Solo proceder si ya tiene permiso granted
    if (Notification.permission !== 'granted') return;

    // Serializar TODO el flujo (registro SW + subscribe + sincronización con BD)
    // para evitar carreras con PushPermissionBanner y PushStatusCard.
    await withPushSyncLock(async () => {

    // Buscar SW activo con scope raíz
    const regs = await navigator.serviceWorker.getRegistrations();
    let reg = regs.find(r => r.active && r.scope.endsWith('/') && !r.scope.includes('/functions'));

    if (!reg) {
      try {
        reg = await navigator.serviceWorker.register('/functions/sw', { scope: '/' });
        if (!reg.active) {
          await new Promise((resolve) => {
            const sw = reg.installing || reg.waiting;
            if (!sw) return resolve();
            sw.addEventListener('statechange', function handler() {
              if (this.state === 'activated') {
                this.removeEventListener('statechange', handler);
                resolve();
              }
            });
            setTimeout(resolve, 5000);
          });
        }
      } catch {
        reg = regs.find(r => r.active);
        if (!reg) return;
      }
    }

    if (!reg.pushManager) return;

    // Comprobar suscripción actual del navegador
    let sub = await reg.pushManager.getSubscription();

    if (!sub) {
      // No hay suscripción activa en el navegador — crear una nueva
      const res = await base44.functions.invoke('getVapidPublicKey', {});
      const vapidKey = res.data?.publicKey;
      if (!vapidKey) return;

      const applicationServerKey = vapidKeyToUint8Array(vapidKey);
      sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey });
    }

    // La misma suscripción física puede pertenecer a varias cuentas del dispositivo.
    // La clave debe incluir el email para sincronizar cada cuenta al cambiar de sesión.
    const syncKey = `${email}::${sub.endpoint}`;
    if (lastEndpointRef.current === syncKey) return;

    // Sincronizar con BD (ya estamos dentro del lock global).
    // Guardar la marca solo si la escritura terminó correctamente, para poder reintentar.
    const synced = await syncSubscriptionToDB(email, sub);
    if (synced) {
      lastEndpointRef.current = syncKey;
      console.log('✅ Auto-push subscription synced');
    }
    }); // cierre withPushSyncLock
  } catch (e) {
    console.warn('Auto-push subscription failed (non-blocking):', e.message);
  }
}

function vapidKeyToUint8Array(vapidKey) {
  const padding = '='.repeat((4 - vapidKey.length % 4) % 4);
  const b64 = (vapidKey + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(b64);
  const arr = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) arr[i] = raw.charCodeAt(i);
  return arr;
}

function toBase64Url(bytes) {
  // btoa produce base64 estándar (con +, /, =). Web-push y el navegador esperan base64url.
  return btoa(String.fromCharCode(...new Uint8Array(bytes)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

async function syncSubscriptionToDB(email, sub) {
  try {
    const p256dh = toBase64Url(sub.getKey('p256dh'));
    const auth = toBase64Url(sub.getKey('auth'));

    // Buscar todas las suscripciones del usuario
    const allSubs = await base44.entities.PushSubscription.filter({ usuario_email: email });

    // Buscar si ya existe este endpoint
    const existing = allSubs.find(s => s.endpoint === sub.endpoint);

    if (existing) {
      // Actualizar si keys cambiaron o estaba inactiva
      if (existing.p256dh_key !== p256dh || existing.auth_key !== auth || !existing.activa) {
        await base44.entities.PushSubscription.update(existing.id, {
          p256dh_key: p256dh,
          auth_key: auth,
          activa: true,
          user_agent: navigator.userAgent.slice(0, 200)
        });
      }
    } else {
      // Crear nueva suscripción
      await base44.entities.PushSubscription.create({
        usuario_email: email,
        endpoint: sub.endpoint,
        p256dh_key: p256dh,
        auth_key: auth,
        activa: true,
        user_agent: navigator.userAgent.slice(0, 200)
      });
    }

    // ⚠️ NO borrar otras suscripciones del mismo email — son OTROS dispositivos del usuario
    // (móvil + tablet + escritorio). El borrado real lo hace el backend cuando recibe 410/404.
    return true;
  } catch (e) {
    console.warn('Error syncing push subscription to DB:', e.message);
    return false;
  }
}