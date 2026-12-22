import React from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, Trash2 } from "lucide-react";

export default function ModalidadesEditor({ value = [], onChange }) {
  const update = (i, patch) => onChange(value.map((m, idx) => (idx === i ? { ...m, ...patch } : m)));
  const remove = (i) => onChange(value.filter((_, idx) => idx !== i));
  const add = () => onChange([...value, { id: Date.now().toString(36), label: "", tipo: "equipo", capacidad: 8, activa: true }]);

  return (
    <div className="space-y-2">
      {value.map((m, i) => (
        <div key={m.id || i} className="grid grid-cols-1 sm:grid-cols-[1fr_170px_110px_auto_auto] items-center gap-2 rounded-lg border border-slate-200 p-2">
          <Input value={m.label} placeholder="Ej: 3 para 3 (7-10 años)" onChange={(e) => update(i, { label: e.target.value })} />
          <Select value={m.tipo} onValueChange={(v) => update(i, { tipo: v })}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="individual">Individual (1 jugador)</SelectItem>
              <SelectItem value="equipo">Equipo (3 jugadores)</SelectItem>
            </SelectContent>
          </Select>
          <Input type="number" min={1} value={m.capacidad ?? ""} onChange={(e) => update(i, { capacidad: Number(e.target.value) })} title="Plazas" />
          <label className="flex items-center gap-2 text-xs text-slate-600">
            <Switch checked={m.activa !== false} onCheckedChange={(v) => update(i, { activa: v })} /> Abierto
          </label>
          <Button type="button" variant="ghost" size="icon" onClick={() => remove(i)}><Trash2 className="w-4 h-4 text-red-500" /></Button>
        </div>
      ))}
      <Button type="button" variant="outline" size="sm" onClick={add} className="gap-1"><Plus className="w-4 h-4" /> Añadir torneo</Button>
    </div>
  );
}