import React from "react";
import PasoCard from "./PasoCard";
import EquiposPicker from "./EquiposPicker";
import JugadoresPicker from "./JugadoresPicker";

export default function PasoQuien({ cfg, update, players, ok }) {
  const selectivo = cfg.renovaciones_por_equipos === true;
  const opcion = (activo, label, desc, value) => (
    <button type="button" onClick={() => update({ renovaciones_por_equipos: value })}
      className={`flex-1 rounded-xl border-2 p-3 text-left ${activo ? "border-orange-500 bg-orange-50" : "border-slate-200 hover:border-slate-300"}`}>
      <p className="font-semibold text-slate-900">{label}</p>
      <p className="text-xs text-slate-500">{desc}</p>
    </button>
  );

  return (
    <PasoCard numero={2} titulo="¿A quién abres la renovación?" ok={ok}>
      <div className="flex flex-col gap-2 sm:flex-row">
        {opcion(selectivo, "Solo a quien yo elija", "Equipos concretos o jugadores sueltos. Recomendado para empezar.", true)}
        {opcion(!selectivo, "A todo el club", "Todas las familias pueden renovar a la vez.", false)}
      </div>
      {selectivo && (
        <div className="space-y-4 rounded-xl bg-slate-50 p-3">
          <JugadoresPicker ids={cfg.renovaciones_jugadores_abiertos || []} onChange={(v) => update({ renovaciones_jugadores_abiertos: v })} players={players} />
          <EquiposPicker abiertos={cfg.renovaciones_equipos_abiertos || []} onChange={(v) => update({ renovaciones_equipos_abiertos: v })} plazos={cfg.renovaciones_plazos_por_equipo || []} onPlazosChange={(v) => update({ renovaciones_plazos_por_equipo: v })} />
        </div>
      )}
    </PasoCard>
  );
}