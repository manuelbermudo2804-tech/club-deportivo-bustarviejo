import React from "react";
import { Link } from "react-router-dom";
import PasoCard from "./PasoCard";

export default function PasoTemporada({ temporada, ok }) {
  return (
    <PasoCard numero={1} titulo="Cambio de temporada" ok={ok}>
      {ok ? (
        <p>La temporada activa es <strong>{temporada}</strong>. Las renovaciones serán para esta temporada.</p>
      ) : (
        <div className="space-y-3 rounded-lg border border-amber-300 bg-amber-50 p-3 text-amber-900">
          <p>La temporada activa es <strong>{temporada}</strong>, la que estáis jugando ahora. Si abres las renovaciones así, se renovaría para esta misma temporada.</p>
          <p>Primero haz el <strong>cambio de temporada</strong> (reset y activar la siguiente). Después vuelve aquí.</p>
          <Link to="/SeasonManagement" className="inline-block rounded-md bg-amber-600 px-3 py-1.5 font-semibold text-white hover:bg-amber-700">Ir al cambio de temporada</Link>
        </div>
      )}
    </PasoCard>
  );
}