import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { BadgeCheck, Loader2 } from "lucide-react";
import { toast } from "sonner";

// "¿Eres socio?" — correo + DNI → código por email → socio verificado.
export default function SocioVerificacionBox({ verificado, nombre, onVerified, color = "#ea580c", texto }) {
  const [abierto, setAbierto] = useState(false);
  const [email, setEmail] = useState("");
  const [dni, setDni] = useState("");
  const [challengeId, setChallengeId] = useState("");
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);

  const call = async (payload) => {
    setLoading(true);
    try {
      const { data } = await base44.functions.invoke("socioVerificacion", payload);
      return data;
    } catch (e) {
      toast.error(e?.response?.data?.error || "No se ha podido verificar. Inténtalo de nuevo.");
      return null;
    } finally {
      setLoading(false);
    }
  };

  const pedirCodigo = async () => {
    const d = await call({ action: "request_code", email, dni });
    if (!d) return;
    toast.success(d.message);
    if (d.challenge_id) setChallengeId(d.challenge_id);
  };

  const verificar = async () => {
    const d = await call({ action: "verify_code", challenge_id: challengeId, code });
    if (d?.verified) {
      onVerified(d.socio_token, d.nombre);
      toast.success("¡Socio verificado!");
    }
  };

  if (verificado) {
    return (
      <div className="flex items-center gap-2 p-4 rounded-2xl bg-green-50 border-2 border-green-200 text-green-800 font-semibold">
        <BadgeCheck className="w-5 h-5" /> Socio verificado{nombre ? `: ${nombre}` : ""}. Se aplican tus ventajas.
      </div>
    );
  }

  const input = "w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm";
  return (
    <div className="p-4 rounded-2xl border-2 bg-white space-y-3" style={{ borderColor: `${color}55` }}>
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <p className="font-bold text-slate-900">¿Eres socio del club?</p>
          <p className="text-sm text-slate-600">{texto || "Los socios tienen precio especial y prioridad en las plazas."}</p>
        </div>
        {!abierto && (
          <button type="button" onClick={() => setAbierto(true)} className="px-4 py-2 rounded-xl text-white text-sm font-bold" style={{ background: color }}>
            Soy socio
          </button>
        )}
      </div>
      {abierto && !challengeId && (
        <div className="grid sm:grid-cols-2 gap-2">
          <input type="email" placeholder="Correo del socio" value={email} onChange={(e) => setEmail(e.target.value)} className={input} />
          <input type="text" placeholder="DNI / NIE" value={dni} onChange={(e) => setDni(e.target.value)} className={input} />
          <button type="button" onClick={pedirCodigo} disabled={loading || !email || !dni} className="sm:col-span-2 px-4 py-2.5 rounded-xl text-white text-sm font-bold disabled:opacity-60" style={{ background: color }}>
            {loading ? <Loader2 className="w-4 h-4 animate-spin inline" /> : "Enviarme el código"}
          </button>
        </div>
      )}
      {challengeId && (
        <div className="flex gap-2">
          <input inputMode="numeric" maxLength={6} placeholder="Código de 6 cifras" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} className={input} />
          <button type="button" onClick={verificar} disabled={loading || code.length !== 6} className="px-4 py-2 rounded-xl text-white text-sm font-bold disabled:opacity-60" style={{ background: color }}>
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : "Verificar"}
          </button>
        </div>
      )}
      <p className="text-xs text-slate-500">
        ¿Aún no eres socio? <a href="/AltaSocio" target="_blank" rel="noreferrer" className="font-semibold underline" style={{ color }}>Hazte socio</a>
      </p>
    </div>
  );
}