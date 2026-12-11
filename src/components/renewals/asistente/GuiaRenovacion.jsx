import React, { useState } from "react";
import { BookOpen, ChevronDown, AlertTriangle } from "lucide-react";
import { GUIA_FASES } from "./guiaRenovacionPasos";

// Guía fija para recordar qué hacer y qué poner en cada paso de la renovación.
export default function GuiaRenovacion() {
  const [abierta, setAbierta] = useState(() => localStorage.getItem("guiaRenovacionCerrada") !== "1");

  const toggle = () => {
    localStorage.setItem("guiaRenovacionCerrada", abierta ? "1" : "0");
    setAbierta(!abierta);
  };

  return (
    <div className="rounded-2xl border-2 border-blue-200 bg-blue-50">
      <button onClick={toggle} className="flex w-full items-center gap-3 p-4 text-left">
        <BookOpen className="h-5 w-5 shrink-0 text-blue-700" />
        <div className="flex-1">
          <p className="font-bold text-blue-900">Guía: qué hacer y qué poner en cada paso</p>
          <p className="text-xs text-blue-700">{abierta ? "Pulsa para ocultar" : "Pulsa para ver la guía completa"}</p>
        </div>
        <ChevronDown className={`h-5 w-5 text-blue-700 transition-transform ${abierta ? "rotate-180" : ""}`} />
      </button>
      {abierta && (
        <div className="grid gap-3 px-4 pb-4 md:grid-cols-2">
          {GUIA_FASES.map((fase) => (
            <div key={fase.titulo} className="rounded-xl border border-blue-100 bg-white p-4">
              <p className="mb-2 font-semibold text-slate-900">{fase.titulo}</p>
              {fase.aviso && (
                <p className="mb-2 flex gap-2 rounded-lg bg-amber-50 p-2 text-xs text-amber-800">
                  <AlertTriangle className="h-4 w-4 shrink-0" />{fase.aviso}
                </p>
              )}
              <ol className="list-decimal space-y-1.5 pl-5 text-sm text-slate-700">
                {fase.pasos.map((p) => <li key={p}>{p}</li>)}
              </ol>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}