import React, { useState, useEffect, useMemo } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { Users, Bell, CreditCard, Clock, Clover, Heart, Share2, Sparkles, ArrowRight } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

import SocialLinks from "../components/SocialLinks";
import AlertCenter from "../components/dashboard/AlertCenter";
import useReconocimientos from "@/hooks/useReconocimientos";
import ContactCard from "../components/ContactCard";
import RenewalStatusWidget from "../components/renewals/RenewalStatusWidget";
import ClassificationsAndMatchesBanner from "../components/dashboard/ClassificationsAndMatchesBanner";
import BirthdayBanner from "../components/birthday/BirthdayBanner";
import DashboardButtonSelector from "../components/dashboard/DashboardButtonSelector";
import ShareFormButton from "../components/players/ShareFormButton";
import { ALL_PARENT_BUTTONS, DEFAULT_PARENT_BUTTONS, MIN_BUTTONS, MAX_BUTTONS } from "../components/dashboard/ParentDashboardButtons";
import { calculatePaymentStats } from "../components/payments/paymentHelpers";
import { buildWeekAgenda } from "../components/dashboard/miSemanaHelper";
import useSinEntrenamiento from "@/hooks/useSinEntrenamiento";
import DesktopDashboardHeader from "../components/dashboard/DesktopDashboardHeader";
import DashboardButtonCard from "../components/dashboard/DashboardButtonCard";
import MainSponsorBanner from "../components/sponsors/MainSponsorBanner";
import MainSponsorBadge from "../components/sponsors/MainSponsorBadge";
import PorraPromoBanner from "../components/porra/PorraPromoBanner";
import MemberCardAnnouncementBanner from "@/components/membership/MemberCardAnnouncementBanner";
import IncompleteDocsBanner from "../components/players/IncompleteDocsBanner";
import MercadilloBanner from "../components/market/MercadilloBanner";
import VoluntariadoBanner from "@/components/volunteer/VoluntariadoBanner";
import ConvocatoriaBlockBanner from "../components/payments/ConvocatoriaBlockBanner";
import HazteSocioBanner from "../components/membership/HazteSocioBanner";



import { useUnifiedNotifications } from "../components/notifications/useUnifiedNotifications";
import { puedeRenovar } from "@/lib/renovacionAbierta";



// Componente para compartir Fútbol Femenino (sin referidos)
function FemeninoShareBanner() {
  const femeninoLink = `${window.location.origin}/JoinFemenino`;
  
  const whatsappMessage = encodeURIComponent(`⚽👧 ¡BUSCAMOS JUGADORAS PARA EL EQUIPO DE FÚTBOL FEMENINO!

🌟 CD Bustarviejo abre sus puertas a nuevas jugadoras.

✅ Todas las edades bienvenidas
✅ No hace falta experiencia
✅ Ambiente familiar y seguro
✅ Entrenadores titulados
✅ ¡Nos lo pasamos genial!

👉 ¡Apúntate aquí!: ${femeninoLink}

¡Te esperamos en el campo! 💪`);

  const shareWhatsApp = () => {
    window.open(`https://wa.me/?text=${whatsappMessage}`, '_blank');
  };

  const copyLink = () => {
    navigator.clipboard.writeText(femeninoLink);
    toast.success("¡Enlace copiado!");
  };

  return (
    <div className="bg-gradient-to-r from-pink-500 via-fuchsia-500 to-purple-600 rounded-xl p-3 shadow-lg border border-pink-400">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 flex-1">
          <span className="text-lg">⚽👧</span>
          <p className="text-white font-bold text-sm">Comparte Fútbol Femenino</p>
        </div>
        <button
          onClick={shareWhatsApp}
          className="bg-green-500 hover:bg-green-600 text-white font-bold py-2 px-3 rounded-lg transition-all hover:scale-105 active:scale-95 flex items-center gap-1 flex-shrink-0"
        >
          <Share2 className="w-4 h-4" />
          <span className="text-xs hidden sm:inline">WhatsApp</span>
        </button>
      </div>
    </div>
  );
}

