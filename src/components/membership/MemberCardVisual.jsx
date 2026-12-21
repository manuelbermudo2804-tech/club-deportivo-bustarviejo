import React from "react";
import { motion } from "framer-motion";
import { Clock } from "lucide-react";
import { format } from "date-fns";

const CLUB_LOGO = "https://qtrypzzcjebvfcihiynt.supabase.co/storage/v1/object/public/base44-prod/public/6911b8e453ca3ac01fb134d6/e3f0a8e26_logo_cd_bustarviejo_mediano.jpg";

// Carnet de socio: el mismo diseño en la app y en el enlace público de socios externos.
export default function MemberCardVisual({ nombre, numeroSocio, fechaVencimiento, temporada, isActive, currentTime }) {
  return (
    <div className="relative mx-auto aspect-[1.52/1] w-full overflow-hidden rounded-[1.4rem] border border-orange-300/70 bg-gradient-to-br from-[#ff7a00] via-[#f05a00] to-[#c94300] p-3 text-white shadow-[0_24px_65px_rgba(194,65,12,0.28)] ring-1 ring-white/40 sm:p-5">
      <div className="pointer-events-none absolute -right-16 -top-28 h-80 w-80 rounded-full border-[34px] border-white/10" />
      <motion.div aria-hidden="true" className="pointer-events-none absolute inset-y-0 -left-1/2 z-20 w-1/2 skew-x-[-22deg] bg-gradient-to-r from-transparent via-white/35 to-transparent" animate={{ x: ["0%", "360%"] }} transition={{ duration: 5, repeat: Infinity, ease: "linear", repeatDelay: 1 }} />
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(125deg,transparent_20%,rgba(255,255,255,0.18)_46%,transparent_60%)]" />
      <div className="pointer-events-none absolute -bottom-24 -right-12 h-[82%] w-[72%] -skew-x-[24deg] rounded-tl-[5rem] bg-gradient-to-br from-[#ff9a3d] via-[#ed6500] to-[#c94a0a] shadow-[-18px_-8px_45px_rgba(154,52,18,0.16)]" />
      <div className="pointer-events-none absolute bottom-[-62%] left-[-12%] h-[90%] w-[95%] rotate-[-13deg] rounded-[50%] border-t border-white/30 bg-gradient-to-r from-white/10 to-transparent" />
      <div className="relative z-10 flex h-full flex-col justify-between">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl border-2 border-white/90 bg-white p-1 shadow-[0_8px_24px_rgba(0,0,0,0.28)] sm:h-16 sm:w-16"><img src={CLUB_LOGO} alt="Escudo CD Bustarviejo" className="relative z-0 h-full w-full rounded-lg bg-white object-contain p-1" /><motion.div aria-hidden="true" className="pointer-events-none absolute inset-0 z-10 rounded-xl bg-gradient-to-tr from-transparent via-white/65 to-transparent" animate={{ opacity: [0.12, 0.75, 0.12] }} transition={{ duration: 2.5, repeat: Infinity }} /></div>
            <div className="drop-shadow-sm"><p className="text-[9px] font-extrabold uppercase tracking-[0.24em] text-white/90 sm:text-xs">Club Deportivo</p><h1 className="text-lg font-black uppercase leading-tight tracking-wide text-white sm:text-2xl">Bustarviejo</h1><p className="text-[9px] font-bold tracking-[0.2em] text-white/90 sm:text-xs">CARNET OFICIAL DE SOCIO</p></div>
          </div>
          <div className={`rounded-full border-2 px-2.5 py-1 text-[9px] font-black tracking-widest shadow-lg sm:px-3 sm:text-xs ${isActive ? "border-emerald-300 bg-emerald-500 text-white" : "border-red-300 bg-white text-red-700"}`}>{isActive ? "✓ SOCIO ACTIVO" : "✕ SOCIO NO ACTIVO"}</div>
        </div>
        <div className="grid grid-cols-[1fr_auto] items-end gap-2">
          <div className="min-w-0">
            <p className="text-[8px] font-black uppercase tracking-[0.2em] text-orange-100 sm:text-[10px]">Socio titular</p>
            <p className="truncate text-sm font-extrabold leading-tight drop-shadow sm:text-xl">{nombre}</p>
            <p className="mt-2 text-[8px] font-black uppercase tracking-[0.2em] text-orange-100 sm:text-[10px]">Número de socio</p>
            <p className="text-sm font-black tracking-wider sm:text-lg">{numeroSocio || "Pendiente de asignación"}</p>
            <p className="mt-1 text-[8px] text-white/80 sm:text-[10px]">Válido hasta: {fechaVencimiento ? format(new Date(fechaVencimiento), "dd/MM/yyyy") : "Sin fecha"}</p>
          </div>
          <div className="relative z-10 text-right"><p className="text-[8px] font-black uppercase tracking-widest text-orange-100 sm:text-[10px]">Temporada</p><p className="text-xs font-black sm:text-sm">{temporada || "2026 / 2027"}</p><p className="mt-2 text-[8px] font-semibold uppercase tracking-widest text-white/70">Socio oficial</p></div>
        </div>
        <div className="mt-2 flex items-end justify-between gap-2 border-t border-white/25 pt-2"><div><p className="text-[7px] font-black uppercase tracking-[0.18em] text-orange-100 sm:text-[9px]"><Clock className="mr-1 inline h-3 w-3" /> Hora actual · antifraude</p><p className="font-mono text-lg font-black leading-none tracking-[0.16em] sm:text-2xl">{format(currentTime, "HH:mm:ss")}</p></div><p className="text-right text-[7px] capitalize text-white/80 sm:text-[9px]">{format(currentTime, "dd/MM/yyyy")}</p></div>
      </div>
      {!isActive && <div className="pointer-events-none absolute bottom-7 right-3 z-30 -rotate-12 rounded-md border-2 border-red-300 bg-white/95 px-3 py-1.5 text-[10px] font-black tracking-[0.16em] text-red-700 shadow-xl sm:bottom-9 sm:right-5 sm:px-4 sm:py-2 sm:text-xs">NO ACTIVO</div>}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-white/80" />
    </div>
  );
}