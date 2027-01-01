import React from "react";
import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Checkbox } from "@/components/ui/checkbox";

export default function EquiposPicker({ abiertos, onChange, plazos = [], onPlazosChange = () => {} }) {
  const { data: equipos = [] } = useQuery({
    queryKey: ["equiposRenovacion"],
    queryFn: async () => {
      const cfgs = await base44.entities.CategoryConfig.list();
      const nombres = cfgs.filter((c) => c.activa !== false && !c.es_actividad_complementaria).map((c) => c.nombre).filter(Boolean);
      return [...new Set(nombres)].sort((a, b) => a.localeCompare(b, "es"));
    },
    staleTime: 600000,
  });

  const toggle = (nombre, on) => onChange(on ? [...new Set([...abiertos, nombre])] : abiertos.filter((n) => n !== nombre));

  return (
    <div>
      <p className="mb-2 font-semibold text-slate-900">Equipos</p>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {equipos.map((nombre) => {
          const on = abiertos.includes(nombre);
          const fecha = plazos.find((p) => p.equipo === nombre)?.fecha_limite || "";
          const setFecha = (value) => {
            const next = plazos.filter((p) => p.equipo !== nombre);
            onPlazosChange(value ? [...next, { equipo: nombre, fecha_limite: value }] : next);
          };
          return (
            <div key={nombre} className={`rounded-lg border p-3 ${on ? "border-emerald-300 bg-emerald-50" : "border-slate-200"}`}>
              <label className="flex cursor-pointer items-center gap-2">
                <Checkbox checked={on} onCheckedChange={(v) => toggle(nombre, v === true)} />
                <span className="flex-1 font-medium">{nombre}</span>
                <span className={`text-xs font-semibold ${on ? "text-emerald-700" : "text-slate-400"}`}>{on ? "Abierta" : "Cerrada"}</span>
              </label>
              {on && <label className="mt-2 block text-xs text-slate-600">Fecha límite de este equipo
                <input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} className="mt-1 h-9 w-full rounded-md border border-slate-300 bg-white px-2 text-sm text-slate-900" />
              </label>}
            </div>
          );
        })}
      </div>
    </div>
  );
}