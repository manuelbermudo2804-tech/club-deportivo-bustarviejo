import React from "react";
import { MapPin, Phone, Mail, Trophy, Sparkles } from "lucide-react";

const BLOQUE_COLORES = [
  "bg-gradient-to-r from-orange-50 to-yellow-50 border-orange-200 text-orange-800",
  "bg-gradient-to-r from-green-50 to-emerald-50 border-green-200 text-green-800",
  "bg-gradient-to-r from-red-50 to-pink-50 border-red-200 text-red-800",
];

/**
 * Cartel festivo con la información configurada en San Isidro (admin → Configuración).
 */
export default function EventInfoBanner({ config }) {
  const programa = config?.programa || [];
  return (
    <div className="space-y-3">
      <div className="relative overflow-hidden rounded-2xl shadow-xl">
        <div className="absolute inset-0 bg-gradient-to-br from-red-600 via-orange-500 to-yellow-400" />
        <div className="absolute top-0 left-0 right-0 h-3 flex">
          {Array.from({ length: 24 }).map((_, i) => (
            <div key={i} className="flex-1" style={{ background: ["#dc2626", "#facc15", "#16a34a", "#2563eb", "#f97316"][i % 5] }} />
          ))}
        </div>
        <div className="relative p-5 text-center text-white">
          <div className="inline-flex items-center gap-1 bg-white/20 backdrop-blur rounded-full px-3 py-1 text-xs font-semibold mb-2">
            <Sparkles className="w-3 h-3" /> JORNADA DEPORTIVA Y FESTIVA
          </div>
          <h2 className="text-3xl font-black drop-shadow-lg">SAN ISIDRO {config?.edicion}</h2>
          {config?.fecha_evento_texto && (
            <div className="mt-2 inline-block bg-white text-red-700 font-black text-lg px-5 py-1.5 rounded-full shadow-md uppercase">
              🗓️ {config.fecha_evento_texto}
            </div>
          )}
          {config?.lugar && (
            <p className="mt-2 text-sm font-semibold flex items-center justify-center gap-1">
              <MapPin className="w-4 h-4" /> {config.lugar}
            </p>
          )}
        </div>
      </div>

      {programa.length > 0 && (
        <div className="bg-white rounded-2xl shadow-md border border-orange-200 p-4 space-y-3">
          <h3 className="font-black text-slate-800 text-sm flex items-center gap-2">
            <Trophy className="w-4 h-4 text-orange-600" /> PROGRAMA DEL DÍA
          </h3>
          {programa.map((b, i) => (
            <div key={i} className={`rounded-xl p-3 border ${BLOQUE_COLORES[i % BLOQUE_COLORES.length]}`}>
              <p className="font-bold text-sm">{b.titulo}</p>
              <ul className="mt-2 space-y-1 text-sm text-slate-700">
                {(b.detalle || "").split("\n").filter(l => l.trim()).map((l, j) => (
                  <li key={j} className="flex items-start gap-1.5"><span className="text-green-600 font-bold">✓</span>{l}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}

      <div className="bg-gradient-to-r from-yellow-300 to-orange-300 rounded-2xl p-4 text-center shadow-md">
        {config?.mensaje_final && <p className="font-black text-red-800 text-sm">{config.mensaje_final}</p>}
        <p className="text-xs text-slate-700 mt-1 font-semibold">💪 Ayúdanos a recaudar fondos para el deporte base en Bustarviejo</p>
      </div>

      <div className="bg-slate-800 text-white rounded-2xl p-3 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs">
        <a href="tel:606046828" className="flex items-center gap-1 font-semibold hover:text-yellow-300">
          <Phone className="w-3 h-3" /> 606 046 828
        </a>
        <a href="mailto:info@cdbustarviejo.com" className="flex items-center gap-1 font-semibold hover:text-yellow-300">
          <Mail className="w-3 h-3" /> info@cdbustarviejo.com
        </a>
      </div>
    </div>
  );
}