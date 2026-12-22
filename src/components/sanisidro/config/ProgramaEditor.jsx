import React from "react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Plus, Trash2 } from "lucide-react";

export default function ProgramaEditor({ value = [], onChange }) {
  const update = (i, patch) => onChange(value.map((b, idx) => (idx === i ? { ...b, ...patch } : b)));
  const remove = (i) => onChange(value.filter((_, idx) => idx !== i));

  return (
    <div className="space-y-2">
      {value.map((b, i) => (
        <div key={i} className="space-y-2 rounded-lg border border-slate-200 p-3">
          <div className="flex gap-2">
            <Input value={b.titulo} placeholder="Ej: Plaza del Ayuntamiento · desde las 17:00h" onChange={(e) => update(i, { titulo: e.target.value })} />
            <Button type="button" variant="ghost" size="icon" onClick={() => remove(i)}><Trash2 className="w-4 h-4 text-red-500" /></Button>
          </div>
          <Textarea rows={3} value={b.detalle} placeholder="Una actividad por línea" onChange={(e) => update(i, { detalle: e.target.value })} />
        </div>
      ))}
      <Button type="button" variant="outline" size="sm" onClick={() => onChange([...value, { titulo: "", detalle: "" }])} className="gap-1">
        <Plus className="w-4 h-4" /> Añadir bloque
      </Button>
    </div>
  );
}