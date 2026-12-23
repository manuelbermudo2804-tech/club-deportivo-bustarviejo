import React, { useState } from "react";
import { X } from "lucide-react";

// Banner navideño inspirado directamente en la portada web del CD Bustarviejo:
// fotografía del club, escudo protagonista, guirnalda luminosa y saludo editorial.
export default function FestiveBanner({ clave, tema, mensaje, prueba }) {
  const key = `festivo_cerrado_${clave}_${new Date().toDateString()}`;
  const [cerrado, setCerrado] = useState(() => !prueba && sessionStorage.getItem(key) === "1");
  if (cerrado) return null;

  const esNavidad = clave === "navidad";

  if (!esNavidad) {
    return (
      <div className="px-3 pt-2 lg:px-5 lg:pt-3">
        <section className={`relative overflow-hidden rounded-2xl border border-white/15 bg-gradient-to-r ${tema.fondo} px-5 py-5 text-white shadow-lg`}>
          <p className="text-[10px] font-bold uppercase tracking-[.2em] text-white/75">C.D. Bustarviejo · {tema.badge}</p>
          <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-white">{tema.titulo}</h2>
          <p className="mt-1 max-w-3xl text-sm leading-relaxed text-white/90">{mensaje}</p>
          {prueba && <span className="mt-2 inline-flex rounded-full border border-white/30 bg-white/10 px-2 py-1 text-[10px] text-white">Vista previa · solo este dispositivo</span>}
        </section>
        <button type="button" onClick={() => { if (!prueba) sessionStorage.setItem(key, "1"); setCerrado(true); }} className="sr-only" aria-label="Cerrar decoración festiva"><X /></button>
      </div>
    );
  }

  return (
    <div className="px-3 pt-2 lg:px-5 lg:pt-3">
      <section className="relative isolate min-h-[190px] overflow-hidden rounded-2xl border border-amber-200/40 bg-[#1b211b] shadow-[0_12px_34px_rgba(15,23,42,.22)] sm:min-h-[220px]">
        <div className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: "url('https://www.cdbustarviejo.com/img/fondo_optimizado.jpg')", backgroundPosition: "center 42%" }} />
        <div className="absolute inset-0 bg-[linear-gradient(105deg,rgba(8,24,19,.78),rgba(12,27,22,.48)_52%,rgba(40,20,10,.62))]" />
        <div className="absolute inset-0 opacity-60" style={{ backgroundImage: "radial-gradient(2px 2px at 18px 34px,#fff 98%,transparent),radial-gradient(2px 2px at 78px 118px,#fff 98%,transparent),radial-gradient(1.5px 1.5px at 145px 72px,#ffe5ad 98%,transparent),radial-gradient(2px 2px at 218px 158px,#fff 98%,transparent),radial-gradient(1.5px 1.5px at 286px 42px,#ffe5ad 98%,transparent)", backgroundSize: "320px 190px" }} />

        {/* Guirnalda superior de pequeñas luces cálidas */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-10 sm:h-12" style={{ background: "radial-gradient(ellipse at 50% -18px,transparent 0 58%,rgba(255,255,255,.78) 59% 60%,transparent 61%) top center / 100% 30px no-repeat,linear-gradient(180deg,rgba(10,15,12,.28),transparent)" }}>
          <div className="absolute inset-x-0 top-[18px] h-5" style={{ background: "radial-gradient(ellipse at center,#ffe9a6 0 4px,rgba(255,219,117,.38) 5px,transparent 11px) 0 0 / 7.14% 20px repeat-x,radial-gradient(ellipse at center,#e75b36 0 3px,rgba(231,91,54,.25) 4px,transparent 9px) 3.57% 3px / 7.14% 20px repeat-x", filter: "drop-shadow(0 0 8px rgba(255,220,130,.85))" }} />
        </div>

        <div className="relative z-10 flex min-h-[190px] flex-col items-center justify-center px-5 pb-5 pt-12 text-center sm:min-h-[220px] sm:px-8 sm:pb-6 sm:pt-14">
          <img src="https://www.cdbustarviejo.com/img/escudo.png" alt="Escudo del CD Bustarviejo" className="mb-3 h-[62px] w-[62px] object-contain drop-shadow-[0_0_10px_rgba(255,205,105,.65)] sm:mb-3 sm:h-[76px] sm:w-[76px]" />
          <div className="inline-flex max-w-full items-center justify-center gap-2 rounded-full border border-amber-200/80 bg-gradient-to-r from-[#123727]/95 to-[#223e2b]/95 px-3 py-2 text-[9px] font-extrabold leading-snug tracking-[.055em] text-[#fff2cc] shadow-[0_0_0_4px_rgba(255,211,120,.08),0_10px_28px_rgba(0,0,0,.32)] sm:gap-3 sm:px-5 sm:py-2.5 sm:text-xs">
            <span className="text-amber-300 drop-shadow-[0_0_8px_rgba(255,211,109,.9)]">✦</span>
            <span>EL C.D. BUSTARVIEJO OS DESEA UNA FELIZ NAVIDAD</span>
            <span className="text-amber-300 drop-shadow-[0_0_8px_rgba(255,211,109,.9)]">✦</span>
          </div>
          <p className="mt-3 max-w-2xl text-xs leading-relaxed text-white/95 drop-shadow sm:text-sm">{mensaje}</p>
          {prueba && <span className="mt-2 rounded-full border border-white/30 bg-black/20 px-2.5 py-1 text-[10px] font-medium text-white">Vista previa · solo este dispositivo</span>}
        </div>

        <button type="button" onClick={() => { if (!prueba) sessionStorage.setItem(key, "1"); setCerrado(true); }} className="absolute right-2 top-2 z-20 rounded-full border border-white/30 bg-black/25 p-1.5 text-white/90 backdrop-blur-sm transition hover:bg-black/50" aria-label="Cerrar decoración festiva">
          <X className="h-4 w-4" />
        </button>
      </section>
    </div>
  );
}
