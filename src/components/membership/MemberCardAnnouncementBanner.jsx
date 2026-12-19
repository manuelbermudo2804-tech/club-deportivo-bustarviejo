import React, { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { ArrowRight, ContactRound, X, Sparkles, ShieldCheck } from "lucide-react";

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
    <div className="relative isolate overflow-hidden flex items-center gap-4 rounded-2xl border border-amber-300/80 bg-gradient-to-br from-slate-950 via-slate-900 to-amber-950 p-4 shadow-xl shadow-amber-900/15 sm:p-5"><div className="pointer-events-none absolute -right-8 -top-12 h-36 w-36 rounded-full bg-amber-400/20 blur-2xl" />
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-800">
        <ContactRound className="h-5 w-5" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="mb-1 inline-flex items-center gap-1.5 rounded-full border border-emerald-300/30 bg-emerald-400/10 px-2 py-0.5 text-[9px] font-black uppercase tracking-[0.18em] text-emerald-200"><ShieldCheck className="h-3 w-3" /> Exclusivo para socios</div><p className="text-base font-black leading-tight text-white sm:text-lg">¡Tu carnet digital ya está aquí!</p>
        <p className="mt-1 text-xs leading-relaxed text-slate-300 sm:text-sm">Llévalo siempre contigo y presume de formar parte del CD Bustarviejo. Tus ventajas como socio, ahora en tu móvil.</p>
        <Link to="/MemberCardDisplay" className="mt-3 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-300 to-orange-400 px-4 py-2 text-xs font-black text-slate-950 shadow-lg shadow-amber-500/20 transition hover:scale-[1.02]">
          Abrir mi carnet <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
      <button type="button" onClick={dismiss} aria-label="Cerrar aviso del carnet" className="absolute right-2 top-2 rounded-full p-1 text-slate-400 transition hover:bg-white/10 hover:text-white">
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
