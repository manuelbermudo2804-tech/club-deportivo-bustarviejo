import React, { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Mail, FlaskConical, Loader2 } from "lucide-react";

export default function BoletinSociosExternos({ titulo, cuerpo }) {
  const [total, setTotal] = useState(null);
  const [loading, setLoading] = useState(null);
  const [resultado, setResultado] = useState("");

  const call = (modo) => base44.functions.invoke("boletinSociosExternos", { modo, titulo: titulo || "Boletín del club", cuerpo });

  useEffect(() => {
    if (!cuerpo || total !== null) return;
    call("contar").then((r) => setTotal(r.data.total)).catch(() => setTotal(0));
  }, [cuerpo]);

  const enviar = async (modo) => {
    if (modo === "enviar" && !confirm(`¿Enviar el boletín por correo a ${total} socios externos?`)) return;
    setLoading(modo);
    setResultado("");
    try {
      const { data } = await call(modo);
      setResultado(modo === "prueba"
        ? "Prueba enviada a tu correo. Revísala antes de mandarla a todos."
        : `Enviado a ${data.enviados} socios.${data.fallidos.length ? ` Fallaron ${data.fallidos.length}: ${data.fallidos.map((f) => f.email).join(", ")}` : ""}`);
    } catch (e) {
      setResultado(`Error: ${e.response?.data?.error || e.message}`);
    } finally {
      setLoading(null);
    }
  };

  return (
    <div className="rounded-xl border border-orange-200 bg-orange-50 p-4 space-y-3">
      <div>
        <p className="font-semibold text-slate-800">Correo a socios externos</p>
        <p className="text-sm text-slate-600">
          Socios sin app que solo se enteran por correo{total !== null ? `: ${total} destinatarios` : ""}.
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={() => enviar("prueba")} disabled={!cuerpo || !!loading} className="gap-2">
          {loading === "prueba" ? <Loader2 className="h-4 w-4 animate-spin" /> : <FlaskConical className="h-4 w-4" />}
          Enviar prueba a mi correo
        </Button>
        <Button onClick={() => enviar("enviar")} disabled={!cuerpo || !total || !!loading} className="gap-2 bg-orange-600 hover:bg-orange-700">
          {loading === "enviar" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />}
          Enviar a socios externos
        </Button>
      </div>
      {resultado && <p className="text-sm text-slate-700">{resultado}</p>}
    </div>
  );
}