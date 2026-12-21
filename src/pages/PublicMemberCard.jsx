import { useState, useEffect } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { base44 } from "@/api/base44Client";
import { AlertTriangle, Smartphone } from "lucide-react";
import usePublicPageTracker from "../components/public/usePublicPageTracker";
import MemberCardVisual from "@/components/membership/MemberCardVisual";
import ComerciosDescuento from "@/components/membership/ComerciosDescuento";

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
          comercios: card.comercios || [],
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

        <ComerciosDescuento comercios={data.comercios} isActive={isActive} />

        {!isStandalone && (
          <div className="mx-auto w-full max-w-sm text-center">
            <button
              onClick={handleInstall}
              className="w-full rounded-xl bg-orange-600 px-5 py-3.5 font-bold text-white shadow-lg transition hover:bg-orange-700 flex items-center justify-center gap-2"
            >
              <Smartphone className="h-5 w-5" />
              {installPrompt ? "Instalar mi carnet" : "Añadir mi carnet al móvil"}
            </button>
            {showInstallHelp && (
              <div className="mt-3 rounded-xl bg-white/95 p-4 text-left text-sm text-slate-700 shadow">
                {isIOSDevice ? (
                  <>
                    <p className="font-bold text-slate-900">En iPhone</p>
                    <p className="mt-1">Abre este enlace en Safari, pulsa Compartir y selecciona «Añadir a pantalla de inicio».</p>
                  </>
                ) : (
                  <>
                    <p className="font-bold text-slate-900">Instalación</p>
                    <p className="mt-1">Abre el menú de Chrome y selecciona «Instalar aplicación» o «Añadir a pantalla de inicio».</p>
                  </>
                )}
              </div>
            )}
          </div>
        )}
        {isStandalone && (
          <p className="text-center text-sm font-semibold text-orange-900">✓ Mi Carnet está instalado en este dispositivo.</p>
        )}
      </div>
    </div>
  );
}