import React, { useState } from "react";
import { X } from "lucide-react";
import FestiveDecor from "./FestiveDecor";

// Banner festivo sobrio, con identidad del club y sin ilustraciones caricaturescas.
export default function FestiveBanner({ clave, tema, mensaje, prueba }) {
  const key = `festivo_cerrado_${clave}_${new Date().toDateString()}`;
  const [cerrado, setCerrado] = useState(() => !prueba && sessionStorage.getItem(key) === "1");
  if (cerrado) return null;

  return (
    <div className="px-3 pt-3 lg:px-6 lg:pt-5">
      <section className={`festive-enter relative isolate overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br ${tema.fondo} shadow-lg`}>
        <div className="absolute inset-0 bg-[linear-gradient(115deg,rgba(255,255,255,.055),transparent_42%,rgba(255,255,255,.025))]" />
        <FestiveDecor clave={clave} />

        <div className="relative flex min-h-[148px] items-center px-5 py-6 pr-14 sm:min-h-[164px] sm:px-7 lg:px-10 lg:py-8">
          <div className="relative z-10 max-w-3xl">
            <div className="inline-flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.24em] text-white/65 sm:text-[11px]">
              <span className="h-px w-6 bg-amber-300/80" />
              CD Bustarviejo
              <span className="text-white/35">/</span>
              {tema.badge}
            </div>
            <h2 className={`mt-3 bg-gradient-to-r ${tema.tituloGradiente} bg-clip-text text-2xl font-semibold tracking-tight text-transparent sm:text-3xl lg:text-4xl`}>
              {tema.titulo}
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-white/78 sm:text-base">{mensaje}</p>
            {prueba && (
              <span className="mt-3 inline-flex rounded-full border border-white/15 bg-black/10 px-2.5 py-1 text-[10px] font-medium tracking-wide text-white/70">
                Vista previa · solo este dispositivo
              </span>
            )}
          </div>
          <div className="absolute bottom-5 right-5 hidden h-16 w-16 items-center justify-center rounded-full border border-white/15 bg-white/[0.04] sm:flex lg:bottom-7 lg:right-8 lg:h-20 lg:w-20">
            <span className="text-3xl font-light text-amber-100/85 lg:text-4xl" aria-hidden="true">{tema.emoji}</span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => { if (!prueba) sessionStorage.setItem(key, "1"); setCerrado(true); }}
          className="absolute right-3 top-3 z-20 rounded-full p-2 text-white/55 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
          aria-label="Cerrar decoración festiva"
        >
          <X className="h-4 w-4" />
        </button>
      </section>
    </div>
  );
}
