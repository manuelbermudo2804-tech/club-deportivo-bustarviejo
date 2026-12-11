import React from "react";
import { useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import PasoTemporada from "./PasoTemporada";
import PasoQuien from "./PasoQuien";
import PasoPlazo from "./PasoPlazo";
import PasoAvisar from "./PasoAvisar";
import GuiaRenovacion from "./GuiaRenovacion";
import { temporadaEsSiguiente, fechaLimiteValida } from "./asistenteUtils";

// Todo el proceso de renovación en una sola pantalla, en orden.
export default function RenovacionAsistente({ cfg, players }) {
  const queryClient = useQueryClient();
  if (!cfg) return <p className="rounded-xl border bg-white p-4 text-sm">No hay una temporada activa.</p>;

  const update = async (data) => {
    await base44.entities.SeasonConfig.update(cfg.id, data);
    await queryClient.invalidateQueries({ queryKey: ["seasonConfig"] });
  };

  const temporadaOk = temporadaEsSiguiente(cfg.temporada);
  const quienOk = cfg.renovaciones_por_equipos !== true ||
    (cfg.renovaciones_equipos_abiertos || []).length > 0 || (cfg.renovaciones_jugadores_abiertos || []).length > 0;
  const plazoOk = cfg.permitir_renovaciones === true && fechaLimiteValida(cfg.fecha_limite_renovaciones);

  return (
    <div className="space-y-4">
      <GuiaRenovacion />
      <PasoTemporada temporada={cfg.temporada} ok={temporadaOk} />
      <PasoQuien cfg={cfg} update={update} players={players} ok={temporadaOk && quienOk} />
      <PasoPlazo cfg={cfg} update={update} ok={plazoOk} />
      <PasoAvisar cfg={cfg} players={players} listo={temporadaOk && quienOk && plazoOk} />
    </div>
  );
}