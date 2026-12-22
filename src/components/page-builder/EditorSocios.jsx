import React from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

// Ventajas para socios en el evento: plazas reservadas e inscripción anticipada.
// El precio de socio se configura en cada opción de la pestaña Pago.
const toLocalInput = (iso) => {
  if (!iso) return "";
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};

export default function EditorSocios({ socios = {}, onChange }) {
  const set = (k, v) => onChange({ ...socios, [k]: v });
  return (
    <div className="pt-3 border-t border-slate-200 space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <Label className="font-bold">💳 Ventajas para socios</Label>
          <p className="text-xs text-slate-500 mt-1">Los socios se verifican con correo, DNI y un código que les llega por email.</p>
        </div>
        <Switch checked={!!socios.activo} onCheckedChange={(v) => set("activo", v)} />
      </div>
      {socios.activo && (
        <>
          <div>
            <Label>Plazas reservadas para socios</Label>
            <Input
              type="number"
              min="0"
              value={socios.plazas_reservadas ?? ""}
              onChange={(e) => set("plazas_reservadas", e.target.value === "" ? null : parseInt(e.target.value) || 0)}
              placeholder="Ej: 8 (de las plazas máximas)"
            />
            <p className="text-xs text-slate-500 mt-1">Solo los socios pueden ocupar estas plazas. Necesita un número de plazas máximas.</p>
          </div>
          <div>
            <Label>Abrir la inscripción a todos el…</Label>
            <Input
              type="datetime-local"
              value={toLocalInput(socios.apertura_general)}
              onChange={(e) => set("apertura_general", e.target.value ? new Date(e.target.value).toISOString() : null)}
            />
            <p className="text-xs text-slate-500 mt-1">Hasta esa fecha solo se pueden apuntar los socios. Vacío = abierta a todos desde ya.</p>
          </div>
          <div>
            <Label>Texto para animar a los socios (opcional)</Label>
            <Input
              value={socios.texto || ""}
              onChange={(e) => set("texto", e.target.value)}
              placeholder="Los socios tienen precio especial y prioridad en las plazas."
            />
          </div>
          <p className="text-xs text-blue-800 bg-blue-50 border border-blue-200 rounded-lg p-2">
            💡 El precio de socio se pone en cada opción, en la pestaña Pago.
          </p>
        </>
      )}
    </div>
  );
}