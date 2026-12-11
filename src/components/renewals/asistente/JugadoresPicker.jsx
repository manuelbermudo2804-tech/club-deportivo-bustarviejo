import React, { useState } from "react";
import { Input } from "@/components/ui/input";
import { X } from "lucide-react";

// Abre la renovación a jugadores sueltos (ideal para probar con uno solo).
export default function JugadoresPicker({ ids, onChange, players }) {
  const [q, setQ] = useState("");
  const elegidos = players.filter((p) => ids.includes(p.id));
  const term = q.trim().toLowerCase();
  const resultados = term.length < 2 ? [] : players
    .filter((p) => !ids.includes(p.id) && String(p.nombre || "").toLowerCase().includes(term))
    .slice(0, 8);

  return (
    <div>
      <p className="font-semibold text-slate-900">Jugadores sueltos</p>
      <p className="mb-2 text-xs text-slate-500">Para probar, elige un jugador de tu propia familia: verás el proceso igual que lo verán las demás familias.</p>
      {elegidos.length > 0 && (
        <div className="mb-2 flex flex-wrap gap-2">
          {elegidos.map((p) => (
            <span key={p.id} className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800">
              {p.nombre}
              <button type="button" aria-label={`Quitar ${p.nombre}`} onClick={() => onChange(ids.filter((i) => i !== p.id))}><X className="h-3.5 w-3.5" /></button>
            </span>
          ))}
        </div>
      )}
      <Input placeholder="Buscar jugador por nombre…" value={q} onChange={(e) => setQ(e.target.value)} />
      {resultados.length > 0 && (
        <div className="mt-1 divide-y rounded-lg border">
          {resultados.map((p) => (
            <button key={p.id} type="button" className="flex w-full justify-between px-3 py-2 text-left hover:bg-slate-50" onClick={() => { onChange([...ids, p.id]); setQ(""); }}>
              <span>{p.nombre}</span>
              <span className="text-xs text-slate-500">{p.categoria_principal || p.deporte}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}