import React, { useState, useEffect, useMemo } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { MessageCircle, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { toast } from "sonner";

import SocialLinks from "../components/SocialLinks";
import ClassificationsAndMatchesBanner from "../components/dashboard/ClassificationsAndMatchesBanner";
import AlertCenter from "../components/dashboard/AlertCenter";
import SectionedButtonGrid from "../components/dashboard/SectionedButtonGrid";
import ShareFormButton from "../components/players/ShareFormButton";
import ContactCard from "../components/ContactCard";
import BirthdayBanner from "../components/birthday/BirthdayBanner";
import DashboardCardSkeleton from "../components/skeletons/DashboardCardSkeleton";
import DashboardButtonSelector from "../components/dashboard/DashboardButtonSelector";
import { ALL_TREASURER_BUTTONS, DEFAULT_TREASURER_BUTTONS, MIN_BUTTONS, MAX_BUTTONS } from "../components/dashboard/TreasurerDashboardButtons";
import { calculatePaymentStats } from "../components/payments/paymentHelpers";
import DesktopDashboardHeader from "../components/dashboard/DesktopDashboardHeader";
import DashboardButtonCard from "../components/dashboard/DashboardButtonCard";
import MainSponsorBanner from "../components/sponsors/MainSponsorBanner";
import MainSponsorBadge from "../components/sponsors/MainSponsorBadge";
import { CreditCard, Users, Bell } from "lucide-react";

import { useUnifiedNotifications } from "../components/notifications/useUnifiedNotifications";
import { buildWeekAgenda } from "../components/dashboard/miSemanaHelper";
import useSinEntrenamiento from "@/hooks/useSinEntrenamiento";

export default function TreasurerDashboard() {
  const queryClient = useQueryClient();
  const [user, setUser] = useState(null);
  const [userLoading, setUserLoading] = useState(true);
  const [userError, setUserError] = useState(false);
  const [myPlayersSports, setMyPlayersSports] = useState([]);
  const [loteriaVisible, setLoteriaVisible] = useState(false);
  const { notifications } = useUnifiedNotifications(user);

  useEffect(() => {
    const fetchUser = async () => {
      try {
        const currentUser = await base44.auth.me();
        console.log('✅ [TreasurerDashboard] Usuario cargado:', currentUser.email);
        setUser(currentUser);
      } catch (error) {
        console.error("❌ [TreasurerDashboard] Error fetching user:", error);
        setUserError(true);
      } finally {
        setUserLoading(false);
      }
    };
    fetchUser();
  }, []);

  const { data: allPlayers = [], isLoading: playersLoading, isError: playersError, refetch: refetchPlayers } = useQuery({
    queryKey: ['players', user?.email],
    queryFn: async () => {
      // Solo los hijos de este usuario (antes se leía una lista recortada del club y faltaban)
      const [byPadre, byTutor2] = await Promise.all([
        base44.entities.Player.filter({ email_padre: user.email }).catch(() => []),
        base44.entities.Player.filter({ email_tutor_2: user.email }).catch(() => []),
      ]);
      const map = new Map();
      [...byPadre, ...byTutor2].forEach(p => map.set(p.id, p));
      return Array.from(map.values());
    },
    staleTime: 300000,
    retry: 1,
    enabled: !!user,
  });

  const myPlayers = allPlayers.filter(p => 
    (p.email_padre === user?.email || p.email_tutor_2 === user?.email) && p.activo === true
  );

  // Agenda familiar: la barra de hijos necesita los horarios y convocatorias de sus categorías.
  const playerCategories = useMemo(
    () => [...new Set(myPlayers.flatMap(p => [p.categoria_principal, p.deporte, ...(p.categorias || [])]).filter(Boolean))],
    [myPlayers]
  );

  const { data: trainingSchedules = [] } = useQuery({
    queryKey: ['treasurerTrainingSchedules', playerCategories.join(',')],
    queryFn: async () => {
      if (!playerCategories.length) return [];
      const results = await Promise.all(playerCategories.map(cat => base44.entities.TrainingSchedule.filter({ categoria: cat, activo: true }).catch(() => [])));
      const map = new Map();
      results.flat().forEach(schedule => map.set(schedule.id, schedule));
      return Array.from(map.values());
    },
    enabled: !!user?.email && myPlayers.length > 0,
    staleTime: 600000,
    refetchOnWindowFocus: false,
  });

  const { data: familyAgendaCallups = [] } = useQuery({
    queryKey: ['treasurerFamilyAgendaCallups', playerCategories.join(',')],
    queryFn: async () => {
      if (!playerCategories.length) return [];
      const todayISO = new Date().toLocaleDateString('en-CA');
      const results = await Promise.all(playerCategories.map(cat => base44.entities.Convocatoria.filter({ categoria: cat, publicada: true }, '-fecha_partido', 20).catch(() => [])));
      const map = new Map();
      results.flat().forEach(callup => map.set(callup.id, callup));
      return Array.from(map.values()).filter(c => c.fecha_partido >= todayISO && !c.cerrada);
    },
    enabled: !!user?.email && myPlayers.length > 0,
    staleTime: 60000,
    refetchOnWindowFocus: false,
  });

  const diasSinEntreno = useSinEntrenamiento();
  const familyWeekAgenda = useMemo(
    () => buildWeekAgenda(myPlayers, trainingSchedules, familyAgendaCallups, diasSinEntreno),
    [myPlayers, trainingSchedules, familyAgendaCallups, diasSinEntreno]
  );

  useEffect(() => {
    if (user && myPlayers.length > 0) {
      const sports = [...new Set(myPlayers.map(p => p.deporte))];
      setMyPlayersSports(sports);
    }
  }, [user?.email, myPlayers.length]);

  const myPlayerIdsKey = myPlayers.map(p => p.id).join(',');
  const { data: allPayments = [] } = useQuery({
    queryKey: ['familyPayments', myPlayerIdsKey],
    queryFn: () => base44.entities.Payment.filter({ jugador_id: { $in: myPlayers.map(p => p.id) } }),
    staleTime: 60000,
    enabled: !!user && myPlayers.length > 0,
  });

  // Pagos del club pendientes de revisar: se cuentan en el servidor
  const { data: paymentsInReviewTreasurer = 0 } = useQuery({
    queryKey: ['treasurerReviewCount'],
    queryFn: () => base44.entities.Payment.count({ estado: "En revisión", is_deleted: { $ne: true }, reconciliado_banco: { $ne: true } }),
    staleTime: 60000,
    enabled: !!user,
  });

  const callups = familyAgendaCallups;

  // Chat conversation queries REMOVED from TreasurerDashboard — 
  // ChatUnreadProvider in Layout already handles all chat counts via chatGetUnreadCounts backend.
  // These 4 queries were fetching data only used for unread badges, which are now handled centrally.

  const { data: clothingOrders = [] } = useQuery({
    queryKey: ['clothingOrdersHome'],
    queryFn: () => base44.entities.ClothingOrder.list('-created_date'),
    staleTime: 300000,
    refetchInterval: false,
    refetchOnWindowFocus: false,
    enabled: !!user,
  });

  const { data: lotteryOrders = [] } = useQuery({
    queryKey: ['lotteryOrdersHome'],
    queryFn: () => base44.entities.LotteryOrder.list('-created_date'),
    staleTime: 300000,
    refetchOnWindowFocus: false,
    refetchOnMount: false,
    enabled: !!user,
  });

  const { data: clubMembers = [] } = useQuery({
    queryKey: ['clubMembersHome'],
    queryFn: async () => (await base44.entities.ClubMember.list('-created_date')).filter(m => m.stripe_test_mode !== true),
    staleTime: 300000,
    refetchOnWindowFocus: false,
    refetchOnMount: false,
    enabled: !!user,
  });

  const { data: seasonConfigs = [] } = useQuery({
    queryKey: ['seasonConfigs', user?.email],
    queryFn: () => base44.entities.SeasonConfig.list(),
    staleTime: 600000,
    enabled: !!user,
  });

  const activeSeason = seasonConfigs.find(s => s.activa) || null;

  useEffect(() => {
    if (activeSeason) {
      setLoteriaVisible(activeSeason.loteria_navidad_abierta === true);
    }
  }, [activeSeason]);

  // Cargar configuración de botones del usuario
  const { data: buttonConfigs = [] } = useQuery({
    queryKey: ['dashboardButtonConfig', user?.email],
    queryFn: async () => {
      const configs = await base44.entities.DashboardButtonConfig.filter({ 
        user_email: user?.email,
        panel_type: "treasurer"
      });
      return configs;
    },
    staleTime: 600000,
    enabled: !!user,
  });

  const userButtonConfig = buttonConfigs[0];

  // Mutation para guardar configuración
  const saveButtonConfigMutation = useMutation({
    mutationFn: async (selectedButtonIds) => {
      if (userButtonConfig) {
        return await base44.entities.DashboardButtonConfig.update(userButtonConfig.id, {
          selected_buttons: selectedButtonIds
        });
      } else {
        return await base44.entities.DashboardButtonConfig.create({
          user_email: user?.email,
          panel_type: "treasurer",
          selected_buttons: selectedButtonIds
        });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['dashboardButtonConfig'] });
      toast.success("✅ Configuración guardada");
    },
  });

  // Calcular estadísticas
  const myPlayerIds = myPlayers.map(p => p.id);

  // Calcular edad helper
  const calcularEdad = (fechaNac) => {
    if (!fechaNac) return null;
    const hoy = new Date();
    const nacimiento = new Date(fechaNac);
    let edad = hoy.getFullYear() - nacimiento.getFullYear();
    const m = hoy.getMonth() - nacimiento.getMonth();
    if (m < 0 || (m === 0 && hoy.getDate() < nacimiento.getDate())) edad--;
    return edad;
  };

  // Stats de PADRE
  let pendingCallupsParent = 0;
  let pendingSignaturesParent = 0;
  
  callups.forEach(callup => {
    callup.jugadores_convocados?.forEach(jugador => {
      if (myPlayerIds.includes(jugador.jugador_id) && jugador.confirmacion === "pendiente") {
        pendingCallupsParent++;
      }
    });
  });

  myPlayers.forEach(player => {
    const hasEnlaceJugador = !!player.enlace_firma_jugador;
    const hasEnlaceTutor = !!player.enlace_firma_tutor;
    const firmaJugadorOk = player.firma_jugador_completada === true;
    const firmaTutorOk = player.firma_tutor_completada === true;
    const esMayorDeEdad = calcularEdad(player.fecha_nacimiento) >= 18;
    
    if (hasEnlaceJugador && !firmaJugadorOk) pendingSignaturesParent++;
    if (hasEnlaceTutor && !firmaTutorOk && !esMayorDeEdad) pendingSignaturesParent++;
  });

  // USAR HELPER CENTRALIZADO para pagos
  const { pendingPayments: pagosPendientesNoVencidos, overduePayments: overduePaymentsCount, paymentsInReview: pagosEnRevisionNoVencidos } = calculatePaymentStats(allPayments, myPlayerIds);

  // Stats de TESORERO (todos los pagos del club)

  const pendingClothingOrders = clothingOrders.filter(o => 
    o.estado === "Pendiente" || o.estado === "En revisión"
  ).length;

  const seasonName = activeSeason?.temporada ? activeSeason.temporada.replace(/-/g,'/') : null;
  const pendingLotteryOrders = lotteryOrders.filter(o => {
    const orderSeason = (o.temporada || '').replace(/-/g,'/');
    return !o.pagado && (!seasonName || orderSeason === seasonName);
  }).length;

  const pendingMemberRequests = clubMembers.filter(m => 
    m.estado_pago === "En revisión" || m.estado_pago === "Pendiente"
  ).length;

  // Chat unread counts now come from ChatUnreadProvider (Layout) — no local computation needed
  const totalPendingPaymentsParent = pagosPendientesNoVencidos + pagosEnRevisionNoVencidos + overduePaymentsCount;

  // Determinar qué botones mostrar según configuración del usuario
  const selectedButtonIds = userButtonConfig?.selected_buttons || DEFAULT_TREASURER_BUTTONS;

  // Filtrar botones disponibles (excluir condicionales si no aplican)
  const availableButtons = ALL_TREASURER_BUTTONS.filter(button => {
    if (button.conditional) {
      if (button.conditionKey === "loteriaVisible") return loteriaVisible;
      if (button.conditionKey === "hasPlayers") return myPlayers.length > 0;
      return false;
    }
    return true;
  });

  // Obtener botones a mostrar en el orden seleccionado
  const displayButtons = selectedButtonIds
    .map(id => availableButtons.find(b => b.id === id))
    .filter(Boolean);

  // Sin badges en botones principales - solo en los del banner de chats
  const menuItems = displayButtons;

  if (userLoading || (user && playersLoading)) {
    return (
      <div className="min-h-screen overflow-y-auto bg-gradient-to-br from-slate-900 via-slate-800 to-black">
        <div className="px-4 py-6 lg:px-8">
          <div className="flex min-h-[200px] items-center justify-center">
            <div className="text-center">
              <div className="mb-3 inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-orange-600 border-r-transparent"></div>
              <p className="text-sm text-white">{userLoading ? "Verificando sesión…" : "Cargando jugadores…"}</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (userError || !user) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center bg-gradient-to-br from-slate-900 via-slate-800 to-black px-4">
        <div className="w-full max-w-md rounded-2xl border border-white/10 bg-white/5 p-6 text-center text-white">
          <h2 className="text-lg font-bold">No se pudo verificar la sesión</h2>
          <p className="mt-2 text-sm text-slate-300">Prueba a volver a entrar en la aplicación. No hemos cerrado tu sesión automáticamente.</p>
          <Button className="mt-4 bg-orange-600 hover:bg-orange-700" onClick={() => window.location.reload()}>Reintentar</Button>
        </div>
      </div>
    );
  }

  if (playersError) {
    console.error("[TreasurerDashboard] No se pudieron cargar los jugadores.");
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-black">

      <div className="mx-auto w-full max-w-[1600px] px-3 sm:px-4 lg:px-8 2xl:px-10 py-4 lg:py-6 space-y-5 lg:space-y-6 pb-28">
        <div className="lg:hidden flex items-center gap-1.5 w-full">
          <SocialLinks />
          <Button asChild size="sm" className="flex-shrink-0 bg-gradient-to-r from-indigo-600 to-purple-700 hover:from-indigo-700 hover:to-purple-800 px-2.5">
            <Link to={createPageUrl("Chatbot")}>
              <Sparkles className="w-4 h-4 mr-1" />
              IA
            </Link>
          </Button>
          <div className="flex-1 min-w-0">
            <MainSponsorBadge />
          </div>
          <ShareFormButton />
        </div>

        <DesktopDashboardHeader
          user={user}
          roleName="Panel Tesorero"
          roleEmoji="💰"
          kpis={[
            { icon: CreditCard, label: "Pagos en revisión (Club)", value: paymentsInReviewTreasurer, color: "from-green-600 to-green-700", sub: paymentsInReviewTreasurer > 0 ? "requieren atención" : null },
            { icon: Users, label: "Mis Jugadores", value: myPlayers.length, color: "from-orange-600 to-orange-700" },
            { icon: Bell, label: "Convocatorias Hijos", value: pendingCallupsParent, color: "from-yellow-600 to-yellow-700", sub: pendingCallupsParent > 0 ? "por confirmar" : null },
            { icon: CreditCard, label: "Pagos Mis Hijos", value: totalPendingPaymentsParent, color: "from-red-600 to-red-700", sub: overduePaymentsCount > 0 ? `${overduePaymentsCount} vencidos` : null },
          ]}
        />



        {/* Cumpleaños de mis hijos */}
        {!playersLoading && myPlayers.length > 0 && (
          <BirthdayBanner players={myPlayers} myPlayerIds={myPlayers.map(p => p.id)} mode="parent" />
        )}

        {/* Widget Clasificaciones y Próximo Partido */}
        {!playersLoading && myPlayers.length > 0 && (
          <ClassificationsAndMatchesBanner userEmail={user?.email} myPlayers={myPlayers} />
        )}

        {/* Alert Center - Una barra por rol */}
        {playersLoading ? (
          <DashboardCardSkeleton />
        ) : (
          <div className="space-y-3">
            {/* Barra TESORERO */}
            <div className="rounded-xl border-2 border-green-500/30 overflow-hidden">
              <div className="bg-gradient-to-r from-green-600 to-green-700 px-4 py-2">
                <p className="text-white font-bold text-sm flex items-center gap-2">💰 Tu trabajo de tesorero</p>
              </div>
              <div className="bg-green-950/40 p-3">
                <AlertCenter
                  paymentsInReview={paymentsInReviewTreasurer}
                  pendingClothingOrders={pendingClothingOrders}
                  pendingLotteryOrders={pendingLotteryOrders}
                  pendingMemberRequests={pendingMemberRequests}
                  isTreasurer={true}
                  isParent={false}
                  isCoach={false}
                  userEmail={user?.email}
                  userSports={[]}
                />
              </div>
            </div>
            {/* Barra PADRE (solo si tiene hijos) */}
            {myPlayers.length > 0 && (
              <div className="rounded-xl border-2 border-orange-500/30 overflow-hidden">
                <div className="bg-gradient-to-r from-orange-600 to-orange-700 px-4 py-2">
                  <p className="text-white font-bold text-sm flex items-center gap-2">👨‍👩‍👧 Tus hijos en el club</p>
                </div>
                <div className="bg-orange-950/40 p-3">
                  <AlertCenter
                    pendingCallups={pendingCallupsParent}
                    pendingPayments={pagosPendientesNoVencidos}
                    paymentsInReview={pagosEnRevisionNoVencidos}
                    overduePayments={overduePaymentsCount}
                    pendingSignatures={pendingSignaturesParent}
                    isParent={true}
                    isCoach={false}
                    isTreasurer={false}
                    userEmail={user?.email}
                    userSports={myPlayersSports}
                    weekAgenda={familyWeekAgenda}
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {/* Botón de configuración de dashboard */}
        <div className="flex justify-end">
          <DashboardButtonSelector
            allButtons={availableButtons}
            selectedButtonIds={selectedButtonIds}
            onSave={(newConfig) => saveButtonConfigMutation.mutate(newConfig)}
            minButtons={MIN_BUTTONS}
            maxButtons={MAX_BUTTONS}
            defaultButtons={DEFAULT_TREASURER_BUTTONS}
            panelName="Panel Tesorero"
          />
        </div>

        {/* Botones de Acceso Rápido - Separados por sección */}
        <SectionedButtonGrid
          buttons={menuItems}
          roleSection="treasurer"
          roleSectionLabel="💰 Tesorería"
          clubSectionLabel="👨‍👩‍👧 Club y Familia"
        />

        {/* Stats KPIs - solo móvil (compacto, sin redundancia) */}
        {!playersLoading && (
          <div className="lg:hidden grid grid-cols-3 gap-1.5">
            {[
              { value: paymentsInReviewTreasurer, label: "Revisión club", color: "text-green-400" },
              { value: pendingClothingOrders, label: "Pedidos", color: "text-orange-400" },
              { value: pendingMemberRequests, label: "Socios", color: "text-blue-400" },
            ].map((kpi, i) => (
              <div key={i} className="text-center bg-slate-800/60 rounded-xl py-2 border border-slate-700/40">
                <div className={`text-lg font-bold ${kpi.color}`}>{kpi.value}</div>
                <div className="text-slate-500 text-[8px] font-medium uppercase tracking-wider">{kpi.label}</div>
              </div>
            ))}
          </div>
        )}

        <ContactCard />
      </div>
    </div>
  );
}