import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Loader2, Save } from "lucide-react";
import { toast } from "sonner";
import ModalidadesEditor from "./ModalidadesEditor";
import ProgramaEditor from "./ProgramaEditor";

const Seccion = ({ titulo, ayuda, children }) => (
  <Card className="rounded-xl border border-slate-200 bg-white shadow-sm">
    <CardContent className="p-4 space-y-3">
      <div>
        <h3 className="font-bold text-slate-800">{titulo}</h3>
        {ayuda && <p className="text-xs text-slate-500 mt-0.5">{ayuda}</p>}
      </div>
      {children}
    </CardContent>
  </Card>
);

export default function SanIsidroConfigPanel({ config }) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState(config || { edicion: String(new Date().getFullYear() + 1), modalidades: [], programa: [] });
  const [saving, setSaving] = useState(false);
  useEffect(() => { if (config) setForm(config); }, [config]);
  const set = (field, value) => setForm((p) => ({ ...p, [field]: value }));

  const save = async () => {
    if (!form.edicion) return toast.error("Indica el año de la edición");
    if ((form.modalidades || []).some((m) => !m.label?.trim() || !(m.capacidad > 0))) return toast.error("Cada torneo necesita nombre y plazas");
    setSaving(true);
    const { id, created_date, updated_date, created_by_id, created_by, ...data } = form;
    if (config?.id) await base44.entities.SanIsidroConfig.update(config.id, data);
    else await base44.entities.SanIsidroConfig.create(data);
    setSaving(false);
    toast.success("Configuración guardada");
    queryClient.invalidateQueries({ queryKey: ["sanIsidroConfig"] });
  };

  return (
    <div className="space-y-4">
      <Seccion titulo="Edición y fechas" ayuda="Al cambiar el año, el listado empieza de cero (las inscripciones de años anteriores se guardan, pero no se mezclan).">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div><Label className="text-xs">Año de la edición</Label><Input value={form.edicion || ""} onChange={(e) => set("edicion", e.target.value)} /></div>
          <div><Label className="text-xs">Inscripciones desde</Label><Input type="date" value={form.inscripcion_inicio || ""} onChange={(e) => set("inscripcion_inicio", e.target.value)} /></div>
          <div><Label className="text-xs">Inscripciones hasta (incluido)</Label><Input type="date" value={form.inscripcion_fin || ""} onChange={(e) => set("inscripcion_fin", e.target.value)} /></div>
        </div>
      </Seccion>

      <Seccion titulo="Torneos y plazas" ayuda="Si cambias el nombre de un torneo que ya tiene inscritos, esos inscritos dejan de contar en él. Desactiva un torneo para cerrarlo sin borrarlo.">
        <ModalidadesEditor value={form.modalidades || []} onChange={(v) => set("modalidades", v)} />
      </Seccion>

      <Seccion titulo="Cartel del evento" ayuda="Lo que ve la gente arriba de la página de inscripción.">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div><Label className="text-xs">Fecha del evento (texto)</Label><Input value={form.fecha_evento_texto || ""} placeholder="15 de mayo" onChange={(e) => set("fecha_evento_texto", e.target.value)} /></div>
          <div><Label className="text-xs">Lugar</Label><Input value={form.lugar || ""} onChange={(e) => set("lugar", e.target.value)} /></div>
        </div>
        <div><Label className="text-xs">Frase final</Label><Input value={form.mensaje_final || ""} onChange={(e) => set("mensaje_final", e.target.value)} /></div>
        <Label className="text-xs block pt-1">Programa del día</Label>
        <ProgramaEditor value={form.programa || []} onChange={(v) => set("programa", v)} />
      </Seccion>

      <Button onClick={save} disabled={saving} className="bg-orange-600 hover:bg-orange-700 gap-2">
        {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} Guardar configuración
      </Button>
    </div>
  );
}