import React, { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { ArrowRight, ContactRound, X, ShieldCheck } from "lucide-react";

// Se activa expresamente cuando el club confirme que la campaña de lotería ha terminado.
const ENABLED = true;
const CAMPAIGN_DAYS = 10;

export default function MemberCardAnnouncementBanner() {
  const [dismissed, setDismissed] = useState(false);
  const { data, isLoading } = useQuery({
    queryKey: ["postLotteryMemberCardAnnouncement"],
    enabled: ENABLED,
    staleTime: 300000,
    queryFn: async () => {
      const user = await base44.auth.me();
      if (!user?.email) return null;
      const [configs, members] = await Promise.all([
        base44.entities.SeasonConfig.filter({ activa: true }),
        base44.entities.ClubMember.filter({ email: user.email, estado_pago: "Pagado" }),
      ]);
      const season = configs?.[0];
      const member = (members || []).find(item => item.stripe_test_mode !== true);
      if (!season || season.programa_socios_activo !== true || season.loteria_navidad_abierta !== false || !member) return null;
      return { email: user.email, season: season.temporada };
    },
  });

  const storageKey = data?.email ? `cdb_member_card_announcement_${data.email}_${data.season}` : null;
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!storageKey || !data) return;
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) || "null");
      if (saved?.dismissed) return;
      const now = Date.now();
      const firstSeen = saved?.firstSeen || now;
      if (!saved?.firstSeen) localStorage.setItem(storageKey, JSON.stringify({ firstSeen }));
      setVisible(now - firstSeen < CAMPAIGN_DAYS * 86400000);
    } catch {
      setVisible(true);
    }
  }, [storageKey, data]);

  const dismiss = () => {
    if (storageKey) {
      try {
        const saved = JSON.parse(localStorage.getItem(storageKey) || "null");
        localStorage.setItem(storageKey, JSON.stringify({ ...(saved || {}), dismissed: true }));
      } catch {}
    }
    setDismissed(true);
    setVisible(false);
  };

  if (!ENABLED || isLoading || !data || !visible || dismissed) return null;

  return (
    <div className="relative isolate flex items-center gap-4 overflow-hidden rounded-2xl border border-orange-200 bg-gradient-to-r from-white via-orange-50 to-white p-4 shadow-md shadow-slate-900/5 sm:p-5">
      <div className="pointer-events-none absolute -right-8 -top-12 h-36 w-36 rounded-full bg-orange-200/50 blur-2xl" />
      <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-orange-100 bg-white p-1.5 shadow-sm">
        <img src="https://qtrypzzcjebvfcihiynt.supabase.co/storage/v1/object/public/base44-prod/public/6911b8e453ca3ac01fb134d6/e3f0a8e26_logo_cd_bustarviejo_mediano.jpg" alt="Escudo CD Bustarviejo" className="h-full w-full object-contain" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="mb-1 inline-flex items-center gap-1.5 rounded-full border border-orange-200 bg-white px-2.5 py-1 text-[9px] font-black uppercase tracking-[0.16em] text-orange-800"><ShieldCheck className="h-3 w-3" /> Exclusivo para socios</div>
        <p className="text-base font-black leading-tight text-slate-900 sm:text-lg">¡Tu carnet digital ya está aquí!</p>
        <p className="mt-1 text-xs leading-relaxed text-slate-600 sm:text-sm">Llévalo siempre contigo y presume de formar parte del CD Bustarviejo. Tus ventajas como socio, ahora en tu móvil.</p>
        <Link to="/MemberCardDisplay" className="mt-3 inline-flex items-center gap-2 rounded-xl bg-orange-600 px-4 py-2 text-xs font-black text-white shadow-md shadow-orange-600/20 transition hover:bg-orange-700 hover:scale-[1.02]">
          Abrir mi carnet <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
      <button type="button" onClick={dismiss} aria-label="Cerrar aviso del carnet" className="absolute right-2 top-2 rounded-full p-1 text-slate-400 transition hover:bg-orange-100 hover:text-slate-800">
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
