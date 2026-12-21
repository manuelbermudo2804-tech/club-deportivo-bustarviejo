/**
 * Cola global para serializar las escrituras de suscripciones push.
 * Evita carreras entre la activación manual, el banner y la sincronización automática.
 */
let lockQueue = Promise.resolve();

export async function withPushSyncLock(fn) {
  const previous = lockQueue;
  let release;
  lockQueue = new Promise((resolve) => {
    release = resolve;
  });

  await previous;
  try {
    return await fn();
  } finally {
    release();
  }
}
