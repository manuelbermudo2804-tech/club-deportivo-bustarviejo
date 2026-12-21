Deno.serve((req) => {
  // Derivar la URL absoluta del endpoint logPushDelivery a partir de la URL del SW
  // El SW se registra en el propio dominio de la app (/functions/sw), así que basta con
  // rutas del mismo dominio: funcionan igual en app.cdbustarviejo.com y en base44.app.
  const fnUrl = (name) => `/functions/${name}`;
  const logUrl = fnUrl('logPushDelivery');
  // Icono pequeño de la barra de Android: PNG blanco sobre transparente (Android lo tiñe)
  const badgeUrl = fnUrl('badgeIcon') + '?v=2';

  const swCode = `
const LOG_DELIVERY_URL = '${logUrl}';

self.addEventListener('install', (event) => {
  // Forzar activacion inmediata del nuevo SW
  self.skipWaiting();
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

// Push notification handler
self.addEventListener('push', (event) => {
  // Parsear payload de forma defensiva
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch { data = {}; }

  const title = data.title || 'CD Bustarviejo';
  const options = {
    body: data.body || 'Tienes notificaciones pendientes',
    icon: 'https://qtrypzzcjebvfcihiynt.supabase.co/storage/v1/object/public/base44-prod/public/6911b8e453ca3ac01fb134d6/e3f0a8e26_logo_cd_bustarviejo_mediano.jpg',
    badge: '${badgeUrl}',
    tag: data.tag || 'notification',
    renotify: true,
    requireInteraction: true,
    vibrate: [200, 100, 200],
    silent: false,
    data: { url: data.url || (data.data && data.data.url) || '/', ...(data.data || {}) }
  };

  // CRITICO: showNotification debe llamarse SINCRONAMENTE dentro del listener push.
  // Cualquier await antes de showNotification penaliza la suscripcion en Android.
  const notifPromise = self.registration.showNotification(title, options);

  // Badge en paralelo (no bloqueante)
  const badgeCount = typeof data.badgeCount === 'number' ? data.badgeCount : 1;
  const badgePromise = (async () => {
    try {
      if (self.navigator && self.navigator.setAppBadge) {
        if (badgeCount > 0) await self.navigator.setAppBadge(badgeCount);
        else await self.navigator.clearAppBadge();
      }
    } catch {}
  })();

  // Reportar recepcion al servidor (metrica enviada vs recibida)
  const deliveryId = data.deliveryId || (data.data && data.data.deliveryId);
  const reportPromise = deliveryId ? fetch(LOG_DELIVERY_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ delivery_id: deliveryId }),
    keepalive: true
  }).catch(() => {}) : Promise.resolve();

  event.waitUntil(Promise.all([notifPromise, badgePromise, reportPromise]));
});

// Click en notificacion -> abrir la app
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetPath = (event.notification.data && event.notification.data.url) || '/';

  event.waitUntil(
    (async () => {
      const allClients = await clients.matchAll({ type: 'window', includeUncontrolled: true });
      
      // Si hay ventana abierta, navegar y enfocar
      for (const client of allClients) {
        try {
          await client.navigate(new URL(targetPath, self.registration.scope).href);
          return client.focus();
        } catch {
          try { return client.focus(); } catch {}
        }
      }
      
      // No hay ventana -> abrir nueva
      return clients.openWindow(new URL(targetPath, self.registration.scope).href);
    })()
  );
});

// ============================================
// Web Share Target — interceptar POST con imágenes
// ============================================
// Cuando el usuario comparte una imagen desde Android, llega un POST multipart aquí.
// Guardamos los archivos en IndexedDB y redirigimos a /ShareReceiver?shared=1 para que
// la página los lea desde JS.

const SHARE_DB = 'shareTargetDB';
const SHARE_STORE = 'sharedFiles';

function openShareDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(SHARE_DB, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(SHARE_STORE)) {
        db.createObjectStore(SHARE_STORE, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function saveSharedFiles(files, text) {
  const db = await openShareDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(SHARE_STORE, 'readwrite');
    const store = tx.objectStore(SHARE_STORE);
    // Limpiar previos
    store.clear();
    // Guardar el batch actual con id fijo "current"
    store.put({ id: 'current', files, text, ts: Date.now() });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  const isShareTarget = event.request.method === 'POST' &&
    (url.pathname === '/ShareReceiver' || url.pathname.toLowerCase() === '/sharereceiver');

  // Carnet de socio sin cobertura: solo la página del carnet y sus archivos.
  // Siempre intenta la red primero; si no hay conexión, usa la última copia guardada.
  if (!isShareTarget && event.request.method === 'GET' && url.origin === self.location.origin && !url.pathname.startsWith('/functions/')) {
    const isCardPage = event.request.mode === 'navigate' && url.pathname.toLowerCase() === '/publicmembercard';
    const isAsset = ['script', 'style', 'font', 'image'].includes(event.request.destination);
    if (isCardPage || isAsset) {
      event.respondWith((async () => {
        if (!isCardPage) {
          const client = event.clientId ? await self.clients.get(event.clientId) : null;
          if (!client || !client.url.toLowerCase().includes('/publicmembercard')) return fetch(event.request);
        }
        const cache = await caches.open('carnet-socio-v1');
        try {
          const res = await fetch(event.request);
          if (res.ok) cache.put(event.request, res.clone());
          return res;
        } catch (e) {
          const cached = await cache.match(event.request);
          if (cached) return cached;
          throw e;
        }
      })());
      return;
    }
  }

  if (!isShareTarget) return;

  event.respondWith((async () => {
    try {
      const formData = await event.request.formData();
      const files = formData.getAll('files').filter(f => f && f.size > 0);
      const text = formData.get('text') || formData.get('url') || formData.get('title') || '';
      if (files.length > 0) {
        await saveSharedFiles(files, text);
      }
    } catch (e) {
      // Si falla, igualmente redirigimos
    }
    return Response.redirect('/ShareReceiver?shared=1', 303);
  })());
});
  `.trim();

  return new Response(swCode, {
    headers: {
      "Content-Type": "application/javascript; charset=utf-8",
      "Service-Worker-Allowed": "/",
      "Cache-Control": "public, max-age=0",
      "X-Content-Type-Options": "nosniff"
    }
  });
});