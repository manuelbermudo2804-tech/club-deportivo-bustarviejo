import React, { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { ArrowRight, ContactRound, X } from "lucide-react";

// Se activa expresamente cuando el club confirme que la campaña de lotería ha terminado.
const ENABLED = false;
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
    <div className="relative flex items-center gap-3 rounded-xl border border-amber-300 bg-gradient-to-r from-amber-50 to-yellow-50 p-3 shadow-sm">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-800">
        <ContactRound className="h-5 w-5" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold text-slate-900">Tu carnet de socio ya está disponible</p>
        <p className="mt-0.5 text-xs text-slate-600">Llévalo contigo y disfruta de las ventajas para socios en eventos y actividades del club.</p>
        <Link to="/MemberCardDisplay" className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-amber-800 hover:text-amber-950">
          Ver mi carnet <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
      <button type="button" onClick={dismiss} aria-label="Cerrar aviso del carnet" className="absolute right-2 top-2 rounded-full p-1 text-slate-500 hover:bg-amber-100 hover:text-slate-800">
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
