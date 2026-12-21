import React, { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Send, Loader2 } from "lucide-react";
import { toast } from "sonner";

// Envío del carnet digital a los socios externos pagados que todavía no lo han recibido.
export default function CarnetEnvioPanel({ carnetPublicoActivo, onSent }) {
  const [pendientes, setPendientes] = useState(null);
  const [sending, setSending] = useState(false);

  const load = async () => {
    const { data } = await base44.functions.invoke("publicMemberCard", { action: "sendPendingCarnets", dryRun: true });
    setPendientes(data?.pendientes || []);
  };

  useEffect(() => { load(); }, []);

  const enviar = async () => {
    if (!carnetPublicoActivo) {
      toast.error("Activa antes el Carnet público en Gestión de temporada: si no, el enlace del correo no funcionará.");
      return;
    }
    if (!window.confirm(`Se enviará el carnet digital por correo a ${pendientes.length} socios externos. ¿Continuar?`)) return;
    setSending(true);
    const { data } = await base44.functions.invoke("publicMemberCard", { action: "sendPendingCarnets" });
    setSending(false);
    if (data?.fallidos?.length) {
      toast.warning(`Enviados ${data.enviados}. Fallaron ${data.fallidos.length}: ${data.fallidos.map(f => f.nombre).join(", ")}`);
    } else {
      toast.success(`Carnet enviado a ${data?.enviados || 0} socios externos`);
    }
    await load();
    onSent?.();
  };

  if (!pendientes?.length) return null;

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-orange-200 bg-orange-50 p-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <p className="font-semibold text-orange-900">🎫 {pendientes.length} socios externos aún no han recibido su carnet digital</p>
        <p className="text-sm text-orange-800">
          {carnetPublicoActivo
            ? "Cada socio recibe un correo con su enlace personal, aunque varios compartan el mismo correo."
            : "El Carnet público está desactivado en Gestión de temporada. Actívalo antes de enviar."}
        </p>
      </div>
      <Button onClick={enviar} disabled={sending} className="bg-orange-600 hover:bg-orange-700 shrink-0">
        {sending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
        Enviar carnets pendientes
      </Button>
    </div>
  );
}