import React from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";

// Abre la renovación equipo a equipo en vez de para todo el club a la vez.
export default function RenovacionesPorEquipos({ activeSeason, update }) {
  const porEquipos = activeSeason.renovaciones_por_equipos === true;
  const abiertos = activeSeason.renovaciones_equipos_abiertos || [];

  const { data: equipos = [] } = useQuery({
    queryKey: ['equiposRenovacion'],
    queryFn: async () => {
      const cfgs = await base44.entities.CategoryConfig.list();
      const nombres = cfgs.filter((c) => c.activa !== false && !c.es_actividad_complementaria).map((c) => c.nombre).filter(Boolean);
      return [...new Set(nombres)].sort((a, b) => a.localeCompare(b, 'es'));
    },
    enabled: porEquipos,
    staleTime: 600000,
  });

  const toggle = (nombre, on) => update({
    renovaciones_equipos_abiertos: on ? [...new Set([...abiertos, nombre])] : abiertos.filter((n) => n !== nombre),
  });

  return (
    <div className="space-y-3 rounded-lg border bg-white p-3">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-slate-900">Renovar por equipos</p>
          <p className="text-xs text-slate-500">Abre la renovación equipo a equipo en vez de para todo el club a la vez.</p>
        </div>
        <Switch checked={porEquipos} onCheckedChange={(v) => update({ renovaciones_por_equipos: v })} />
      </div>
      {porEquipos && (
        <>
          <div className="grid gap-2 sm:grid-cols-2">
            {equipos.map((nombre) => (
              <label key={nombre} className={`flex cursor-pointer items-center gap-2 rounded-lg border p-2 text-sm ${abiertos.includes(nombre) ? "border-emerald-300 bg-emerald-50" : "border-slate-200"}`}>
                <Checkbox checked={abiertos.includes(nombre)} onCheckedChange={(v) => toggle(nombre, v === true)} />
                <span className="flex-1">{nombre}</span>
                <span className={`text-xs font-semibold ${abiertos.includes(nombre) ? "text-emerald-700" : "text-slate-400"}`}>{abiertos.includes(nombre) ? "Abierta" : "Cerrada"}</span>
              </label>
            ))}
          </div>
          <div className="flex flex-col gap-2 rounded-lg border border-blue-200 bg-blue-50 p-2 text-xs text-blue-900 sm:flex-row sm:items-center sm:justify-between">
            <p>Después de abrir un equipo, pulsa <strong>Preparar renovaciones</strong>: solo se avisará a las familias de los equipos abiertos que aún no tenían aviso. Quien ya renovó no se toca.</p>
            <Link to="/RenewalDashboard?tab=actions" className="shrink-0 rounded-md bg-blue-600 px-3 py-1.5 text-center font-semibold text-white hover:bg-blue-700">Ir a Preparar renovaciones</Link>
          </div>
        </>
      )}
    </div>
  );
}