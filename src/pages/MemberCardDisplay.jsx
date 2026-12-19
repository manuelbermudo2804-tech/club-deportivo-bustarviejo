import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CheckCircle2, XCircle, Clock, MapPin, Phone, Store } from "lucide-react";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { motion } from "framer-motion";

export default function MemberCardDisplay() {
  const [user, setUser] = useState(null);
  const [currentTime, setCurrentTime] = useState(new Date());
  const [memberData, setMemberData] = useState(null);
  const [isActive, setIsActive] = useState(false);
  const [seasonConfig, setSeasonConfig] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const currentUser = await base44.auth.me();
        setUser(currentUser);

        // Cargar configuración de temporada
        const configs = await base44.entities.SeasonConfig.filter({ activa: true });
        const activeConfig = configs[0];
        setSeasonConfig(activeConfig);

        if (!activeConfig?.programa_socios_activo) {
          setLoading(false);
          return;
        }

        // 1. Verificar si el usuario ES SOCIO (existe en ClubMember con estado_pago = "Pagado")
        const members = (await base44.entities.ClubMember.filter({ 
          email: currentUser.email,
          estado_pago: "Pagado"
        }));

        console.log('🎫 [MemberCard] ClubMember encontrado:', members.length > 0 ? 'SÍ' : 'NO');

        if (members.length === 0) {
          console.log('❌ [MemberCard] Usuario NO es socio pagado');
          setLoading(false);
          return;
        }

        // Usuario ES SOCIO → Mostrar carnet
        const member = members[0];
        setMemberData(member);
        console.log('✅ [MemberCard] Usuario ES SOCIO:', member.nombre_completo);

        // 2. Verificar COLOR del carnet (verde/rojo)
        // Si es socio externo o socio-padre sin hijos → solo verificar fecha_vencimiento
        const esSocioExterno = member.es_socio_externo === true;
        
        let allPlayers = [];
        if (!esSocioExterno) {
          // Buscar hijos por email_padre y email_tutor_2 (dos queries separadas, $or no soportado)
          const [byPadre, byTutor2] = await Promise.all([
            base44.entities.Player.filter({ email_padre: currentUser.email, activo: true }).catch(() => []),
            base44.entities.Player.filter({ email_tutor_2: currentUser.email, activo: true }).catch(() => []),
          ]);
          const map = new Map();
          [...byPadre, ...byTutor2].forEach(p => map.set(p.id, p));
          allPlayers = Array.from(map.values());
        }

        console.log('👨‍👩‍👧 [MemberCard] Hijos encontrados:', allPlayers.length, esSocioExterno ? '(socio externo, ignorados)' : '');

        // Si no tiene hijos (socio externo): verificar fecha_vencimiento
        if (allPlayers.length === 0) {
          const vencimiento = member.fecha_vencimiento
            ? new Date(`${String(member.fecha_vencimiento).slice(0, 10)}T23:59:59.999`)
            : null;
          const hoy = new Date();
          if (vencimiento && hoy > vencimiento) {
            console.log('❌ [MemberCard] Sin hijos - membresía VENCIDA:', member.fecha_vencimiento);
            setIsActive(false);
          } else {
            console.log('✅ [MemberCard] Sin hijos - carnet VERDE');
            setIsActive(true);
          }
          setLoading(false);
          return;
        }

        // Determinar cuota actual según la fecha
        const now = new Date();
        const currentMonth = now.getMonth() + 1;
        let currentPaymentMonth;
        
        if (currentMonth >= 1 && currentMonth <= 8) {
          currentPaymentMonth = "Diciembre";
        } else if (currentMonth === 9 || currentMonth === 10 || currentMonth === 11) {
          currentPaymentMonth = "Septiembre";
        } else {
          currentPaymentMonth = "Junio";
        }

        console.log(`📅 [MemberCard] Cuota actual a verificar: ${currentPaymentMonth}`);

        // Cargar todos los pagos
        const allPayments = await base44.entities.Payment.list();

        // Verificar cuotas actuales de TODOS los hijos
        let todasCuotasAlDia = true;

        for (const player of allPlayers) {
          const playerPayments = allPayments.filter(p => p.jugador_id === player.id);
          
          // Si tiene pago único pagado, OK
          const uniquePayment = playerPayments.find(p => p.tipo_pago === "Único" && p.estado === "Pagado");
          if (uniquePayment) {
            console.log(`✅ [MemberCard] ${player.nombre} - Pago único OK`);
            continue;
          }

          // Si tiene pago fraccionado, verificar cuota actual
          const currentPayment = playerPayments.find(p => 
            p.tipo_pago === "Tres meses" && 
            p.mes === currentPaymentMonth
          );

          if (!currentPayment) {
            console.log(`❌ [MemberCard] ${player.nombre} - Cuota ${currentPaymentMonth} no existe`);
            todasCuotasAlDia = false;
            break;
          }

          if (currentPayment.estado === "Pagado") {
            console.log(`✅ [MemberCard] ${player.nombre} - Cuota ${currentPaymentMonth} pagada`);
            continue;
          }

          // Si está pendiente, verificar periodo de gracia (15 días después de fecha límite)
          if (currentPayment.estado === "Pendiente") {
            const FECHAS_LIMITE = {
              "Junio": new Date(now.getFullYear(), 5, 30),
              "Septiembre": new Date(now.getFullYear(), 8, 30),
              "Diciembre": new Date(now.getFullYear(), 11, 31)
            };

            const fechaLimite = FECHAS_LIMITE[currentPaymentMonth];
            const diasGracia = activeConfig.dias_gracia_carnet || 15;
            const fechaLimiteConGracia = new Date(fechaLimite);
            fechaLimiteConGracia.setDate(fechaLimiteConGracia.getDate() + diasGracia);

            if (now <= fechaLimiteConGracia) {
              console.log(`✅ [MemberCard] ${player.nombre} - Dentro del periodo de gracia`);
              continue;
            } else {
              console.log(`❌ [MemberCard] ${player.nombre} - Periodo de gracia expirado`);
              todasCuotasAlDia = false;
              break;
            }
          } else {
            console.log(`❌ [MemberCard] ${player.nombre} - Estado cuota: ${currentPayment.estado}`);
            todasCuotasAlDia = false;
            break;
          }
        }

        console.log('🎫 [MemberCard] Estado final carnet:', todasCuotasAlDia ? 'VERDE ✅' : 'ROJO ❌');
        setIsActive(todasCuotasAlDia);
        setLoading(false);
      } catch (error) {
        console.error("Error loading member card:", error);
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  // Actualizar reloj cada segundo
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-100 to-slate-200 flex items-center justify-center p-6">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-green-600 border-t-transparent"></div>
      </div>
    );
  }

  if (!seasonConfig?.programa_socios_activo) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-100 to-slate-200 flex items-center justify-center p-6">
        <Card className="max-w-md w-full">
          <CardContent className="p-8 text-center">
            <p className="text-slate-600">El programa de socios no está activo en esta temporada</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!memberData) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-100 to-slate-200 flex items-center justify-center p-6">
        <Card className="max-w-md w-full">
          <CardContent className="p-8 text-center space-y-4">
            <XCircle className="w-16 h-16 text-slate-400 mx-auto" />
            <p className="text-lg font-semibold text-slate-900">No eres socio del club</p>
            <p className="text-sm text-slate-600">Para obtener tu carnet digital, hazte socio en la sección correspondiente</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="relative min-h-screen flex items-center justify-center overflow-hidden bg-gradient-to-br from-[#fff4e8] via-[#ffe2c6] to-[#ffc58f] p-4 sm:p-6 transition-all duration-500"><div className="pointer-events-none absolute -left-32 top-10 h-80 w-80 rounded-full bg-orange-600/20 blur-[100px]" /><div className="pointer-events-none absolute -right-32 bottom-0 h-96 w-96 rounded-full bg-orange-500/10 blur-[110px]" />
      <div className="max-w-md w-full space-y-6">
        {/* CARNET DIGITAL */}
        <div className="space-y-4">
          <div className="relative mx-auto aspect-[1.52/1] w-full overflow-hidden rounded-[1.4rem] border border-orange-300/70 bg-gradient-to-br from-[#ff7a00] via-[#f05a00] to-[#c94300] p-3 text-white shadow-[0_24px_65px_rgba(194,65,12,0.28)] ring-1 ring-white/40 sm:p-5">
            <div className="pointer-events-none absolute -right-16 -top-28 h-80 w-80 rounded-full border-[34px] border-white/10" />
            <motion.div aria-hidden="true" className="pointer-events-none absolute inset-y-0 -left-1/2 z-20 w-1/2 skew-x-[-22deg] bg-gradient-to-r from-transparent via-white/35 to-transparent" animate={{ x: ["0%", "360%"] }} transition={{ duration: 5, repeat: Infinity, ease: "linear", repeatDelay: 1 }} />
            <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(125deg,transparent_20%,rgba(255,255,255,0.18)_46%,transparent_60%)]" /><div className="pointer-events-none absolute -bottom-24 -right-12 h-[82%] w-[72%] -skew-x-[24deg] rounded-tl-[5rem] bg-gradient-to-br from-[#ff9a3d] via-[#ed6500] to-[#c94a0a] shadow-[-18px_-8px_45px_rgba(154,52,18,0.16)]" />
            <div className="pointer-events-none absolute bottom-[-62%] left-[-12%] h-[90%] w-[95%] rotate-[-13deg] rounded-[50%] border-t border-white/30 bg-gradient-to-r from-white/10 to-transparent" />
            <div className="relative z-10 flex h-full flex-col justify-between">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl border-2 border-white/90 bg-white p-1 shadow-[0_8px_24px_rgba(0,0,0,0.28)] sm:h-16 sm:w-16"><img src="https://qtrypzzcjebvfcihiynt.supabase.co/storage/v1/object/public/base44-prod/public/6911b8e453ca3ac01fb134d6/e3f0a8e26_logo_cd_bustarviejo_mediano.jpg" alt="Escudo CD Bustarviejo" className="relative z-0 h-full w-full rounded-lg bg-white object-contain p-1" /><motion.div aria-hidden="true" className="pointer-events-none absolute inset-0 z-10 rounded-xl bg-gradient-to-tr from-transparent via-white/65 to-transparent" animate={{ opacity: [0.12, 0.75, 0.12] }} transition={{ duration: 2.5, repeat: Infinity }} /></div>
                  <div className="drop-shadow-sm"><p className="text-[9px] font-extrabold uppercase tracking-[0.24em] text-white/90 sm:text-xs">Club Deportivo</p><h1 className="text-lg font-black uppercase leading-tight tracking-wide text-white sm:text-2xl">Bustarviejo</h1><p className="text-[9px] font-bold tracking-[0.2em] text-white/90 sm:text-xs">CARNET OFICIAL DE SOCIO</p></div>
                </div>
                <div className={`rounded-full border-2 px-2.5 py-1 text-[9px] font-black tracking-widest shadow-lg sm:px-3 sm:text-xs ${isActive ? "border-emerald-300 bg-emerald-500 text-white" : "border-red-300 bg-white text-red-700"}`}>{isActive ? "✓ SOCIO ACTIVO" : "✕ SOCIO NO ACTIVO"}</div>
              </div>
              <div className="grid grid-cols-[1fr_auto] items-end gap-2">
                <div className="min-w-0">
                  <p className="text-[8px] font-black uppercase tracking-[0.2em] text-orange-100 sm:text-[10px]">Socio titular</p>
                  <p className="truncate text-sm font-extrabold leading-tight drop-shadow sm:text-xl">{memberData.nombre_completo || user?.full_name}</p>
                  <p className="mt-2 text-[8px] font-black uppercase tracking-[0.2em] text-orange-100 sm:text-[10px]">Número de socio</p>
                  <p className="text-sm font-black tracking-wider sm:text-lg">{memberData.numero_socio || "Pendiente de asignación"}</p>
                  <p className="mt-1 text-[8px] text-white/80 sm:text-[10px]">Válido hasta: {memberData.fecha_vencimiento ? format(new Date(memberData.fecha_vencimiento), "dd/MM/yyyy") : "Sin fecha"}</p>
                </div>
                <div className="relative z-10 text-right"><p className="text-[8px] font-black uppercase tracking-widest text-orange-100 sm:text-[10px]">Temporada</p><p className="text-xs font-black sm:text-sm">{seasonConfig?.temporada || "2026 / 2027"}</p><p className="mt-2 text-[8px] font-semibold uppercase tracking-widest text-white/70">Socio oficial</p></div>
              </div>
              <div className="mt-2 flex items-end justify-between gap-2 border-t border-white/25 pt-2"><div><p className="text-[7px] font-black uppercase tracking-[0.18em] text-orange-100 sm:text-[9px]"><Clock className="mr-1 inline h-3 w-3" /> Hora actual · antifraude</p><p className="font-mono text-lg font-black leading-none tracking-[0.16em] sm:text-2xl">{format(currentTime, "HH:mm:ss")}</p></div><p className="text-right text-[7px] capitalize text-white/80 sm:text-[9px]">{format(currentTime, "dd/MM/yyyy")}</p></div>
            </div>
            {!isActive && <div className="pointer-events-none absolute bottom-7 right-3 z-30 -rotate-12 rounded-md border-2 border-red-300 bg-white/95 px-3 py-1.5 text-[10px] font-black tracking-[0.16em] text-red-700 shadow-xl sm:bottom-9 sm:right-5 sm:px-4 sm:py-2 sm:text-xs">NO ACTIVO</div>}
            <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-white/80" />
          </div>
          
        </div>

        {/* Lista de comercios con descuentos */}
        {seasonConfig?.comercios_descuento && seasonConfig.comercios_descuento.length > 0 && (
          <Card className="border-2 border-white shadow-xl">
            <CardContent className="p-6">
              <h2 className="text-xl font-bold text-white mb-4 flex items-center gap-2">
                <Store className="w-6 h-6" />
                🏪 Descuentos Disponibles
              </h2>
              <div className="space-y-3">
                {seasonConfig.comercios_descuento.map((comercio, index) => (
                  <div key={index} className="bg-white rounded-xl p-4 shadow-sm">
                    <div className="flex items-start justify-between mb-2">
                      <div className="flex-1">
                        <h3 className="font-bold text-slate-900">{comercio.nombre}</h3>
                        {comercio.categoria && (
                          <Badge className="mt-1 bg-orange-100 text-orange-700 text-xs">
                            {comercio.categoria}
                          </Badge>
                        )}
                      </div>
                      <Badge className="bg-green-600 text-white text-lg font-bold px-3 py-1">
                        {comercio.descuento}
                      </Badge>
                    </div>
                    {comercio.direccion && (
                      <p className="text-sm text-slate-600 flex items-center gap-1 mt-2">
                        <MapPin className="w-3 h-3" />
                        {comercio.direccion}
                      </p>
                    )}
                    {comercio.telefono && (
                      <p className="text-sm text-slate-600 flex items-center gap-1 mt-1">
                        <Phone className="w-3 h-3" />
                        {comercio.telefono}
                      </p>
                    )}
                    {comercio.codigo_descuento && isActive && (
                      <div className="mt-3 bg-blue-50 border-2 border-blue-300 border-dashed rounded-lg p-3">
                        <p className="text-xs text-blue-700 font-semibold mb-1">🏷️ Código de descuento:</p>
                        <p className="text-lg font-mono font-black text-blue-900 tracking-wider text-center bg-white rounded px-2 py-1 border border-blue-200 select-all">{comercio.codigo_descuento}</p>
                        {comercio.instrucciones_codigo && (
                          <p className="text-xs text-blue-600 mt-1.5 text-center">{comercio.instrucciones_codigo}</p>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* ¿Qué es el carnet de socio? */}
        <Card className="border-2 border-white shadow-xl bg-white/95">
          <CardContent className="p-6 space-y-4">
            <div className="text-center">
              <h3 className="text-lg font-bold text-slate-900 mb-2">🎫 Mucho más que un carnet</h3>
              <p className="text-sm text-slate-700 leading-relaxed">
                Este carnet acredita tu condición de <strong>socio oficial del CD Bustarviejo</strong>. Ser socio te permitirá acceder a ventajas y condiciones especiales en los torneos, campus, jornadas y demás eventos organizados por el club. En cada actividad se indicará qué beneficio corresponde a los socios y cómo utilizarlo.
              </p>
            </div>

            <div className="bg-slate-50 rounded-lg p-4 space-y-3">
              <h4 className="font-bold text-slate-900 text-sm">⚽ Ventajas para socios en los eventos del club</h4>
              <div className="space-y-2 text-sm text-slate-700">
                <div className="flex items-start gap-2"><span className="font-bold text-green-600 mt-0.5">1.</span><p>Consulta las condiciones especiales para socios en cada torneo, campus o actividad.</p></div>
                <div className="flex items-start gap-2"><span className="font-bold text-green-600 mt-0.5">2.</span><p>Cuando se indique, muestra tu carnet digital con estado <strong>ACTIVO</strong>.</p></div>
                <div className="flex items-start gap-2"><span className="font-bold text-green-600 mt-0.5">3.</span><p>Disfruta de la ventaja o descuento que el club haya establecido para ese evento.</p></div>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-gradient-to-br from-slate-50 to-white p-4">
              <h4 className="font-bold text-slate-900 text-sm mb-2">🎫 Sobre tu carnet digital</h4>
              <div className="text-sm text-slate-700 leading-relaxed">
                Este es tu documento digital de socio del CD Bustarviejo. Muéstralo directamente desde la app cuando quieras acreditar tu condición de socio y acceder a las ventajas disponibles.
                
                Consulta siempre el estado y la vigencia que aparecen en el propio carnet.
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}