export default function ParentDashboard() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [user, setUser] = useState(null);
  const [myPlayersSports, setMyPlayersSports] = useState([]);
  const [onlyComplementary, setOnlyComplementary] = useState(false);
  const { notifications } = useUnifiedNotifications(user);

  const { data: campusSettings } = useQuery({
    queryKey: ["campusPreferenteBanner2027"],
    queryFn: async () => {
      const configs = await base44.entities.CampusSettings.filter({ temporada: "2027", activo: true });
      return configs?.[0] || null;
    },
    staleTime: 60000,
    refetchOnWindowFocus: true,
    enabled: !!user,
  });


  useEffect(() => {
    const fetchUser = async () => {
      try {
        const currentUser = await base44.auth.me();
        setUser(currentUser);
      } catch (error) {
        console.error("[ParentDashboard] Auth error:", error);
        // Si falla auth, forzar logout y redirección
        base44.auth.logout('https://app.cdbustarviejo.com');
      }
    };
    fetchUser();
  }, []);

  // CARGAR SOLO MIS JUGADORES - No todo el club
  const { data: allPlayers = [], isLoading: playersLoading } = useQuery({
    queryKey: ['myPlayers', user?.email],
    queryFn: async () => {
      if (!user?.email) return [];
      const [byPadre, byTutor2] = await Promise.all([
        base44.entities.Player.filter({ email_padre: user.email }).catch(() => []),
        base44.entities.Player.filter({ email_tutor_2: user.email }).catch(() => []),
      ]);
      const map = new Map();
      [...byPadre, ...byTutor2].forEach(p => map.set(p.id, p));
      return Array.from(map.values());
    },
    staleTime: 300000,
    retry: 2,
    enabled: !!user,
  });

  // Cargar SeasonConfig - solo la activa
  const { data: seasonConfigs = [] } = useQuery({
    queryKey: ['activeSeasonConfig'],
    queryFn: () => base44.entities.SeasonConfig.filter({ activa: true }),
    staleTime: 600000,
    refetchOnWindowFocus: false,
    refetchOnMount: false,
    enabled: !!user,
  });

  // Detectar si solo tiene actividades complementarias
  const { data: categoryConfigs = [] } = useQuery({
    queryKey: ['categoryConfigs-complementary'],
    queryFn: () => base44.entities.CategoryConfig.filter({ activa: true }),
    staleTime: 600000,
    enabled: !!user && allPlayers.length > 0,
  });

  useEffect(() => {
    if (allPlayers.length > 0 && categoryConfigs.length > 0) {
      const competitiveCats = new Set(categoryConfigs.filter(c => !c.es_actividad_complementaria).map(c => c.nombre));
      const playerCats = new Set(allPlayers.flatMap(p => [p.categoria_principal, p.deporte, ...(p.categorias || [])].filter(Boolean)));
      const hasCompetitive = [...playerCats].some(cat => competitiveCats.has(cat));
      setOnlyComplementary(!hasCompetitive);
    }
  }, [allPlayers, categoryConfigs]);

  // Ya vienen filtrados de la query — solo separar activos/inactivos
  const players = allPlayers.filter(p => p.activo === true);

  // Jugadores inactivos pendientes de renovar
  const activeSeasonLocal = seasonConfigs?.[0] || null;
  const pendingInactivePlayers = allPlayers.filter(p => 
    p.activo === false && puedeRenovar(activeSeasonLocal, p)
  );
  
  // Debug logs removed to reduce excessive re-renders

  const playerIds = useMemo(() => players.map(p => p.id), [players]);

  const { data: payments = [] } = useQuery({
    queryKey: ['myPayments', playerIds.join(',')],
    queryFn: async () => {
      if (!playerIds.length) return [];
      return base44.entities.Payment.filter({ jugador_id: { $in: playerIds }, is_deleted: { $ne: true } }, '-created_date');
    },
    staleTime: 60000,
    retry: 2,
    enabled: !!user && playerIds.length > 0,
  });

  // Alias para compatibilidad
  const allPayments = payments;

  const playerCategories = useMemo(() => 
    [...new Set(players.flatMap(p => [p.categoria_principal, p.deporte, ...(Array.isArray(p.categorias) ? p.categorias : [])]).filter(Boolean))],
    [players]
  );

  const { data: callups = [] } = useQuery({
    queryKey: ['myCallups', playerCategories.join(',')],
    queryFn: async () => {
      if (!playerCategories.length) return [];
      const today = new Date().toISOString().split('T')[0];
      const results = await Promise.all(
        playerCategories.map(cat => base44.entities.Convocatoria.filter({ categoria: cat, publicada: true }, '-fecha_partido', 10).catch(() => []))
      );
      const map = new Map();
      results.flat().forEach(c => map.set(c.id, c));
      return Array.from(map.values()).filter(c => c.fecha_partido >= today && !c.cerrada);
    },
    staleTime: 30000,
    retry: 2,
    enabled: !!user && playerCategories.length > 0,
  });

  // Horarios de entrenamiento de las categorías de mis jugadores (para "Mi Semana")
  const { data: trainingSchedules = [] } = useQuery({
    queryKey: ['myTrainingSchedules', playerCategories.join(',')],
    queryFn: async () => {
      if (!playerCategories.length) return [];
      const results = await Promise.all(
        playerCategories.map(cat => base44.entities.TrainingSchedule.filter({ categoria: cat, activo: true }).catch(() => []))
      );
      const map = new Map();
      results.flat().forEach(s => map.set(s.id, s));
      return Array.from(map.values());
    },
    staleTime: 600000,
    enabled: !!user && playerCategories.length > 0,
  });

  // Chat counts now come from ChatUnreadProvider via useUnifiedNotifications — no need to load conversations here

  const { data: customPaymentPlans = [] } = useQuery({
    queryKey: ['myCustomPaymentPlans', playerIds.join(',')],
    queryFn: async () => {
      if (!playerIds.length) return [];
      const results = await Promise.all(
        playerIds.map(id => base44.entities.CustomPaymentPlan.filter({ jugador_id: id }).catch(() => []))
      );
      return results.flat();
    },
    staleTime: 300000,
    enabled: !!user && playerIds.length > 0,
  });

  // Cargar configuración de botones del usuario - con cache en localStorage
  const parentLocalStorageKey = user?.email ? `dashboard_buttons_parent_${user.email}` : null;

  const { data: buttonConfigs = [] } = useQuery({
    queryKey: ['dashboardButtonConfig', user?.email],
    queryFn: async () => {
      const configs = await base44.entities.DashboardButtonConfig.filter({ 
        user_email: user?.email,
        panel_type: "parent"
      });
      if (configs[0]?.selected_buttons && parentLocalStorageKey) {
        try { localStorage.setItem(parentLocalStorageKey, JSON.stringify(configs[0].selected_buttons)); } catch(e) {}
      }
      return configs;
    },
    staleTime: 600000,
    enabled: !!user,
  });

  const userButtonConfig = buttonConfigs[0];

  const cachedParentButtonIds = useMemo(() => {
    if (!parentLocalStorageKey) return null;
    try {
      const cached = localStorage.getItem(parentLocalStorageKey);
      return cached ? JSON.parse(cached) : null;
    } catch(e) { return null; }
  }, [parentLocalStorageKey]);

  // Mutation para guardar configuración
  const saveButtonConfigMutation = useMutation({
    mutationFn: async (newSelectedIds) => {
      if (parentLocalStorageKey) {
        try { localStorage.setItem(parentLocalStorageKey, JSON.stringify(newSelectedIds)); } catch(e) {}
      }
      if (userButtonConfig) {
        return await base44.entities.DashboardButtonConfig.update(userButtonConfig.id, {
          selected_buttons: newSelectedIds
        });
      } else {
        return await base44.entities.DashboardButtonConfig.create({
          user_email: user?.email,
          panel_type: "parent",
          selected_buttons: newSelectedIds
        });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['dashboardButtonConfig'] });
    },
  });

  // Surveys - solo activas y con filtro server-side
  const { data: allSurveys = [] } = useQuery({
    queryKey: ['activeSurveys'],
    queryFn: () => base44.entities.Survey.filter({ activa: true }, '-created_date', 10),
    staleTime: 600000,
    refetchOnWindowFocus: false,
    enabled: !!user && players.length > 0,
  });

  const { data: surveyResponses = [] } = useQuery({
    queryKey: ['mySurveyResponses', user?.email, allSurveys.map(s => s.id).join(',')],
    queryFn: async () => Promise.all(allSurveys.map(async (survey) => {
      const result = await base44.functions.invoke("surveyResponseSecure", {
        action: "has_responded",
        survey_id: survey.id
      });
      const status = result?.data || result || {};
      return status.hasResponded ? { survey_id: survey.id } : null;
    })).then(items => items.filter(Boolean)),
    staleTime: 600000,
    refetchOnWindowFocus: false,
    enabled: !!user && allSurveys.length > 0,
  });

  // Documents - solo publicados con firma requerida
  const { data: allDocuments = [] } = useQuery({
    queryKey: ['pendingDocuments'],
    queryFn: () => base44.entities.Document.filter({ publicado: true, requiere_firma: true }, '-created_date', 20),
    staleTime: 600000,
    refetchOnWindowFocus: false,
    enabled: !!user && players.length > 0,
  });

  // Los jugadores ya están filtrados arriba
  const myPlayers = players;
  const { byJugador: rmPorJugador } = useReconocimientos(myPlayers.length > 0);
  const citasRMPendientes = myPlayers.filter((p) => {
    const rm = rmPorJugador?.[p.id];
    return [rm?.cita_pdf_uri, rm?.hora_cita_pdf_uri].some((uri) => uri && !localStorage.getItem(`rm_cita_vista_${uri}`));
  }).length;
  const rmNuevos = myPlayers.flatMap((p) => {
    const rm = rmPorJugador?.[p.id];
    const n = p.nombre?.split(" ")[0];
    const out = [];
    if (rm?.cita_pdf_uri && !localStorage.getItem(`rm_cita_vista_${rm.cita_pdf_uri}`)) out.push(`hoja de reconocimiento de ${n}`);
    if (rm?.hora_cita_pdf_uri && !localStorage.getItem(`rm_cita_vista_${rm.hora_cita_pdf_uri}`)) out.push(`hora de la cita de ${n}`);
    return out;
  });
  const rmVencen = myPlayers.map((p) => {
    const f = rmPorJugador?.[p.id]?.fecha_vencimiento;
    return f ? { nombre: p.nombre?.split(" ")[0], dias: Math.ceil((new Date(f) - new Date()) / 86400000) } : null;
  }).filter((x) => x && x.dias <= 30);

  // Debug log removed

  useEffect(() => {
    if (user && myPlayers.length > 0) {
      setMyPlayersSports([...new Set(myPlayers.map(p => p.deporte))]);
    }
  }, [user?.email, myPlayers.length]);

  const activeSurveys = (allSurveys && user && myPlayersSports.length > 0) ? allSurveys.filter(s => {
    if (!s.activa || new Date(s.fecha_fin) < new Date()) return false;
    const alreadyResponded = surveyResponses.some(r => r.survey_id === s.id);
    if (alreadyResponded) return false;
    if (s.destinatarios === "Todos") return true;
    return myPlayersSports.includes(s.destinatarios);
  }) : [];

  // Chat counts now come from unified notifications (Layout level)
  const hasActiveAdminChat = notifications?.hasActiveAdminConversation || false;

  let pendingCallups = 0;
  if (myPlayers.length > 0 && callups.length > 0) {
    callups.forEach(callup => {
      callup.jugadores_convocados?.forEach(jugador => {
        const isMyPlayer = myPlayers.some(p => p.id === jugador.jugador_id);
        if (isMyPlayer && jugador.confirmacion === "pendiente") {
          pendingCallups++;
        }
      });
    });
  }

  const activeSeason = seasonConfigs?.[0] || null;
  const loteriaVisible = activeSeason?.loteria_navidad_abierta === true;

  // Calcular firmas de federación pendientes
  const calcularEdad = (fechaNac) => {
    if (!fechaNac) return null;
    const hoy = new Date();
    const nacimiento = new Date(fechaNac);
    let edad = hoy.getFullYear() - nacimiento.getFullYear();
    const m = hoy.getMonth() - nacimiento.getMonth();
    if (m < 0 || (m === 0 && hoy.getDate() < nacimiento.getDate())) edad--;
    return edad;
  };

  // Calcular firmas de federación pendientes
  const pendingFederationSignatures = myPlayers.reduce((count, player) => {
    const hasEnlaceJugador = !!player.enlace_firma_jugador;
    const hasEnlaceTutor = !!player.enlace_firma_tutor;
    const firmaJugadorOk = player.firma_jugador_completada === true;
    const firmaTutorOk = player.firma_tutor_completada === true;
    const esMayorDeEdad = calcularEdad(player.fecha_nacimiento) >= 18;
    
    if (hasEnlaceJugador && !firmaJugadorOk) count++;
    if (hasEnlaceTutor && !firmaTutorOk && !esMayorDeEdad) count++;
    return count;
  }, 0);

  // Agenda de "Mi Semana" (entrenos + partidos + choques entre hermanos)
  const diasSinEntreno = useSinEntrenamiento();
  const weekAgenda = useMemo(
    () => buildWeekAgenda(myPlayers, trainingSchedules, callups, diasSinEntreno),
    [myPlayers, trainingSchedules, callups, diasSinEntreno]
  );

  // Determinar qué botones mostrar según configuración del usuario (BD > localStorage > default)
  const selectedButtonIds = userButtonConfig?.selected_buttons || cachedParentButtonIds || DEFAULT_PARENT_BUTTONS;

  // Filtrar botones disponibles (excluir condicionales y competición si solo complementarias)
  const availableButtons = ALL_PARENT_BUTTONS.filter(button => {
    if (button.conditional) {
      if (button.conditionKey === "loteriaVisible") return loteriaVisible;
      return false;
    }
    if (button.competitionOnly && onlyComplementary) return false;
    return true;
  });

  // Obtener botones a mostrar en el orden seleccionado
  const displayButtons = selectedButtonIds
    .map(id => availableButtons.find(b => b.id === id))
    .filter(Boolean);

  // Calcular pagos pendientes para badges
  const { pendingPayments: pagosNoVencidos, overduePayments: pagosVencidosCount } = calculatePaymentStats(allPayments, myPlayers.map(p => p.id), customPaymentPlans);
  const pagosPendientesCount = pagosNoVencidos + pagosVencidosCount;

  // Añadir badges dinámicos
  const menuItems = displayButtons.map(item => {
    const updated = { ...item };
    
    if (item.id === "convocatorias" && pendingCallups > 0) {
      updated.badge = pendingCallups;
      updated.badgeLabel = "pendientes";
    }
    if (item.id === "firmas" && pendingFederationSignatures > 0) {
      updated.badge = pendingFederationSignatures;
      updated.badgeLabel = "pendientes";
    }
    if (item.id === "pagos" && pagosPendientesCount > 0) {
      updated.badge = pagosPendientesCount;
      updated.badgeLabel = "pendientes";
    }
    if (item.id === "jugadores" && myPlayers.length > 0) {
      updated.badge = myPlayers.length;
      updated.badgeLabel = "registrados";
    }
    
    return updated;
  });





  // Mostrar loading solo si no hay usuario todavía O si está cargando jugadores
  if (!user || playersLoading) {

    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-black">
        <div className="px-4 lg:px-8 py-6">
          <div className="flex items-center justify-center min-h-[200px]">
            <div className="text-center">
              <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-orange-600 border-r-transparent mb-3"></div>
              <p className="text-white text-sm">Cargando dashboard...</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Debug log removed

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-black">

      <div className="mx-auto w-full max-w-[1600px] px-3 sm:px-4 lg:px-8 2xl:px-10 py-4 lg:py-6 space-y-5 lg:space-y-6">
        {/* Móvil: botones rápidos */}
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

        {/* Desktop: header mejorado */}
        <DesktopDashboardHeader
          user={user}
          roleName={onlyComplementary ? "Mis Actividades" : "Panel Familias"}
          roleEmoji={onlyComplementary ? "🏅" : "👨‍👩‍👧"}
          kpis={onlyComplementary ? [
            { icon: Users, label: "Inscritos", value: myPlayers.length, color: "from-blue-600 to-blue-700" },
            { icon: CreditCard, label: "Pagos pendientes", value: pagosPendientesCount, color: "from-green-600 to-green-700", sub: pagosPendientesCount > 0 ? "por realizar" : null },
            { icon: Clock, label: "Próximas clases", value: "📅", color: "from-purple-600 to-purple-700" },
          ] : [
            { icon: Users, label: "Jugadores", value: myPlayers.length, color: "from-orange-600 to-orange-700" },
            { icon: CreditCard, label: "Pagos pendientes", value: pagosPendientesCount, color: "from-green-600 to-green-700", sub: pagosPendientesCount > 0 ? "por realizar" : null },
            { icon: Bell, label: "Convocatorias", value: pendingCallups, color: "from-yellow-600 to-yellow-700", sub: pendingCallups > 0 ? "por confirmar" : null },
          ]}
        />

        {/* Aviso renovaciones (aunque estén inactivos) */}
        {!playersLoading && activeSeason?.permitir_renovaciones && pendingInactivePlayers.length > 0 && (
          <Card className="border-2 border-green-200 bg-gradient-to-r from-green-50 to-emerald-50 shadow-lg">
            <CardContent className="pt-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-green-100 rounded-xl flex items-center justify-center">
                    <Clock className="w-5 h-5 text-green-600" />
                  </div>
                  <div>
                    <p className="font-bold text-green-900">Es hora de renovar tu plaza</p>
                    <p className="text-xs text-green-800">Tienes {pendingInactivePlayers.length} jugador(es) pendientes de renovar</p>
                  </div>
                </div>
                <Button asChild className="bg-green-600 hover:bg-green-700 text-white">
                  <Link to={createPageUrl('ParentPlayers')}>Renovar ahora</Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Widget de estado de renovaciones REMOVIDO - solo mostrar si hay jugadores pendientes activos */}
        {!playersLoading && activeSeason?.permitir_renovaciones && myPlayers.length > 0 && myPlayers.some(p => puedeRenovar(activeSeason, p)) && (
          <RenewalStatusWidget 
            players={myPlayers} 
            payments={payments}
            seasonConfig={activeSeason}

          />
        )}

        {/* Cumpleaños de mis jugadores */}
        {!playersLoading && myPlayers.length > 0 && (
          <BirthdayBanner players={myPlayers} myPlayerIds={myPlayers.map(p => p.id)} mode="parent" />
        )}



        {/* Banner dividido: Clasificaciones (izq) + Próximo Partido (der)
            Solo se muestra si AL MENOS uno de los hijos juega en una categoría
            que compite en liga (campo compite_en_liga en CategoryConfig).
            Si aún no se ha cargado la config de categorías, mostrarlo por defecto. */}
        {!playersLoading && myPlayers.length > 0 && !onlyComplementary && (() => {
          if (categoryConfigs.length === 0) {
            return <ClassificationsAndMatchesBanner userEmail={user?.email} myPlayers={myPlayers} />;
          }
          const competeCats = new Set(
            categoryConfigs.filter(c => c.compite_en_liga === true).map(c => c.nombre)
          );
          const someCompetes = myPlayers.some(p => 
            competeCats.has(p.categoria_principal) || 
            competeCats.has(p.deporte) ||
            (p.categorias || []).some(cat => competeCats.has(cat))
          );
          return someCompetes ? <ClassificationsAndMatchesBanner userEmail={user?.email} myPlayers={myPlayers} /> : null;
        })()}




        {/* Aviso de cuota vencida y riesgo de no ser convocado */}
        {!playersLoading && myPlayers.length > 0 && (
          <ConvocatoriaBlockBanner players={myPlayers} />
        )}

        {/* Banner de documentos incompletos — se oculta solo cuando todo esté subido */}
        {!playersLoading && myPlayers.length > 0 && (
          <IncompleteDocsBanner players={myPlayers} />
        )}

        {/* ÚNICO CENTRO DE ALERTAS CONSOLIDADO - SIEMPRE VISIBLE */}
        <AlertCenter 
            pendingCallups={notifications?.pendingCallups || pendingCallups}
            pendingDocuments={allDocuments.length > 0 ? allDocuments.filter(d => {
              if (!d.publicado || !d.requiere_firma) return false;
              const isRelevant = d.tipo_destinatario === "individual" 
                ? myPlayers.some(p => d.jugadores_destino?.includes(p.id))
                : (d.categoria_destino === "Todos" || myPlayers.some(p => p.deporte === d.categoria_destino));
              if (!isRelevant) return false;
              return myPlayers.some(player => {
                const isRelevantForPlayer = d.tipo_destinatario === "individual" 
                  ? d.jugadores_destino?.includes(player.id)
                  : (d.categoria_destino === "Todos" || player.deporte === d.categoria_destino);
                if (!isRelevantForPlayer) return false;
                const firma = d.firmas?.find(f => f.jugador_id === player.id);
                return firma && !firma.firmado && !firma.confirmado_firma_externa;
              });
            }).length : 0}
            pendingPayments={pagosPendientesCount}
            paymentsInReview={allPayments.filter(p => players.some(pl => pl.id === p.jugador_id) && p.estado === "En revisión" && p.is_deleted !== true).length}
            overduePayments={0}
            pendingSurveys={activeSurveys.length}
            pendingSignatures={notifications?.pendingSignatures || pendingFederationSignatures}
            pendingCitasRM={citasRMPendientes}
            rmNuevos={rmNuevos}
            rmVencen={rmVencen}
            upcomingEvents={0}
            newGalleryPhotos={0}
            hasActiveAdminChat={notifications?.hasActiveAdminConversation || hasActiveAdminChat}
            unreadCoordinatorMessages={notifications?.unreadCoordinatorMessages || 0}
            unreadCoachMessages={notifications?.unreadCoachMessages || 0}
            unreadPrivateMessages={notifications?.unreadPrivateMessages || 0}
            unreadAdminMessages={notifications?.unreadAdminMessages || 0}
            isAdmin={false}
            isCoach={false}
            isParent={true}
            userEmail={user?.email}
            userSports={myPlayersSports}
            weekAgenda={weekAgenda}

          />

        {/* Banner promocional Porra Mundial 2026 */}
        <PorraPromoBanner />
        <MemberCardAnnouncementBanner />

        {/* Acceso preferente Campus 2027: banner compacto junto al resto de avisos */}
        {players.length > 0 && campusSettings?.campana_preferente_activa === true && (
          <Link to="/CampusPreferente" className="block">
            <div className="flex items-center gap-3 rounded-xl border border-orange-300/70 bg-gradient-to-r from-orange-600 to-amber-500 px-3 py-2.5 text-white shadow-md transition hover:brightness-105 active:scale-[.99]">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/15 text-xl">⚽</span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-extrabold leading-tight">{campusSettings.campana_banner_titulo || "Inscripción preferente · Campus 2027"}</p>
                <p className="mt-0.5 text-xs leading-snug text-orange-50">{campusSettings.campana_banner_texto || "Ya puedes consultar la información y acceder a la inscripción preferente."}</p>
              </div>
              <ArrowRight className="h-5 w-5 shrink-0" />
            </div>
          </Link>
        )}

        {/* Aviso fino de oportunidades de voluntariado abiertas */}
        <VoluntariadoBanner user={user} />

        {/* Banner de novedades del Mercadillo (solo si hay anuncios nuevos) */}
        <MercadilloBanner />

        {/* HAZTE SOCIO BANNER (cambia por completo si el programa de referidos está activo) */}
        <HazteSocioBanner seasonConfig={activeSeason} />

        {/* BANNER FÚTBOL FEMENINO - COMPARTIR POR WHATSAPP (solo para familias de fútbol) */}
        {/* El bonus femenino está retirado; no se muestra ningún banner asociado a incentivos. */}


        {/* Botón de configuración de dashboard */}
        <div className="flex justify-end">
          <DashboardButtonSelector
            allButtons={availableButtons}
            selectedButtonIds={selectedButtonIds}
            onSave={(newConfig) => saveButtonConfigMutation.mutate(newConfig)}
            minButtons={MIN_BUTTONS}
            maxButtons={MAX_BUTTONS}
            defaultButtons={DEFAULT_PARENT_BUTTONS}
            panelName="Panel Familias"
          />
        </div>





        <div className="grid grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2 lg:gap-4 stagger-animation">
          {menuItems.map((item, index) => (
            <DashboardButtonCard
              key={index}
              item={item}
              isExternal={item.url?.startsWith('http')}
              pulse={item.id === "jugadores" && myPlayers.length === 0}
            />
          ))}
        </div>

        {/* Stats footer - solo móvil */}
        {!playersLoading && (
          <div className="lg:hidden bg-slate-800/90 backdrop-blur-sm rounded-2xl p-3 shadow-lg border border-slate-700/60">
            <div className="grid grid-cols-3 gap-3">
              <div className="text-center bg-slate-700/30 rounded-xl py-2">
                <div className="text-xl font-bold text-orange-400">{myPlayers.length}</div>
                <div className="text-slate-500 text-[9px] font-medium uppercase tracking-wider">Jugadores</div>
              </div>
              <div className="text-center bg-slate-700/30 rounded-xl py-2">
                <div className="text-xl font-bold text-red-400">{pagosPendientesCount}</div>
                <div className="text-slate-500 text-[9px] font-medium uppercase tracking-wider">Pagos</div>
              </div>
              <div className="text-center bg-slate-700/30 rounded-xl py-2">
                <div className="text-xl font-bold text-yellow-400">{pendingCallups}</div>
                <div className="text-slate-500 text-[9px] font-medium uppercase tracking-wider">Convocatorias</div>
              </div>
            </div>
          </div>
        )}

        <ContactCard />
      </div>
    </div>
  );
}