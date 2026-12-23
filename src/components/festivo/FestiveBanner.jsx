import React, { useState } from "react";
import { X } from "lucide-react";
import FestiveDecor from "./FestiveDecor";

// Banner compacto: la felicitación se lee con claridad y no desplaza el contenido.
export default function FestiveBanner({ clave, tema, mensaje, prueba }) {
  const key = `festivo_cerrado_${clave}_${new Date().toDateString()}`;
  const [cerrado, setCerrado] = useState(() => !prueba && sessionStorage.getItem(key) === "1");
  if (cerrado) return null;

  const esNavidad = clave === "navidad";
  const fondo = esNavidad
    ? "from-[#245b43] via-[#1d503b] to-[#173f32]"
    : tema.fondo;

  return (
    <div className="px-3 pt-2 lg:px-5 lg:pt-3">
      <section className={`festive-enter relative isolate overflow-hidden rounded-xl border border-white/15 bg-gradient-to-r ${fondo} shadow-sm`}>
        <FestiveDecor clave={clave} />
        <div className="relative flex min-h-[88px] items-center px-4 py-3 pr-12 sm:min-h-[96px] sm:px-6 lg:px-7">
          <div className="relative z-10 min-w-0">
            <div className="flex items-center gap-2 text-[9px] font-semibold uppercase tracking-[0.18em] text-white/85 sm:text-[10px]">
              <span className="h-px w-4 bg-amber-200" />
              CD Bustarviejo
              <span className="text-white/60">·</span>
              {tema.badge}
            </div>
            <h2 className="mt-1 text-lg font-bold leading-tight tracking-tight !text-white sm:text-xl">
              {tema.titulo}
            </h2>
            <p className="mt-1 max-w-3xl text-xs leading-snug !text-white/90 sm:text-sm">
              {mensaje}
            </p>
            {prueba && (
              <span className="mt-2 inline-flex rounded-full border border-white/25 bg-white/10 px-2 py-0.5 text-[9px] font-medium text-white">
                Vista previa · solo este dispositivo
              </span>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={() => { if (!prueba) sessionStorage.setItem(key, "1"); setCerrado(true); }}
          className="absolute right-2 top-2 z-20 rounded-full p-1.5 text-white/80 transition-colors hover:bg-white/15 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
          aria-label="Cerrar decoración festiva"
        >
          <X className="h-4 w-4" />
        </button>
      </section>
    </div>
  );
}
