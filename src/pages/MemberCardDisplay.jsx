import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CheckCircle2, XCircle, Clock, MapPin, Phone, Store } from "lucide-react";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { motion } from "framer-motion";
import MemberCardVisual from "@/components/membership/MemberCardVisual";
import ComerciosDescuento from "@/components/membership/ComerciosDescuento";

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
        <MemberCardVisual
          nombre={memberData.nombre_completo || user?.full_name}
          numeroSocio={memberData.numero_socio}
          fechaVencimiento={memberData.fecha_vencimiento}
          temporada={seasonConfig?.temporada}
          isActive={isActive}
          currentTime={currentTime}
        />

        <ComerciosDescuento comercios={seasonConfig?.comercios_descuento} isActive={isActive} />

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