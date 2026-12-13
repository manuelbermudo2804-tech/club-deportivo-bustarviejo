import React from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight } from "lucide-react";
import { ventaCerrada } from "@/lib/loteriaCierre";
import CuentaAtrasBloques from "./CuentaAtrasBloques";

export default function LoteriaAppBanner() {
  const { data } = useQuery({
    queryKey: ["loteriaPublic"],
    queryFn: async () => (await base44.functions.invoke("loteriaPublic", {})).data,
    refetchInterval: 60000,
    refetchOnWindowFocus: true,
    staleTime: 0,
  });

  const campana = data?.campana;
  if (!campana || ventaCerrada(campana)) return null;
  const restantes = data?.tulotero?.restantes;

  return (
    <a
      href="/loteria"
      className="loteria-pulse-border loteria-shine relative block overflow-hidden rounded-xl border border-amber-300 shadow-md transition-all hover:brightness-110 active:scale-[0.99] bg-gradient-to-r from-red-950 via-red-800 to-red-950"
    >
      <div className="relative flex items-center gap-3 p-3 sm:gap-4 sm:p-4">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="loteria-urgente rounded-md bg-amber-300 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-red-950 shadow sm:text-[11px]">🔥 Última oportunidad</span>
            <span className="text-[10px] font-semibold text-amber-100 sm:text-xs">Solo online · agotada en comercios</span>
          </div>
          <p className="mt-1 text-sm font-black text-white sm:text-base">🍀 {campana.titulo || "Lotería de Navidad"} · <span className="text-amber-300">{campana.numero}</span></p>
          {typeof restantes === "number" && (
            <p className="mt-0.5 text-xs font-bold text-amber-200 sm:text-sm">
              Solo quedan <span className="text-base font-black text-amber-300 sm:text-lg">{restantes}</span> décimos
            </p>
          )}
        </div>
        {campana.fecha_cierre && (
          <div className="hidden shrink-0 sm:block">
            <CuentaAtrasBloques fechaCierre={campana.fecha_cierre} />
          </div>
        )}
        <span className="flex shrink-0 items-center gap-1 rounded-lg bg-amber-300 px-3 py-2 text-sm font-black text-red-950 shadow-lg shadow-amber-500/30">
          ¡Comprar ya! <ArrowUpRight className="h-4 w-4" />
        </span>
      </div>
      {campana.fecha_cierre && (
        <div className="relative -mt-1 px-3 pb-3 sm:hidden">
          <CuentaAtrasBloques fechaCierre={campana.fecha_cierre} />
        </div>
      )}
    </a>
  );
}