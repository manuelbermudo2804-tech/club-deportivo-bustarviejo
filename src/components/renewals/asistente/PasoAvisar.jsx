import React, { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { puedeRenovar } from "@/lib/renovacionAbierta";
import PasoCard from "./PasoCard";
import { jugadoresPorAvisar } from "./asistenteUtils";

export default function PasoAvisar({ cfg, players, listo }) {
  const queryClient = useQueryClient();
  const [enviando, setEnviando] = useState(false);
  const porAvisar = jugadoresPorAvisar(cfg, players);
  const yaPueden = players.filter((p) => puedeRenovar(cfg, p));

  const avisar = async () => {
    setEnviando(true);
    try {
      const res = await base44.functions.invoke("prepareRenewals", {});
      const data = res?.data || {};
      if (data.error) throw new Error(data.error);
      toast.success(`Listo: ${data.updatedPlayers || 0} jugadores avisados (${data.familiesNotified || 0} familias)`);
      await queryClient.invalidateQueries({ queryKey: ["allPlayers"] });
    } catch (e) {
      toast.error(e?.response?.data?.error || e?.message || "No se pudo avisar a las familias.");
    }
    setEnviando(false);
  };

  return (
    <PasoCard numero={4} titulo="Avisar a las familias" ok={listo && porAvisar.length === 0 && yaPueden.length > 0}>
      <p>Pendientes de aviso: <strong>{porAvisar.length}</strong> jugador(es){porAvisar.length > 0 && porAvisar.length <= 5 && `: ${porAvisar.map((p) => p.nombre).join(", ")}`}.</p>
      <p>Ya pueden renovar desde su app: <strong>{yaPueden.length}</strong>{yaPueden.length > 0 && yaPueden.length <= 5 && ` (${yaPueden.map((p) => p.nombre).join(", ")})`}.</p>
      {!listo && <p className="text-amber-700">Completa los pasos anteriores para poder avisar.</p>}
      <Button onClick={avisar} disabled={!listo || enviando || porAvisar.length === 0} className="bg-emerald-600 hover:bg-emerald-700">
        {enviando && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Avisar ahora (aviso en la app + email)
      </Button>
      <p className="text-xs text-slate-500">Cada familia se avisa una sola vez. Si después abres otro equipo, vuelve a pulsar: solo se avisa a los nuevos.</p>
    </PasoCard>
  );
}