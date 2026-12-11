import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Settings, RefreshCw, Smartphone, CreditCard, Clover, Users, Mail, Image,
  Shield, Trash2, Info, ChevronDown, ChevronUp
} from "lucide-react";
import SolidarityFundConfig from "./SolidarityFundConfig";
import TemaFestivoPanel from "@/components/festivo/TemaFestivoPanel";
import RenovacionesPorEquipos from "./RenovacionesPorEquipos";

export default function FeatureControlSection({
  activeSeason,
  expanded,
  onToggleExpanded,
  toggleFeature,
  updateSeasonMutation,
}) {
  if (!activeSeason) return null;

  const update = (data) => updateSeasonMutation.mutate({ id: activeSeason.id, data });

  return (
    <Card className="overflow-hidden border-slate-200 shadow-sm rounded-2xl">
      <CardHeader
        className="cursor-pointer bg-gradient-to-r from-slate-950 via-slate-900 to-slate-800 text-white hover:from-slate-900 transition-colors px-4 sm:px-6 py-5"
        onClick={onToggleExpanded}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-orange-500/15 border border-orange-400/30">
              <Settings className="w-5 h-5 text-orange-400" />
            </div>
            <div className="min-w-0">
              <CardTitle className="text-base sm:text-lg text-white">Control de Características</CardTitle>
              <p className="text-xs sm:text-sm text-slate-300 mt-1">Pagos, tienda, patrocinios, socios y servicios del club</p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2 rounded-lg border border-white/15 bg-white/10 px-3 py-2 text-xs font-semibold text-white">
            {expanded ? "Ocultar" : "Ver opciones"}
            {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </div>
        </div>
      </CardHeader>
      {expanded && (
        <CardContent className="space-y-4 sm:space-y-5 bg-slate-50/60 p-3 sm:p-6">
          <TemaFestivoPanel />

          {/* Renovaciones: controles de temporada, fecha límite y avisos */}
          <div className="space-y-4 rounded-xl border border-blue-200 bg-blue-50/70 p-4">
            <div className="flex items-start gap-3">
              <RefreshCw className="mt-1 h-5 w-5 text-blue-600" />
              <div className="flex-1">
                <h3 className="font-semibold text-slate-900">Renovaciones · Temporada {activeSeason.temporada}</h3>
                <p className="mt-1 text-sm text-slate-600">Configura la fecha límite y los avisos. Mantén las renovaciones cerradas hasta que el club decida abrir el proceso.</p>
              </div>
            </div>
            <FeatureRow icon={<RefreshCw className="w-5 h-5 text-blue-600" />} title="Permitir Renovaciones" subtitle="Abre o cierra la renovación para la temporada activa" checked={activeSeason.permitir_renovaciones || false} onChange={(v) => toggleFeature('permitir_renovaciones', v)} />
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="renewal-deadline">Fecha límite de renovación</Label>
                <Input id="renewal-deadline" type="date" value={activeSeason.fecha_limite_renovaciones ? String(activeSeason.fecha_limite_renovaciones).slice(0, 10) : ""} onChange={(e) => update({ fecha_limite_renovaciones: e.target.value || null })} />
                <p className="text-xs text-slate-500">El cierre automático se aplicará después de esta fecha.</p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="renewal-reminders">Recordatorios automáticos</Label>
                <div className="flex items-center justify-between rounded-lg border bg-white p-3">
                  <span className="text-sm text-slate-700">Enviar avisos a 30, 15, 7, 3 y 1 día</span>
                  <Switch id="renewal-reminders" checked={activeSeason.enviar_recordatorios_renovacion === true} onCheckedChange={(v) => update({ enviar_recordatorios_renovacion: v })} />
                </div>
                <p className="text-xs text-slate-500">Solo se enviarán si las renovaciones están abiertas y hay fecha límite.</p>
              </div>
            </div>
            <RenovacionesPorEquipos activeSeason={activeSeason} update={update} />
            {activeSeason.permitir_renovaciones && !activeSeason.fecha_limite_renovaciones && (
              <p className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">⚠️ Renovaciones abiertas sin fecha límite: configura una fecha antes de confiar en el cierre automático.</p>
            )}
          </div>

          {/* Bizum */}
          <FeatureRow icon={<Smartphone className="w-5 h-5 text-purple-600" />} title="Bizum Activo" subtitle="Permitir pagos con Bizum" checked={activeSeason.bizum_activo || false} onChange={(v) => toggleFeature('bizum_activo', v)} />
          {activeSeason.bizum_activo && (
            <div className="ml-8 flex items-center gap-2">
              <Label className="text-sm">Teléfono Bizum:</Label>
              <Input value={activeSeason.bizum_telefono || ""} onChange={(e) => update({ bizum_telefono: e.target.value })} placeholder="Ej: 612345678" className="w-40" />
            </div>
          )}

          {/* URLs Tienda */}
          <div className="space-y-3 p-4 bg-slate-50 rounded-lg border-l-4 border-orange-600">
            <div>
              <Label className="text-sm font-medium">🛍️ URL Tienda Equipación</Label>
              <Input value={activeSeason.tienda_ropa_url || ""} onChange={(e) => update({ tienda_ropa_url: e.target.value })} placeholder="https://..." className="mt-1" />
            </div>
            <div>
              <Label className="text-sm font-medium">🎁 URL Merchandising</Label>
              <Input value={activeSeason.tienda_merch_url || ""} onChange={(e) => update({ tienda_merch_url: e.target.value })} placeholder="https://..." className="mt-1" />
            </div>
          </div>

          {/* Datos bancarios del club */}
          <div className="space-y-3 p-4 bg-blue-50 rounded-lg border-l-4 border-blue-600">
            <div className="flex items-center gap-2">
              <CreditCard className="w-5 h-5 text-blue-600" />
              <p className="font-semibold text-blue-900">🏦 Datos Bancarios del Club</p>
            </div>
            <p className="text-xs text-slate-600">Se usan en las instrucciones de pago de cuotas y en los emails de recordatorio. Si dejas un campo vacío, se usa el valor por defecto.</p>
            <div>
              <Label className="text-sm font-medium">IBAN</Label>
              <Input
                key={`iban-${activeSeason.id}`}
                defaultValue={activeSeason.club_iban || ""}
                onBlur={(e) => {
                  const val = e.target.value.replace(/\s+/g, '');
                  if (val !== (activeSeason.club_iban || "")) update({ club_iban: val });
                }}
                placeholder="ES8200494447382010004048"
                className="mt-1 font-mono"
              />
              <p className="text-xs text-slate-500 mt-1">Sin espacios. Se guarda al salir del campo.</p>
            </div>
            <div>
              <Label className="text-sm font-medium">Banco</Label>
              <Input
                key={`bank-${activeSeason.id}`}
                defaultValue={activeSeason.club_bank || ""}
                onBlur={(e) => {
                  if (e.target.value !== (activeSeason.club_bank || "")) update({ club_bank: e.target.value });
                }}
                placeholder="Banco Santander"
                className="mt-1"
              />
              <p className="text-xs text-slate-500 mt-1">Se guarda al salir del campo.</p>
            </div>
          </div>

          {/* Lotería — se gestiona en su propia página */}
          <div className="flex items-center gap-3 p-4 bg-green-50 rounded-lg border-2 border-green-200">
            <Clover className="w-5 h-5 text-green-600" />
            <div>
              <p className="font-medium">Lotería de Navidad</p>
              <p className="text-xs text-slate-600">Se configura en <strong>Tienda y Servicios → 🍀 Lotería Navidad</strong> (número, comercios y página pública).</p>
            </div>
          </div>

          {/* Plan Mensual */}
          <FeatureRow icon={<CreditCard className="w-5 h-5 text-emerald-600" />} title="Plan Mensual (Domiciliación Tarjeta)" subtitle="Permite pago inicial + mensualidades automáticas por tarjeta" checked={activeSeason.permitir_plan_mensual || false} onChange={(v) => toggleFeature('permitir_plan_mensual', v)} />
          {activeSeason.permitir_plan_mensual && (
            <div className="ml-8 space-y-3 bg-emerald-50 rounded-xl p-4 border-2 border-emerald-200">
              <div className="flex items-center gap-2">
                <Label className="text-sm font-medium">💰 % Pago Inicial (Junio):</Label>
                <Input type="number" min={10} max={90} value={activeSeason.plan_mensual_porcentaje_inicial || 60} onChange={(e) => update({ plan_mensual_porcentaje_inicial: Number(e.target.value) })} className="w-20" />
                <span className="text-sm text-slate-600">%</span>
              </div>
              <div className="flex items-center gap-2">
                <Label className="text-sm font-medium">📅 Último mes de cobro:</Label>
                <Select value={activeSeason.plan_mensual_mes_fin || "Mayo"} onValueChange={(v) => update({ plan_mensual_mes_fin: v })}>
                  <SelectTrigger className="w-36 h-9 text-sm bg-white"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {["Enero","Febrero","Marzo","Abril","Mayo","Junio"].map(m => <SelectItem key={m} value={m}>{m}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <p className="text-xs text-emerald-700">💡 El padre paga el {activeSeason.plan_mensual_porcentaje_inicial || 60}% en Junio. El resto se divide en mensualidades automáticas.</p>

              <div className="mt-4 pt-4 border-t border-emerald-300 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Shield className="w-4 h-4 text-amber-600" />
                    <div>
                      <p className="font-medium text-sm">🧪 Modo Test</p>
                      <p className="text-xs text-slate-600">Solo los emails de la lista podrán ver el Plan Mensual</p>
                    </div>
                  </div>
                  <Switch checked={activeSeason.plan_mensual_modo_test || false} onCheckedChange={(v) => toggleFeature('plan_mensual_modo_test', v)} />
                </div>
                {activeSeason.plan_mensual_modo_test && (
                  <div className="bg-amber-50 border-2 border-amber-300 rounded-lg p-3 space-y-2">
                    <Label className="text-xs font-bold text-amber-900">📧 Emails autorizados para test:</Label>
                    <Textarea value={(activeSeason.plan_mensual_emails_test || []).join('\n')} onChange={(e) => { const emails = e.target.value.split('\n').map(s => s.trim()).filter(Boolean); update({ plan_mensual_emails_test: emails }); }} placeholder={"padre1@gmail.com\nmadre2@hotmail.com"} className="text-sm h-24 font-mono" />
                    <p className="text-xs text-amber-800">✅ <strong>{(activeSeason.plan_mensual_emails_test || []).length}</strong> email(s) en la lista</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Patrocinadores */}
          <FeatureRow icon={<Image className="w-5 h-5 text-indigo-600" />} title="Banner Patrocinadores" subtitle="Mostrar patrocinadores en la app" checked={activeSeason.mostrar_patrocinadores || false} onChange={(v) => toggleFeature('mostrar_patrocinadores', v)} />

          {/* Fecha límite patrocinios */}
          <div className="ml-8 flex items-center gap-2 p-3 bg-indigo-50 rounded-lg border-2 border-indigo-200">
            <Label className="text-sm font-medium whitespace-nowrap">📅 Fecha límite patrocinios:</Label>
            <Input
              type="date"
              value={activeSeason.fecha_limite_patrocinios || ""}
              onChange={(e) => update({ fecha_limite_patrocinios: e.target.value || null })}
              className="w-44"
            />
            {activeSeason.fecha_limite_patrocinios && (
              <Button size="sm" variant="ghost" className="text-red-500 text-xs" onClick={() => update({ fecha_limite_patrocinios: null })}>
                <Trash2 className="w-3 h-3 mr-1" /> Quitar
              </Button>
            )}
            <p className="text-xs text-slate-500 hidden sm:block">Se muestra en la web pública de patrocinadores</p>
          </div>

          {/* Campaña Patrocinios de Torneos */}
          <FeatureRow
            icon={<span className="text-xl">🏆</span>}
            title="Campaña Patrocinios de Torneos"
            subtitle="Muestra una sección destacada en /Patrocinadores ofreciendo el patrocinio exclusivo del Torneo de Pádel y Fútbol Sala (400€ / 400€ / pack 700€)"
            checked={activeSeason.campana_torneos_activa || false}
            onChange={(v) => toggleFeature('campana_torneos_activa', v)}
          />
          {activeSeason.campana_torneos_activa && (
            <div className="ml-8 space-y-3 bg-orange-50 rounded-xl p-4 border-2 border-orange-200">
              <p className="text-xs text-orange-900 font-semibold">📅 Fechas mostradas en la web (texto libre):</p>
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <Label className="text-xs">🎾 Fecha torneo Pádel</Label>
                  <Input
                    key={`padel-${activeSeason.id}`}
                    defaultValue={activeSeason.torneo_padel_fecha || ""}
                    onBlur={(e) => { if (e.target.value !== (activeSeason.torneo_padel_fecha || "")) update({ torneo_padel_fecha: e.target.value }); }}
                    placeholder="Ej: Sábado 20 Junio 2026"
                    className="text-sm"
                  />
                </div>
                <div>
                  <Label className="text-xs">⚽ Fecha torneo Fútbol Sala</Label>
                  <Input
                    key={`futsal-${activeSeason.id}`}
                    defaultValue={activeSeason.torneo_futsal_fecha || ""}
                    onBlur={(e) => { if (e.target.value !== (activeSeason.torneo_futsal_fecha || "")) update({ torneo_futsal_fecha: e.target.value }); }}
                    placeholder="Ej: Sábado 27 Junio 2026"
                    className="text-sm"
                  />
                </div>
              </div>
              <div className="border-t border-orange-200 pt-3 space-y-2">
                <p className="text-xs text-orange-900 font-semibold">🔒 Marcar como YA RESERVADO (se ve como "se ha adelantado otro patrocinador"):</p>
                <div className="flex items-center justify-between p-2 bg-white rounded-lg">
                  <span className="text-sm">🎾 Pádel — reservado</span>
                  <Switch checked={activeSeason.torneo_padel_ocupado || false} onCheckedChange={(v) => toggleFeature('torneo_padel_ocupado', v)} />
                </div>
                <div className="flex items-center justify-between p-2 bg-white rounded-lg">
                  <span className="text-sm">⚽ Fútbol Sala — reservado</span>
                  <Switch checked={activeSeason.torneo_futsal_ocupado || false} onCheckedChange={(v) => toggleFeature('torneo_futsal_ocupado', v)} />
                </div>
              </div>
            </div>
          )}

          {/* Notificaciones Email */}
          <FeatureRow icon={<Mail className="w-5 h-5 text-red-600" />} title="Notificaciones por Email" subtitle="Enviar emails automáticos al admin" checked={activeSeason.notificaciones_admin_email || false} onChange={(v) => toggleFeature('notificaciones_admin_email', v)} />

          {/* Fondo Solidario de Becas */}
          <SolidarityFundConfig
            activeSeason={activeSeason}
            toggleFeature={toggleFeature}
            updateSeasonMutation={updateSeasonMutation}
          />

          {/* Programa de Socios */}
          <FeatureRow icon={<Users className="w-5 h-5 text-green-600" />} title="Programa de Socios" subtitle="Carnets digitales con descuentos en comercios" checked={activeSeason.programa_socios_activo || false} onChange={(v) => toggleFeature('programa_socios_activo', v)} />
          {activeSeason.programa_socios_activo && (
            <div className="ml-8">
              <FeatureRow
                icon={<Mail className="w-5 h-5 text-cyan-600" />}
                title="🌐 Carnet Público (Socios Externos)"
                subtitle="Permite enviar un enlace con el carnet digital a socios que NO tienen la app (web, externos)"
                checked={activeSeason.carnet_publico_activo || false}
                onChange={(v) => toggleFeature('carnet_publico_activo', v)}
              />
            </div>
          )}
          {activeSeason.programa_socios_activo && (
            <div className="ml-8 space-y-4 bg-green-50 rounded-xl p-4 border-2 border-green-200">
              <div className="flex items-center gap-2">
                <Label className="text-sm font-medium">💰 Precio anual socio (€):</Label>
                <Input type="number" value={activeSeason.precio_socio || 25} onChange={(e) => update({ precio_socio: Number(e.target.value) })} className="w-24" />
              </div>
              <div className="flex items-center gap-2">
                <Label className="text-sm font-medium">⏰ Días de gracia:</Label>
                <Input type="number" value={activeSeason.dias_gracia_carnet || 15} onChange={(e) => update({ dias_gracia_carnet: Number(e.target.value) })} className="w-24" />
                <Info className="w-4 h-4 text-slate-400" />
              </div>
              <div className="border-t pt-4">
                <div className="flex items-center justify-between mb-3">
                  <Label className="text-base font-bold text-green-900">🏪 Comercios con Descuentos</Label>
                  <Button size="sm" onClick={() => { const updated = [...(activeSeason.comercios_descuento || []), { nombre: "", descuento: "", direccion: "", telefono: "", categoria: "Restaurantes" }]; update({ comercios_descuento: updated }); }} className="bg-green-600 hover:bg-green-700">+ Añadir Comercio</Button>
                </div>
                <div className="space-y-3 max-h-80 overflow-y-auto">
                  {(activeSeason.comercios_descuento || []).map((comercio, index) => (
                    <div key={index} className="bg-white rounded-lg p-3 border shadow-sm space-y-2">
                      <div className="flex items-center gap-2">
                        <Input placeholder="Nombre comercio" value={comercio.nombre} onChange={(e) => { const updated = [...activeSeason.comercios_descuento]; updated[index].nombre = e.target.value; update({ comercios_descuento: updated }); }} className="flex-1" />
                        <Input placeholder="10%" value={comercio.descuento} onChange={(e) => { const updated = [...activeSeason.comercios_descuento]; updated[index].descuento = e.target.value; update({ comercios_descuento: updated }); }} className="w-24" />
                        <Button size="sm" variant="ghost" onClick={() => { const updated = activeSeason.comercios_descuento.filter((_, i) => i !== index); update({ comercios_descuento: updated }); }} className="text-red-600 hover:text-red-700"><Trash2 className="w-4 h-4" /></Button>
                      </div>
                      <Select value={comercio.categoria || "Restaurantes"} onValueChange={(v) => { const updated = [...activeSeason.comercios_descuento]; updated[index].categoria = v; update({ comercios_descuento: updated }); }}>
                        <SelectTrigger className="w-full h-9 text-sm bg-white"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {["Restaurantes","Tiendas","Servicios","Ocio","Salud","Otro"].map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                        </SelectContent>
                      </Select>
                      <Input placeholder="Dirección (opcional)" value={comercio.direccion || ""} onChange={(e) => { const updated = [...activeSeason.comercios_descuento]; updated[index].direccion = e.target.value; update({ comercios_descuento: updated }); }} className="text-sm" />
                      <Input placeholder="Teléfono (opcional)" value={comercio.telefono || ""} onChange={(e) => { const updated = [...activeSeason.comercios_descuento]; updated[index].telefono = e.target.value; update({ comercios_descuento: updated }); }} className="text-sm" />
                      <div className="bg-blue-50 rounded-lg p-2 space-y-1.5 border border-blue-200">
                        <Input placeholder="Código descuento (ej: CDBUSTARVIEJO10)" value={comercio.codigo_descuento || ""} onChange={(e) => { const updated = [...activeSeason.comercios_descuento]; updated[index].codigo_descuento = e.target.value; update({ comercios_descuento: updated }); }} className="text-sm font-mono bg-white" />
                        <Input placeholder="Instrucciones (ej: Usa este código en el checkout)" value={comercio.instrucciones_codigo || ""} onChange={(e) => { const updated = [...activeSeason.comercios_descuento]; updated[index].instrucciones_codigo = e.target.value; update({ comercios_descuento: updated }); }} className="text-sm bg-white" />
                      </div>
                    </div>
                  ))}
                </div>
                {(activeSeason.comercios_descuento || []).length === 0 && (
                  <p className="text-center text-sm text-slate-500 py-4">No hay comercios añadidos. Pulsa "+ Añadir Comercio"</p>
                )}
              </div>
            </div>
          )}
        </CardContent>
      )}
    </Card>
  );
}

function FeatureRow({ icon, title, subtitle, extra, checked, onChange }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-4 sm:p-5 bg-white rounded-xl border border-slate-200 shadow-sm transition-all hover:border-orange-200 hover:shadow-md">
      <div className="flex items-start gap-3 min-w-0">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 border border-slate-200 [&>svg]:w-5 [&>svg]:h-5">{icon}</div>
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-slate-900">{title}</p>
          <p className="text-xs sm:text-sm text-slate-600 mt-1 leading-relaxed">{subtitle}</p>
          {extra}
        </div>
      </div>
      <div className="flex items-center justify-between sm:justify-end gap-3 border-t sm:border-0 border-slate-100 pt-3 sm:pt-0 sm:pl-4">
        <span className={`text-xs font-semibold ${checked ? "text-emerald-700" : "text-slate-500"}`}>{checked ? "Activado" : "Desactivado"}</span>
        <Switch checked={checked} onCheckedChange={onChange} />
      </div>
    </div>
  );
}