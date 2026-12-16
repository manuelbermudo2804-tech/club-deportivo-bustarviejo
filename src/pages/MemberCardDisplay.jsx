import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CheckCircle2, XCircle, Clock, MapPin, Phone, Store } from "lucide-react";
import { format } from "date-fns";
import { es } from "date-fns/locale";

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
          const vencimiento = member.fecha_vencimiento ? new Date(member.fecha_vencimiento) : null;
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
    <div className={`min-h-screen flex items-center justify-center p-6 transition-all duration-500 ${
      isActive 
        ? 'bg-gradient-to-br from-green-600 via-green-700 to-green-900' 
        : 'bg-gradient-to-br from-red-600 via-red-700 to-red-900'
    }`}>
      <div className="max-w-md w-full space-y-6">
        {/* CARNET DIGITAL */}
        <Card className="overflow-hidden rounded-[2rem] border-2 border-amber-300/80 bg-slate-950 shadow-[0_25px_70px_rgba(0,0,0,0.55)]">
          <CardContent className="p-0">
            {/* Header del carnet con logo */}
             <div className="relative isolate overflow-hidden bg-gradient-to-br from-red-900 via-red-600 to-orange-500 p-6 text-center text-white">
               <div className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rotate-12 rounded-full border-[22px] border-white/10 shadow-[0_0_45px_rgba(255,255,255,0.28)]" />
               <div className="pointer-events-none absolute -left-20 bottom-[-5rem] h-56 w-[140%] rotate-[-18deg] bg-gradient-to-r from-transparent via-amber-200/35 to-transparent blur-xl" />
               <div className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-transparent via-white/90 to-transparent" />
               <img 
                 src="https://qtrypzzcjebvfcihiynt.supabase.co/storage/v1/object/public/base44-prod/public/6911b8e453ca3ac01fb134d6/e3f0a8e26_logo_cd_bustarviejo_mediano.jpg" 
                 alt="Logo CD Bustarviejo" 
                 className="relative z-10 mx-auto mb-3 h-16 w-16 rounded-2xl border-2 border-amber-200 bg-white object-contain p-1 shadow-[0_0_28px_rgba(255,230,150,0.8)]"
               />
               <h1 className="relative z-10 mb-1 text-2xl font-black tracking-[0.16em] drop-shadow-lg">🎫 CARNET DE SOCIO</h1>
               <p className="relative z-10 text-xs font-semibold uppercase tracking-[0.3em] text-amber-100">CD Bustarviejo</p>
             </div>

            {/* Estado del carnet - GRANDE Y CLARO */}
            <div className={`p-8 text-center ${
              isActive ? 'bg-green-50' : 'bg-red-50'
            }`}>
              {isActive ? (
                <>
                  <CheckCircle2 className="w-24 h-24 text-green-600 mx-auto mb-4 animate-pulse" />
                  <p className="text-4xl font-black text-green-900 mb-2">ACTIVO</p>
                  <p className="text-lg text-green-700 font-semibold">Socio activo · ventajas del club</p>
                </>
              ) : (
                <>
                  <XCircle className="w-24 h-24 text-red-600 mx-auto mb-4 animate-pulse" />
                  <p className="text-4xl font-black text-red-900 mb-2">EXPIRADO</p>
                  <p className="text-lg text-red-700 font-semibold">Carnet no vigente</p>
                </>
              )}
            </div>

            {/* Reloj antifraude */}
            <div className="border-y border-amber-300/30 bg-black px-4 py-4 text-center text-white shadow-inner">
              <div className="flex items-center justify-center gap-2 mb-2">
                <Clock className="w-5 h-5" />
                <p className="text-sm font-medium">Hora actual (antifraude)</p>
              </div>
              <p className="text-3xl font-mono font-bold tracking-wider">
                {format(currentTime, 'HH:mm:ss')}
              </p>
              <p className="text-sm opacity-75 mt-1">
                {format(currentTime, "EEEE, d 'de' MMMM yyyy", { locale: es })}
              </p>
            </div>

            {/* Datos del socio */}
            <div className="space-y-3 bg-gradient-to-br from-white via-slate-50 to-amber-50 p-6">
              <div>
                <p className="text-xs text-slate-500 uppercase tracking-wide">Socio</p>
                <p className="text-xl font-bold text-slate-900">{memberData.nombre_completo || user?.full_name}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500 uppercase tracking-wide">Número de Socio</p>
                <p className="text-xl font-mono font-black tracking-wider text-red-700">{memberData.numero_socio || "Pendiente de asignación"}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500 uppercase tracking-wide">Válido hasta</p>
                <p className="text-base font-semibold text-slate-700">
                  {memberData.fecha_vencimiento ? format(new Date(memberData.fecha_vencimiento), "d 'de' MMMM yyyy", { locale: es }) : "Sin fecha de vencimiento"}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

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

            <div className="bg-orange-50 border-2 border-orange-300 rounded-lg p-4">
              <h4 className="font-bold text-orange-900 text-sm mb-2">⚠️ Importante:</h4>
              <ul className="text-sm text-orange-800 space-y-1">
                <li>• Solo válido si aparece <strong>ACTIVO</strong> (verde)</li>
                <li>• Asegúrate de tener cuotas al día para mantenerlo activo</li>
                <li>• No válido si está <strong>EXPIRADO</strong> (rojo)</li>
              </ul>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}