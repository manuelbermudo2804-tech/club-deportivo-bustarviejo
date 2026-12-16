import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { Card, CardContent } from "@/components/ui/card";
import { base44 } from "@/api/base44Client";
import { CheckCircle2, XCircle, Clock, MapPin, Phone, Store, AlertTriangle, Smartphone, ChevronDown } from "lucide-react";
import BackToWebsiteButton from "../components/public/BackToWebsiteButton";
import usePublicPageTracker from "../components/public/usePublicPageTracker";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";
import { es } from "date-fns/locale";

const CLUB_LOGO = "https://qtrypzzcjebvfcihiynt.supabase.co/storage/v1/object/public/base44-prod/public/6911b8e453ca3ac01fb134d6/e3f0a8e26_logo_cd_bustarviejo_mediano.jpg";

export default function PublicMemberCard() {
  usePublicPageTracker("PublicMemberCard");
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const [currentTime, setCurrentTime] = useState(new Date());
  const [installPrompt, setInstallPrompt] = useState(null);
  const [showInstallHelp, setShowInstallHelp] = useState(false);
  const [isIOSDevice] = useState(() => /iPhone|iPad|iPod/i.test(navigator.userAgent));
  const [isStandalone] = useState(() => window.matchMedia?.("(display-mode: standalone)").matches || navigator.standalone === true);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const token = params.get("token");

    if (token && /^[a-f0-9]{48,128}$/i.test(token)) {
      let manifestLink = document.querySelector('link[rel="manifest"]');
      if (!manifestLink) {
        manifestLink = document.createElement("link");
        manifestLink.rel = "manifest";
        document.head.appendChild(manifestLink);
      }
      manifestLink.href = `/functions/manifest?start_url=${encodeURIComponent(`/PublicMemberCard?token=${token}`)}&v=${token.slice(0, 12)}`;
    }

    if (!token) {
      setError("Enlace no válido");
      setLoading(false);
      return;
    }

    // El servidor valida el token y devuelve únicamente los datos públicos del carnet.
    (async () => {
      try {
        const response = await base44.functions.invoke('publicMemberCard', { action: 'getCard', token });
        const card = response?.data || response;
        if (!card || card.error) throw new Error(card?.error || 'No se pudo cargar el carnet');
        setData({
          nombre: card.nombre,
          numero_socio: card.numero_socio || "Pendiente de asignación",
          temporada: card.temporada || '',
          estado: card.estado,
          fecha_alta: card.fecha_alta || null,
          fecha_vencimiento: card.fecha_vencimiento || null,
          comercios: [],
        });
      } catch (err) {
        console.error('Error loading public card:', err);
        setError(err.message || 'Error al cargar el carnet');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  useEffect(() => {
    const onInstallAvailable = (event) => {
      event.preventDefault();
      setInstallPrompt(event);
    };
    window.addEventListener("beforeinstallprompt", onInstallAvailable);
    return () => window.removeEventListener("beforeinstallprompt", onInstallAvailable);
  }, []);

  const handleInstall = async () => {
    if (!installPrompt) {
      setShowInstallHelp(true);
      return;
    }
    installPrompt.prompt();
    await installPrompt.userChoice;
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

  return (
    <div className={`min-h-screen flex items-center justify-center p-6 transition-all duration-500 ${
      isActive
        ? "bg-gradient-to-br from-green-600 via-green-700 to-green-900"
        : "bg-gradient-to-br from-red-600 via-red-700 to-red-900"
    }`}>
      <BackToWebsiteButton />
      <div className="max-w-md w-full space-y-6">
        {/* CARNET DIGITAL */}
        <div className="space-y-4">
          <div className={`relative mx-auto aspect-[1.52/1] w-full overflow-hidden rounded-2xl border-2 ${isActive ? "border-amber-200/90 bg-gradient-to-br from-red-950 via-red-700 to-orange-500" : "border-slate-400 bg-gradient-to-br from-slate-950 via-slate-800 to-slate-700"} p-3 text-white shadow-[0_22px_55px_rgba(0,0,0,0.5)] sm:p-5`}>
            <div className="pointer-events-none absolute -right-12 -top-24 h-72 w-72 rounded-full border-[28px] border-white/10 shadow-[0_0_55px_rgba(255,255,255,0.24)]" />
            <motion.div aria-hidden="true" className="pointer-events-none absolute inset-y-0 -left-1/2 z-20 w-1/2 skew-x-[-22deg] bg-gradient-to-r from-transparent via-white/35 to-transparent" animate={{ x: ["0%", "360%"] }} transition={{ duration: 5, repeat: Infinity, ease: "linear", repeatDelay: 1 }} />
            <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(125deg,transparent_25%,rgba(255,255,255,0.20)_48%,transparent_62%)]" />
            <div className="pointer-events-none absolute bottom-[-55%] left-[-10%] h-[95%] w-[130%] rotate-[-13deg] rounded-[50%] border-t-2 border-white/25 bg-gradient-to-r from-red-500/10 via-orange-300/25 to-transparent" />
            <div className="relative z-10 flex h-full flex-col justify-between">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl border border-amber-100 bg-gradient-to-br from-white via-amber-100 to-amber-300 p-1 shadow-[0_0_24px_rgba(255,230,150,0.9)] sm:h-16 sm:w-16"><img src={CLUB_LOGO} alt="Escudo CD Bustarviejo" className="relative z-0 h-full w-full rounded-lg bg-white object-contain p-1" /><motion.div aria-hidden="true" className="pointer-events-none absolute inset-0 z-10 rounded-xl bg-gradient-to-tr from-transparent via-white/65 to-transparent" animate={{ opacity: [0.12, 0.75, 0.12] }} transition={{ duration: 2.5, repeat: Infinity }} /></div>
                  <div><p className="text-[9px] font-bold uppercase tracking-[0.24em] text-amber-100 sm:text-xs">Club Deportivo</p><h1 className="text-lg font-black uppercase leading-tight tracking-wide sm:text-2xl">Bustarviejo</h1><p className="text-[9px] font-semibold tracking-[0.2em] text-white/80 sm:text-xs">CARNET OFICIAL DE SOCIO</p></div>
                </div>
                <div className={`rounded-full border px-2 py-1 text-[9px] font-black tracking-widest shadow-lg sm:px-3 sm:text-xs ${isActive ? "border-emerald-200 bg-emerald-400/20 text-emerald-50" : "border-red-200 bg-red-950/60 text-red-100"}`}>{isActive ? "● ACTIVO" : "● NO VÁLIDO"}</div>
              </div>
              <div className="grid grid-cols-[1fr_auto] items-end gap-2">
                <div className="min-w-0">
                  <p className="text-[8px] font-bold uppercase tracking-[0.2em] text-amber-100 sm:text-[10px]">Socio titular</p>
                  <p className="truncate text-sm font-extrabold leading-tight drop-shadow sm:text-xl">{data.nombre}</p>
                  <p className="mt-2 text-[8px] font-bold uppercase tracking-[0.2em] text-amber-100 sm:text-[10px]">Número de socio</p>
                  <p className="text-sm font-black tracking-wider sm:text-lg">{data.numero_socio}</p>
                  <p className="mt-1 text-[8px] text-white/80 sm:text-[10px]">Válido hasta: {data.fecha_vencimiento ? format(new Date(data.fecha_vencimiento), "dd/MM/yyyy") : "Sin fecha"}</p>
                </div>
                <div className="text-right"><p className="text-[8px] font-bold uppercase tracking-widest text-amber-100 sm:text-[10px]">Temporada</p><p className="text-xs font-black sm:text-sm">{data.temporada || "Socio oficial"}</p></div>
              </div>
              <div className="mt-2 flex items-end justify-between gap-2 border-t border-white/25 pt-2"><div><p className="text-[7px] font-bold uppercase tracking-[0.18em] text-amber-100 sm:text-[9px]"><Clock className="mr-1 inline h-3 w-3" /> Hora actual · antifraude</p><p className="font-mono text-lg font-black leading-none tracking-[0.16em] sm:text-2xl">{format(currentTime, "HH:mm:ss")}</p></div><p className="text-right text-[7px] capitalize text-white/80 sm:text-[9px]">{format(currentTime, "dd/MM/yyyy")}</p></div>
            </div>
            {!isActive && <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center bg-slate-950/25"><span className="rotate-[-12deg] border-y-2 border-red-300 bg-red-950/90 px-5 py-2 text-xl font-black tracking-[0.22em] text-red-100 shadow-2xl sm:text-2xl">NO VÁLIDO</span></div>}
            <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-white/80" />
          </div>
        </div>

        {/* Comercios */}
        {data.comercios && data.comercios.length > 0 && (
          <Card className="border-2 border-white shadow-xl">
            <CardContent className="p-6">
              <h2 className="text-xl font-bold text-white mb-4 flex items-center gap-2">
                <Store className="w-6 h-6" />
                🏪 Descuentos Disponibles
              </h2>
              <div className="space-y-3">
                {data.comercios.map((comercio, index) => (
                  <div key={index} className="bg-white rounded-xl p-4 shadow-sm">
                    <div className="flex items-start justify-between mb-2">
                      <div className="flex-1">
                        <h3 className="font-bold text-slate-900">{comercio.nombre}</h3>
                        {comercio.categoria && (
                          <Badge className="mt-1 bg-orange-100 text-orange-700 text-xs">{comercio.categoria}</Badge>
                        )}
                      </div>
                      <Badge className="bg-green-600 text-white text-lg font-bold px-3 py-1">{comercio.descuento}</Badge>
                    </div>
                    {comercio.direccion && (
                      <p className="text-sm text-slate-600 flex items-center gap-1 mt-2">
                        <MapPin className="w-3 h-3" /> {comercio.direccion}
                      </p>
                    )}
                    {comercio.telefono && (
                      <p className="text-sm text-slate-600 flex items-center gap-1 mt-1">
                        <Phone className="w-3 h-3" /> {comercio.telefono}
                      </p>
                    )}
                    {comercio.codigo_descuento && isActive && (
                      <div className="mt-3 bg-blue-50 border-2 border-blue-300 border-dashed rounded-lg p-3">
                        <p className="text-xs text-blue-700 font-semibold mb-1">🏷️ Código de descuento:</p>
                        <p className="text-lg font-mono font-black text-blue-900 tracking-wider text-center bg-white rounded px-2 py-1 border border-blue-200 select-all">{comercio.codigo_descuento}</p>
                        {comercio.instrucciones_codigo && (
                          <p className="text-xs text-blue-600 mt-1.5 text-center">{comercio.instrucciones_codigo}</p>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Info */}
        <Card className="border-2 border-white shadow-xl bg-white/95">
          <CardContent className="p-6 space-y-4">
            <div className="text-center">
              <h3 className="text-lg font-bold text-slate-900 mb-2">🎫 Mucho más que un carnet</h3>
              <p className="text-sm text-slate-700 leading-relaxed">
                Este carnet acredita tu condición de <strong>socio oficial del CD Bustarviejo</strong>. Ser socio te permitirá acceder a ventajas y condiciones especiales en los torneos, campus, jornadas y demás eventos organizados por el club. En cada actividad se indicará qué beneficio corresponde a los socios y cómo utilizarlo.
              </p>
            </div>

            <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 space-y-3">
              <div className="text-center">
                <h4 className="font-bold text-blue-950">📲 Lleva tu carnet en el móvil</h4>
                <p className="mt-1 text-xs text-blue-800">Añádelo una vez y tendrás un icono directo a tu carnet personal.</p>
              </div>
              {!isStandalone && (
                <button onClick={handleInstall} className="w-full rounded-xl bg-green-700 hover:bg-green-800 text-white font-bold py-3 px-4 flex items-center justify-center gap-2 shadow-lg">
                  <Smartphone className="w-5 h-5" />
                  {installPrompt ? "Instalar mi carnet" : "Añadir mi carnet a inicio"}
                </button>
              )}
              {isStandalone && <p className="text-center text-sm font-semibold text-green-800">✓ Ya tienes el carnet instalado en este dispositivo.</p>}
              {showInstallHelp && !isStandalone && (
                <div className="rounded-lg bg-white border border-blue-200 p-3 text-sm text-slate-700 space-y-2">
                  {isIOSDevice ? (
                    <>
                      <p className="font-bold">En iPhone:</p>
                      <p>1. Abre este enlace en <strong>Safari</strong>.</p>
                      <p>2. Pulsa <strong>Compartir</strong> (cuadrado con flecha ↑).</p>
                      <p>3. Elige <strong>«Añadir a pantalla de inicio»</strong> y confirma.</p>
                    </>
                  ) : (
                    <>
                      <p className="font-bold">En Android:</p>
                      <p>Abre el menú de Chrome (⋮) y pulsa <strong>«Instalar aplicación»</strong> o <strong>«Añadir a pantalla de inicio»</strong>.</p>
                    </>
                  )}
                </div>
              )}
              {!isStandalone && !showInstallHelp && !installPrompt && (
                <button onClick={() => setShowInstallHelp(true)} className="w-full text-xs font-semibold text-blue-800 underline inline-flex items-center justify-center gap-1">
                  Ver instrucciones <ChevronDown className="w-3 h-3" />
                </button>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}