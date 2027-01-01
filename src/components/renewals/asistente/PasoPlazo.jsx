import React from "react";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import PasoCard from "./PasoCard";

export default function PasoPlazo({ cfg, update, ok }) {
  return (
    <PasoCard numero={3} titulo="Fecha límite y apertura" ok={ok}>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="space-y-1">
          <span className="font-medium">Fecha límite</span>
          <Input type="date" value={cfg.fecha_limite_renovaciones ? String(cfg.fecha_limite_renovaciones).slice(0, 10) : ""}
            disabled={cfg.renovaciones_por_equipos === true}
            onChange={(e) => update({ fecha_limite_renovaciones: e.target.value || null })} />
          <span className="block text-xs text-slate-500">{cfg.renovaciones_por_equipos === true ? "Cada equipo abierto tiene su fecha límite en el paso anterior." : "Pasada esta fecha, quien no haya renovado queda como «no renueva»."}</span>
        </label>
        <div className="space-y-2">
          <div className="flex items-center justify-between rounded-lg border p-3">
            <span className="font-medium">Renovaciones abiertas</span>
            <Switch checked={cfg.permitir_renovaciones === true} onCheckedChange={(v) => update({ permitir_renovaciones: v })} />
          </div>
          <div className="flex items-center justify-between rounded-lg border p-3">
            <span>Recordatorios automáticos (30, 15, 7, 3 y 1 día)</span>
            <Switch checked={cfg.enviar_recordatorios_renovacion === true} onCheckedChange={(v) => update({ enviar_recordatorios_renovacion: v })} />
          </div>
        </div>
      </div>
    </PasoCard>
  );
}