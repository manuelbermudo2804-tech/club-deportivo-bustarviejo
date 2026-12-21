import { useState, useEffect } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Bell, BellOff, CheckCircle2, XCircle, AlertTriangle, RefreshCw, Send } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { toast } from 'sonner';
import { resetPushSubscription } from './resetPushSubscription';

/**
 * Tarjeta que muestra el estado de las notificaciones push
 * y permite activarlas/reactivarlas si están desactivadas.
 */
export default function PushStatusCard({ user }) {
  const [status, setStatus] = useState('checking'); // checking, active, denied, not_subscribed, not_supported, os_blocked
  const [activating, setActivating] = useState(false);
  const [dbCount, setDbCount] = useState(0);
  const [sendingTest, setSendingTest] = useState(false);
  const [testResult, setTestResult] = useState(null); // 'sent', 'failed'
  const [lastError, setLastError] = useState(null);

  useEffect(() => {
    if (!user?.email) return;
    checkStatus();
  }, [user?.email]);

  const checkStatus = async () => {
    setStatus('checking');

    // 1. Soporte del navegador
    if (!('Notification' in window) || !('serviceWorker' in navigator) || !('PushManager' in window)) {
      setStatus('not_supported');
      return;
    }

    // 2. Permiso del navegador
    if (Notification.permission === 'denied') {
      setStatus('denied');
      return;
    }

    if (Notification.permission !== 'granted') {
      setStatus('not_subscribed');
      return;
    }

    // 3. Verificar suscripción push real en el navegador
    try {
      const regs = await navigator.serviceWorker.getRegistrations();
      const reg = regs.find(r => r.active && r.scope.endsWith('/') && !r.scope.includes('/functions'));
      const browserSub = reg?.pushManager ? await reg.pushManager.getSubscription() : null;

      // 4. Verificar que hay suscripción activa en BD
      const subs = await base44.entities.PushSubscription.filter({
        usuario_email: user.email,
        activa: true
      });
      setDbCount(subs.length);

      if (!browserSub) {
        // Permiso granted pero sin suscripción en el navegador
        setStatus('not_subscribed');
      } else if (subs.some(s => s.endpoint === browserSub.endpoint)) {
        setStatus('active');
      } else {
        setStatus('not_subscribed');
      }
    } catch {
      setStatus('not_subscribed');
    }
  };

  const handleActivate = async () => {
    setActivating(true);
    setLastError(null);
    try {
      // Pedir permiso si no lo tiene
      if (Notification.permission !== 'granted') {
        const perm = await Notification.requestPermission();
        if (perm !== 'granted') {
          setStatus(perm === 'denied' ? 'denied' : 'not_subscribed');
          if (perm === 'denied') {
            toast.error('El móvil tiene bloqueadas las notificaciones de esta web. Desbloquéalas siguiendo los pasos de la tarjeta y vuelve a pulsar.', { duration: 8000 });
          }
          setActivating(false);
          return;
        }
      }

      // Reinicio completo: quita las suscripciones viejas y crea una nueva
      await resetPushSubscription(user.email);

      toast.success('🔔 ¡Notificaciones activadas!');
      await checkStatus();
    } catch (e) {
      console.error('Error activating push:', e);
      const msg = `${e?.name || 'Error'}: ${e?.message || 'desconocido'}`;
      setLastError(msg);
      toast.error(`No se pudieron activar: ${msg}`, { duration: 8000 });
      base44.auth.updateMe({ push_last_error: `${new Date().toISOString()} ${msg}`.slice(0, 500) }).catch(() => {});
    }
    setActivating(false);
  };

  const configs = {
    checking: {
      icon: RefreshCw, color: 'text-slate-400', bg: 'bg-slate-50 border-slate-200',
      title: 'Comprobando...', desc: 'Verificando el estado de tus notificaciones'
    },
    active: {
      icon: CheckCircle2, color: 'text-green-600', bg: 'bg-green-50 border-green-200',
      title: '🟢 Notificaciones activas', desc: 'Recibirás avisos de convocatorias, mensajes, anuncios y más. Si no te llegan, envía una de prueba para verificar.'
    },
    denied: {
      icon: XCircle, color: 'text-red-600', bg: 'bg-red-50 border-red-200',
      title: '🔴 Notificaciones bloqueadas', desc: 'El móvil tiene bloqueadas las notificaciones de esta web (pasa a menudo al desinstalar la app). En Chrome: toca el candado o el icono junto a la dirección → Permisos → Notificaciones → Permitir. Comprueba también Ajustes del móvil → Apps → Chrome → Notificaciones activadas. Si tienes la app instalada: mantén pulsado su icono → Información de la app → Notificaciones. Después recarga la página y pulsa el botón.'
    },
    not_subscribed: {
      icon: BellOff, color: 'text-amber-600', bg: 'bg-amber-50 border-amber-200',
      title: '🟡 Notificaciones desactivadas', desc: 'No recibirás avisos de convocatorias ni mensajes. Actívalas para estar informado.'
    },
    not_supported: {
      icon: AlertTriangle, color: 'text-slate-500', bg: 'bg-slate-50 border-slate-200',
      title: 'No disponible', desc: 'Tu navegador no soporta notificaciones push. Usa Chrome o Safari actualizado.'
    }
  };

  const cfg = configs[status];
  const Icon = cfg.icon;

  return (
    <Card className={`border-2 ${cfg.bg}`}>
      <CardContent className="pt-5 pb-4">
        <div className="flex items-start gap-4">
          <div className={`w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 ${status === 'active' ? 'bg-green-100' : status === 'denied' ? 'bg-red-100' : status === 'not_subscribed' ? 'bg-amber-100' : 'bg-slate-100'}`}>
            <Icon className={`w-6 h-6 ${cfg.color} ${status === 'checking' ? 'animate-spin' : ''}`} />
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="font-bold text-slate-900 text-lg">{cfg.title}</h3>
            <p className="text-sm text-slate-600 mt-1">{cfg.desc}</p>

            {(status === 'not_subscribed' || status === 'denied') && (
              <Button
                onClick={handleActivate}
                disabled={activating}
                className="mt-3 bg-orange-600 hover:bg-orange-700 font-bold"
              >
                <Bell className="w-4 h-4 mr-2" />
                {activating ? 'Activando...' : '🔔 Activar notificaciones'}
              </Button>
            )}

            {status === 'active' && (
              <div className="flex flex-wrap gap-2 mt-3">
                <Button
                  size="sm"
                  onClick={async () => {
                    setSendingTest(true);
                    setTestResult(null);
                    try {
                      const response = await base44.functions.invoke('sendOwnPushTest', {});
                      const result = response?.data;
                      if (!result?.success || result.sent < 1) {
                        setTestResult('failed');
                        toast.error(result?.error || 'No se pudo enviar la prueba.');
                      } else {
                        setTestResult('sent');
                        toast.success(`Prueba enviada al servicio push: ${result.sent} de ${result.total} dispositivos.`);
                      }
                    } catch (e) {
                      setTestResult('failed');
                      toast.error('Error al enviar: ' + e.message);
                    }
                    setSendingTest(false);
                  }}
                  disabled={sendingTest}
                  className="bg-blue-600 hover:bg-blue-700 text-white font-semibold"
                >
                  <Send className="w-3 h-3 mr-1" />
                  {sendingTest ? 'Enviando...' : 'Enviar prueba'}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={checkStatus}
                >
                  <RefreshCw className="w-3 h-3 mr-1" />
                  Verificar
                </Button>
                <Button variant="outline" size="sm" onClick={handleActivate} disabled={activating}>
                  <Bell className="w-3 h-3 mr-1" />
                  {activating ? 'Reiniciando...' : 'Reiniciar notificaciones'}
                </Button>
              </div>
            )}

            {lastError && (
              <div className="mt-3 p-2 rounded-lg bg-red-50 border border-red-200">
                <p className="text-xs text-red-800 break-words">No se pudieron activar. Motivo: {lastError}</p>
              </div>
            )}

            {testResult === 'sent' && (
              <div className="mt-2 p-2 rounded-lg bg-blue-50 border border-blue-200">
                <p className="text-xs text-blue-800">
                  ℹ️ El servidor ha aceptado el envío. Esto todavía no confirma que el dispositivo haya mostrado la notificación; estamos registrando la recepción para poder verificarlo.
                </p>
              </div>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}