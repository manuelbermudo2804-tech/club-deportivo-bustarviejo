import React, { useState } from "react";
import { X } from "lucide-react";

export default function FestiveBanner({ clave, tema, mensaje, prueba }) {
  const storageKey = `festivo_cerrado_${clave}_${new Date().toDateString()}`;
  const [cerrado, setCerrado] = useState(() => !prueba && sessionStorage.getItem(storageKey) === "1");
  if (cerrado) return null;

  const cerrar = () => {
    if (!prueba) sessionStorage.setItem(storageKey, "1");
    setCerrado(true);
  };

  if (clave === "navidad") {
    return (
      <div className="px-3 pt-2 lg:px-5 lg:pt-3">
        <section className="relative isolate flex min-h-[88px] items-center justify-center overflow-hidden rounded-xl border border-[#d9bd79]/70 bg-[linear-gradient(112deg,#123b2b_0%,#1d563d_48%,#123b2b_100%)] px-10 py-5 shadow-[0_8px_24px_rgba(17,55,39,.18)] sm:min-h-[100px] sm:rounded-2xl sm:px-14">
          <span aria-hidden="true" className="pointer-events-none absolute inset-[5px] rounded-[9px] border border-white/10 sm:rounded-[13px]" />
          <span aria-hidden="true" className="pointer-events-none absolute -left-8 top-1/2 h-28 w-28 -translate-y-1/2 rounded-full bg-[#d8b96c]/10 blur-2xl" />
          <span aria-hidden="true" className="pointer-events-none absolute -right-8 top-1/2 h-28 w-28 -translate-y-1/2 rounded-full bg-[#d8b96c]/10 blur-2xl" />
          <div className="relative z-10 flex max-w-4xl items-center justify-center gap-3 text-center sm:gap-5">
            <span aria-hidden="true" className="shrink-0 text-lg text-[#f2d58c] drop-shadow-[0_0_8px_rgba(242,213,140,.45)] sm:text-2xl">✦</span>
            <h2 className="text-balance text-[clamp(12px,2.1vw,19px)] font-extrabold leading-snug tracking-[.045em] text-[#fff7df] drop-shadow-sm">
              EL C.D. BUSTARVIEJO OS DESEA UNA FELIZ NAVIDAD
            </h2>
            <span aria-hidden="true" className="shrink-0 text-lg text-[#f2d58c] drop-shadow-[0_0_8px_rgba(242,213,140,.45)] sm:text-2xl">✦</span>
          </div>
          {prueba && <span className="absolute bottom-1.5 left-1/2 -translate-x-1/2 text-[9px] text-white/55">Vista previa</span>}
          <button type="button" onClick={cerrar} className="absolute right-2 top-2 z-20 rounded-full p-1.5 text-white/65 transition hover:bg-white/10 hover:text-white" aria-label="Cerrar banner navideño">
            <X className="h-4 w-4" />
          </button>
        </section>
      </div>
    );
  }

  return (
    <div className="px-3 pt-2 lg:px-5 lg:pt-3">
      <section className={`relative overflow-hidden rounded-xl border border-white/15 bg-gradient-to-r ${tema.fondo} px-5 py-5 text-white shadow-lg`}>
        <p className="text-[10px] font-bold uppercase tracking-[.2em] text-white/75">C.D. Bustarviejo · {tema.badge}</p>
        <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-white">{tema.titulo}</h2>
        <p className="mt-1 max-w-3xl text-sm leading-relaxed text-white/90">{mensaje}</p>
        {prueba && <span className="mt-2 inline-flex rounded-full border border-white/30 bg-white/10 px-2 py-1 text-[10px] text-white">Vista previa</span>}
      </section>
    </div>
  );
}
