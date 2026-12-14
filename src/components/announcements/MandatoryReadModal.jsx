import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Loader2, ShieldAlert, CheckCircle2 } from "lucide-react";
import { playerAllCategories } from "../utils/playerCategoryFilter";
import { announcementTargetsUser } from "../utils/announcementRecipientFilter";
import AnnouncementRichText from "./AnnouncementRichText";

// Modal bloqueante de acuse de recibo obligatorio (Estrategia A).
// Se muestra al abrir la app si el usuario tiene anuncios marcados como
// "requiere_confirmacion" que aún no ha confirmado. No se puede cerrar
// hasta pulsar "He leído este anuncio".
export default function MandatoryReadModal({ user }) {
  const [pending, setPending] = useState([]);
  const [index, setIndex] = useState(0);
  const [checked, setChecked] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    if (!user || user.role === "admin") return;
    let cancelled = false;

    const load = async () => {
      try {
        const [announcements, allPlayers] = await Promise.all([
          base44.entities.Announcement.filter({ requiere_confirmacion: true, publicado: true }),
          base44.entities.Player.filter({ email_padre: user.email }).catch(() => []),
        ]);

        // Categorías del usuario (para segmentación por grupo)
        const byTutor2 = await base44.entities.Player.filter({ email_tutor_2: user.email }).catch(() => []);
        const byJugador = await base44.entities.Player.filter({ email_jugador: user.email }).catch(() => []);
        const byMinor = await base44.entities.Player.filter({ acceso_menor_email: user.email }).catch(() => []);
        const myPlayers = [...allPlayers, ...byTutor2, ...byJugador, ...byMinor];
        const sports = [...new Set(myPlayers.flatMap((p) => playerAllCategories(p)))];

        const now = new Date();
        const relevant = announcements.filter((a) => {
          // Ya confirmado por este usuario
          if ((a.confirmado_por || []).some((c) => c.email === user.email)) return false;

          // Caducidad
          if (a.tipo_caducidad === "horas" && a.fecha_caducidad_calculada) {
            if (now > new Date(a.fecha_caducidad_calculada)) return false;
          } else if (a.fecha_expiracion) {
            if (now > new Date(a.fecha_expiracion)) return false;
          }

          // Misma regla de destinatarios que anuncios, banners y alertas.
          return announcementTargetsUser(a, user, sports);
        });

        if (!cancelled) {
          setPending(prev => prev.length ? prev : relevant);
          setLoaded(true);
        }
      } catch (e) {
        if (!cancelled) setLoaded(true);
      }
    };

    // Reconsultar al volver a la app y periódicamente: el anuncio puede publicarse
    // mientras la sesión familiar ya está abierta.
    load();
    const refresh = () => {
      if (document.visibilityState === "visible") load();
    };
    const interval = window.setInterval(refresh, 30000);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [user]);

  const current = pending[index];

  const handleConfirm = async () => {
    if (!current || confirming) return;
    setConfirming(true);
    setErrorMessage("");
    try {
      // Guardar mediante función de servidor para evitar bloqueos por permisos
      // de actualización de anuncios desde cuentas que no son administradoras.
      const response = await base44.functions.invoke("confirmAnnouncementRead", {
        announcement_id: current.id
      });
      if (response?.data?.success !== true) {
        throw new Error(response?.data?.error || "No se pudo guardar la confirmación");
      }

      // Avanzar al siguiente o cerrar
      if (index < pending.length - 1) {
        setIndex(index + 1);
        setChecked(false);
      } else {
        setPending([]);
      }
    } catch (e) {
      // Mostrar el error real y permitir reintentar.
      setErrorMessage(e?.message || "No se pudo guardar la confirmación. Inténtalo de nuevo.");
    } finally {
      setConfirming(false);
    }
  };

  if (!loaded || !current) return null;

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="w-full max-w-lg bg-white rounded-2xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
        <div className="bg-gradient-to-r from-red-600 to-red-700 p-5 text-white flex items-center gap-3">
          <ShieldAlert className="w-7 h-7 shrink-0" />
          <div>
            <p className="text-xs font-medium opacity-90">Anuncio importante del club</p>
            <h2 className="text-lg font-bold leading-tight"><AnnouncementRichText text={current.titulo} inline /></h2>
          </div>
        </div>

        <div className="p-5 overflow-y-auto flex-1">
          <AnnouncementRichText text={current.contenido} className="text-sm text-slate-700 break-words leading-relaxed space-y-1" />

          {pending.length > 1 && (
            <p className="mt-4 text-xs text-slate-400 text-center">
              {index + 1} de {pending.length} anuncios por confirmar
            </p>
          )}
        </div>

        <div className="p-5 border-t border-slate-100 bg-slate-50 space-y-3">
          <label className="flex items-center gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={checked}
              onChange={(e) => setChecked(e.target.checked)}
              className="w-5 h-5 accent-red-600"
            />
            <span className="text-sm font-medium text-slate-800">He leído este anuncio</span>
          </label>
          {errorMessage && (
            <p role="alert" className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg p-3 break-words">
              {errorMessage}
            </p>
          )}
          <Button
            onClick={handleConfirm}
            disabled={!checked || confirming}
            className="w-full bg-red-600 hover:bg-red-700 h-11"
          >
            {confirming ? (
              <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Confirmando...</>
            ) : (
              <><CheckCircle2 className="w-4 h-4 mr-2" /> Confirmar lectura</>
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}