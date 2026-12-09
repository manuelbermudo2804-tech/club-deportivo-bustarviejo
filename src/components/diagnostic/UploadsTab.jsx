import React, { useMemo, useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { RefreshCw, Search, Trash2, Activity, CheckCircle2, AlertCircle, Users, FileText, Camera, Loader2, Image as ImageIcon, Video, ExternalLink, CalendarDays, UserRound, ShieldCheck } from "lucide-react";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import UploadEventRow from "./UploadEventRow";
import DiagMetric from "./DiagMetric";

const STATUS = {
  pendiente: { label: "Pendiente de revisar", cls: "bg-amber-100 text-amber-800" },
  guardado: { label: "Guardado para publicar", cls: "bg-blue-100 text-blue-800" },
  publicado: { label: "Publicado", cls: "bg-emerald-100 text-emerald-800" },
  descartado: { label: "Descartado", cls: "bg-slate-100 text-slate-600" },
};

function formatDate(value) {
  if (!value) return "Fecha no disponible";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Fecha no disponible" : format(date, "dd/MM/yyyy · HH:mm", { locale: es });
}

function ContentSubmissionCard({ item }) {
  const isVideo = item.tipo === "video";
  const status = STATUS[item.estado] || { label: item.estado || "Sin estado", cls: "bg-slate-100 text-slate-700" };
  return (
    <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="relative flex aspect-video items-center justify-center bg-slate-950">
        {isVideo ? (
          <video src={item.archivo_url} controls preload="metadata" className="h-full w-full object-contain" />
        ) : (
          <a href={item.archivo_url} target="_blank" rel="noopener noreferrer" className="flex h-full w-full items-center justify-center">
            <img src={item.archivo_url} alt={item.descripcion || "Foto enviada al club"} loading="lazy" className="h-full w-full object-contain" />
          </a>
        )}
        <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-black/70 px-2.5 py-1 text-xs font-semibold text-white">
          {isVideo ? <Video className="h-3.5 w-3.5" /> : <ImageIcon className="h-3.5 w-3.5" />}
          {isVideo ? "Vídeo" : "Fotografía"}
        </span>
      </div>
      <div className="space-y-3 p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="font-bold text-slate-900">{item.equipo || "Equipo no indicado"}</h3>
            <p className="mt-1 text-sm leading-relaxed text-slate-600">{item.descripcion || "Sin descripción aportada"}</p>
          </div>
          <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${status.cls}`}>{status.label}</span>
        </div>
        <div className="grid gap-2 rounded-xl bg-slate-50 p-3 text-sm sm:grid-cols-2">
          <div className="flex min-w-0 items-start gap-2 text-slate-700">
            <UserRound className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
            <span className="min-w-0 break-all"><strong>Enviado por:</strong> {item.autor_nombre || "Nombre no facilitado"}{item.autor_email ? <span className="block text-xs text-slate-500">{item.autor_email}</span> : null}</span>
          </div>
          <div className="flex items-start gap-2 text-slate-700">
            <CalendarDays className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
            <span><strong>Fecha:</strong> {formatDate(item.created_date)}</span>
          </div>
          <div className="flex items-start gap-2 text-slate-700">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
            <span><strong>Temporada:</strong> {item.temporada || "No indicada"}</span>
          </div>
          <div className="flex items-start gap-2 text-slate-700">
            <FileText className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
            <span><strong>Tipo:</strong> {isVideo ? "Archivo de vídeo" : "Archivo de imagen"}</span>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild size="sm" variant="outline" className="rounded-lg">
            <a href={item.archivo_url} target="_blank" rel="noopener noreferrer"><ExternalLink className="mr-1.5 h-4 w-4" /> Abrir archivo</a>
          </Button>
        </div>
      </div>
    </article>
  );
}

export default function UploadsTab() {
  const [search, setSearch] = useState("");
  const [filterType, setFilterType] = useState("all");
  const [filterStatus, setFilterStatus] = useState("all");
  const [limit, setLimit] = useState(50);

  const { data: submissions = [], isLoading: loadingSubmissions, refetch: refetchSubmissions } = useQuery({
    queryKey: ["diagnostic-content-submissions"],
    queryFn: async () => (await base44.entities.ContenidoClub.list("-created_date", 300)) || [],
    refetchInterval: 30000,
  });

  const { data: events = [], isLoading: loadingEvents, refetch: refetchEvents } = useQuery({
    queryKey: ["upload-diagnostics"],
    queryFn: async () => {
      const types = ["button_click", "input_change", "upload_start", "upload_success", "upload_error", "validation_reject", "diagnostic_report"];
      const results = await Promise.all(types.map(t => base44.entities.UploadDiagnostic.filter({ event_type: t }, "-created_date", 50)));
      return results.flat().sort((a, b) => new Date(b.created_date) - new Date(a.created_date)).slice(0, 200);
    },
    refetchInterval: 15000,
  });

  const filteredSubmissions = useMemo(() => {
    let result = submissions;
    if (filterStatus !== "all") result = result.filter(item => item.estado === filterStatus);
    if (filterType !== "all") result = result.filter(item => item.tipo === filterType);
    if (search.trim()) {
      const q = search.toLowerCase();
      result = result.filter(item => [item.autor_nombre, item.autor_email, item.equipo, item.descripcion, item.temporada, item.tipo, item.estado].some(value => String(value || "").toLowerCase().includes(q)));
    }
    return result.slice(0, limit);
  }, [submissions, filterStatus, filterType, search, limit]);

  const stats = useMemo(() => ({
    total: submissions.length,
    pending: submissions.filter(item => item.estado === "pendiente").length,
    saved: submissions.filter(item => item.estado === "guardado").length,
    published: submissions.filter(item => item.estado === "publicado").length,
    rejected: submissions.filter(item => item.estado === "descartado").length,
  }), [submissions]);

  const eventStats = useMemo(() => ({
    total: events.length,
    errors: events.filter(e => e.event_type === "upload_error" || e.event_type === "validation_reject").length,
    successes: events.filter(e => e.event_type === "upload_success").length,
    uniqueUsers: new Set(events.map(e => e.user_email).filter(Boolean)).size,
    reports: events.filter(e => e.event_type === "diagnostic_report").length,
  }), [events]);

  const handleClearAll = async () => {
    if (!confirm(`¿Borrar los ${events.length} registros técnicos? No se borrarán las fotos ni los vídeos recibidos.`)) return;
    for (const event of events) {
      try { await base44.entities.UploadDiagnostic.delete(event.id); } catch {}
    }
    refetchEvents();
  };

  const refreshAll = () => { refetchSubmissions(); refetchEvents(); };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-[220px] flex-1">
          <p className="text-sm font-semibold text-slate-800">Archivos enviados al club y seguimiento técnico de las subidas.</p>
          <p className="mt-1 text-xs text-slate-500">Los archivos se actualizan cada 30 segundos; los eventos técnicos, cada 15 segundos.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={refreshAll}><RefreshCw className="mr-1 h-4 w-4" /> Actualizar</Button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <DiagMetric icon={Camera} label="Archivos recibidos" value={stats.total} tone="slate" />
        <DiagMetric icon={Activity} label="Pendientes de revisar" value={stats.pending} tone="amber" />
        <DiagMetric icon={CheckCircle2} label="Publicados" value={stats.published} tone="green" />
        <DiagMetric icon={Users} label="Guardados para publicar" value={stats.saved} tone="blue" />
      </div>

      <Tabs defaultValue="archivos" className="w-full space-y-4">
        <TabsList className="grid h-auto w-full grid-cols-2 rounded-xl bg-slate-100 p-1">
          <TabsTrigger value="archivos" className="rounded-lg py-2.5 text-sm font-semibold">Archivos recibidos ({stats.total})</TabsTrigger>
          <TabsTrigger value="tecnico" className="rounded-lg py-2.5 text-sm font-semibold">Diagnóstico técnico ({eventStats.total})</TabsTrigger>
        </TabsList>

        <TabsContent value="archivos" className="space-y-4">
          <div className="flex flex-col gap-2 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:flex-row">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input placeholder="Buscar persona, email, equipo o descripción..." value={search} onChange={e => { setSearch(e.target.value); setLimit(50); }} className="border-0 bg-slate-50 pl-9" />
            </div>
            <Select value={filterStatus} onValueChange={v => { setFilterStatus(v); setLimit(50); }}>
              <SelectTrigger className="w-full bg-slate-50 sm:w-52"><SelectValue placeholder="Estado" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos los estados</SelectItem>
                <SelectItem value="pendiente">Pendientes</SelectItem>
                <SelectItem value="guardado">Guardados</SelectItem>
                <SelectItem value="publicado">Publicados</SelectItem>
                <SelectItem value="descartado">Descartados</SelectItem>
              </SelectContent>
            </Select>
            <Select value={filterType} onValueChange={v => { setFilterType(v); setLimit(50); }}>
              <SelectTrigger className="w-full bg-slate-50 sm:w-40"><SelectValue placeholder="Tipo" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Fotos y vídeos</SelectItem>
                <SelectItem value="foto">Solo fotos</SelectItem>
                <SelectItem value="video">Solo vídeos</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {loadingSubmissions ? (
            <div className="flex items-center justify-center gap-2 py-16 text-slate-400"><Loader2 className="h-5 w-5 animate-spin" /> Cargando archivos recibidos...</div>
          ) : filteredSubmissions.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
              <Camera className="mx-auto mb-3 h-9 w-9 text-slate-300" />
              <p className="font-semibold text-slate-700">No hay archivos que coincidan</p>
              <p className="mt-1 text-sm text-slate-500">Prueba a cambiar los filtros o espera a que llegue un nuevo envío.</p>
            </div>
          ) : (
            <>
              <div className="grid gap-4 xl:grid-cols-2">
                {filteredSubmissions.map(item => <ContentSubmissionCard key={item.id} item={item} />)}
              </div>
              {filteredSubmissions.length >= limit && <Button variant="outline" className="w-full rounded-xl" onClick={() => setLimit(value => value + 50)}>Cargar más archivos</Button>}
            </>
          )}
        </TabsContent>

        <TabsContent value="tecnico" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-slate-600">Registro de intentos, éxitos, errores y datos del dispositivo. Estos registros no son los archivos enviados.</p>
            {events.length > 0 && <Button variant="outline" size="sm" className="text-red-600 hover:bg-red-50" onClick={handleClearAll}><Trash2 className="mr-1 h-4 w-4" /> Limpiar registros técnicos</Button>}
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <DiagMetric icon={Activity} label="Eventos técnicos" value={eventStats.total} tone="slate" />
            <DiagMetric icon={CheckCircle2} label="Subidas correctas" value={eventStats.successes} tone="green" />
            <DiagMetric icon={AlertCircle} label="Errores / rechazos" value={eventStats.errors} tone="red" />
            <DiagMetric icon={Users} label="Usuarios detectados" value={eventStats.uniqueUsers} tone="blue" />
          </div>
          {loadingEvents ? (
            <div className="flex items-center justify-center gap-2 py-12 text-slate-400"><Loader2 className="h-5 w-5 animate-spin" /> Cargando diagnóstico...</div>
          ) : events.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center text-sm text-slate-500">No hay eventos técnicos registrados.</div>
          ) : (
            <div className="space-y-2.5">
              {events.map(event => <UploadEventRow key={event.id} event={event} />)}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
