import { useState, useEffect } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { base44 } from "@/api/base44Client";
import { AlertTriangle, Smartphone } from "lucide-react";
import usePublicPageTracker from "../components/public/usePublicPageTracker";
import MemberCardVisual from "@/components/membership/MemberCardVisual";
import ComerciosDescuento from "@/components/membership/ComerciosDescuento";
import CarnetInstallHelp from "@/components/membership/CarnetInstallHelp";
import CarnetComoUsar from "@/components/membership/CarnetComoUsar";
import { loadCarnet, saveCarnet, clearCarnet, setCarnetInstallMeta } from "@/components/membership/carnetCache";

export default function PublicMemberCard() {
  usePublicPageTracker("PublicMemberCard");
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const [currentTime, setCurrentTime] = useState(new Date());
  const [installPrompt, setInstallPrompt] = useState(() => window.__installPrompt || null);
  const [showInstallHelp, setShowInstallHelp] = useState(false);
  const [isIOSDevice] = useState(() => /iPhone|iPad|iPod/i.test(navigator.userAgent));
  const [savedAt, setSavedAt] = useState(null);
  const [offline, setOffline] = useState(false);
  const [isStandalone] = useState(() => window.matchMedia?.("(display-mode: standalone)").matches || navigator.standalone === true);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const token = params.get("token");

    if (!token || !/^[a-f0-9]{48,128}$/i.test(token)) {
      setError("Enlace no válido");
      setLoading(false);
      return;
    }

    // Permite abrir la página del carnet sin cobertura (guarda una copia en el móvil).
    navigator.serviceWorker?.register('/functions/sw', { scope: '/' }).catch(() => {});

    // Primero se enseña la copia guardada (funciona sin cobertura) y luego se actualiza.
    const cached = loadCarnet(token);
    setCarnetInstallMeta(token, cached?.data?.nombre);
    if (cached) {
      setData(cached.data);
      setSavedAt(cached.savedAt);
      setLoading(false);
    }

    // El servidor valida el token y devuelve únicamente los datos públicos del carnet.
    (async () => {
      try {
        const response = await base44.functions.invoke('publicMemberCard', { action: 'getCard', token });
        const card = response?.data || response;
        if (!card || card.error) throw Object.assign(new Error(card?.error || 'No se pudo cargar el carnet'), { fromServer: true });
        const fresh = {
          nombre: card.nombre,
          numero_socio: card.numero_socio || "Pendiente de asignación",
          temporada: card.temporada || '',
          estado: card.estado,
          fecha_alta: card.fecha_alta || null,
          fecha_vencimiento: card.fecha_vencimiento || null,
          comercios: card.comercios || [],
        };
        saveCarnet(token, fresh);
        setCarnetInstallMeta(token, fresh.nombre);
        setData(fresh);
        setSavedAt(null);
      } catch (err) {
        const serverRejected = err.fromServer || (err.response && err.response.status < 500);
        if (serverRejected) {
          // El club ha anulado o desactivado el carnet: no se sigue enseñando la copia.
          clearCarnet(token);
          setData(null);
          setError(err.response?.data?.error || err.message || 'Error al cargar el carnet');
        } else if (!cached) {
          setError('Sin conexión. Abre el carnet una vez con internet para poder verlo después sin cobertura.');
        } else {
          setOffline(true);
        }
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  useEffect(() => {
    const onReady = () => setInstallPrompt(window.__installPrompt || null);
    window.addEventListener("installpromptready", onReady);
    return () => window.removeEventListener("installpromptready", onReady);
  }, []);

  const handleInstall = async () => {
    if (!installPrompt) {
      setShowInstallHelp(true);
      return;
    }
    installPrompt.prompt();
    await installPrompt.userChoice;
    window.__installPrompt = null;
    setInstallPrompt(null);
  };

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-100 to-slate-200 flex items-center justify-center p-6">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-green-600 border-t-transparent" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-100 to-slate-200 flex items-center justify-center p-6">
        <Card className="max-w-md w-full">
          <CardContent className="p-8 text-center space-y-4">
            <AlertTriangle className="w-16 h-16 text-amber-500 mx-auto" />
            <p className="text-lg font-semibold text-slate-900">{error}</p>
            <p className="text-sm text-slate-600">
              {error === "Servicio no disponible"
                ? "El carnet digital público no está activado en este momento. Contacta con el club."
                : "Comprueba que el enlace es correcto o contacta con el club."}
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const isActive = data.estado === "activo";
  // Abierto desde la mini app del carnet (en iPhone, cualquier acceso desde la pantalla de inicio lo es).
  const isCarnetApp = isStandalone && (isIOSDevice || new URLSearchParams(window.location.search).get("app") === "carnet");
  // Abierto dentro de la app del club: el carnet aún no está instalado como app propia.
  const insideClubApp = isStandalone && !isCarnetApp;

  return (
    <div className="relative min-h-screen flex items-center justify-center overflow-hidden bg-gradient-to-br from-[#fff4e8] via-[#ffe2c6] to-[#ffc58f] p-4 sm:p-6">
      <div className="pointer-events-none absolute -left-32 top-10 h-80 w-80 rounded-full bg-orange-600/20 blur-[100px]" />
      <div className="pointer-events-none absolute -right-32 bottom-0 h-96 w-96 rounded-full bg-orange-500/10 blur-[110px]" />
      <div className="relative max-w-md w-full space-y-6">
        <MemberCardVisual
          nombre={data.nombre}
          numeroSocio={data.numero_socio}
          fechaVencimiento={data.fecha_vencimiento}
          temporada={data.temporada}
          isActive={isActive}
          currentTime={currentTime}
        />

        {offline && savedAt && (
          <p className="text-center text-xs font-semibold text-orange-900 bg-white/70 rounded-lg py-2 px-3">
            Sin conexión · carnet guardado el {new Date(savedAt).toLocaleString("es-ES", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
          </p>
        )}

        <ComerciosDescuento comercios={data.comercios} isActive={isActive} />

        <CarnetComoUsar defaultOpen={!isCarnetApp} />

        {insideClubApp && (
          <div className="rounded-2xl bg-white/95 p-4 text-sm text-slate-700 shadow">
            <p className="font-bold text-slate-900">Estás viendo el carnet dentro de la app del club</p>
            <p className="mt-1">Para tenerlo como app independiente con su propio icono, ábrelo en Chrome y pulsa «Instalar mi carnet».</p>
            {!isIOSDevice && (
              <a
                href={`intent://club-deportivo-bustarviejo-copy-92897991.base44.app${window.location.pathname}${window.location.search}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(`https://club-deportivo-bustarviejo-copy-92897991.base44.app${window.location.pathname}${window.location.search}`)};end`}
                className="mt-3 w-full rounded-xl bg-orange-600 px-5 py-3.5 font-bold text-white shadow-lg flex items-center justify-center gap-2"
              >
                <Smartphone className="h-5 w-5" />
                Abrir en Chrome para instalar
              </a>
            )}
            <CarnetInstallHelp isIOS={isIOSDevice} />
          </div>
        )}

        {!isStandalone && (
          <div className="mx-auto w-full max-w-sm text-center">
            <button
              onClick={handleInstall}
              className="w-full rounded-xl bg-orange-600 px-5 py-3.5 font-bold text-white shadow-lg transition hover:bg-orange-700 flex items-center justify-center gap-2"
            >
              <Smartphone className="h-5 w-5" />
              {installPrompt ? "Instalar mi carnet" : "Añadir mi carnet al móvil"}
            </button>
            {showInstallHelp && <CarnetInstallHelp isIOS={isIOSDevice} />}
          </div>
        )}
        {isCarnetApp && (
          <p className="text-center text-sm font-semibold text-orange-900">✓ Carnet instalado en este móvil</p>
        )}
      </div>
    </div>
  );
}