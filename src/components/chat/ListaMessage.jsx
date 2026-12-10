import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { X, Plus, Lock, Unlock, Loader2 } from "lucide-react";
import { toast } from "sonner";

// Lista de apuntados dentro del chat: numerada, cada uno se añade con un toque
export default function ListaMessage({ lista, messageId, userEmail, isCreator, isAdmin, onChanged }) {
  const [nombre, setNombre] = useState("");
  const [busy, setBusy] = useState(false);
  if (!lista) return null;
  const apuntados = lista.apuntados || [];
  const puedeGestionar = isCreator || isAdmin;

  const call = async (payload, ok) => {
    setBusy(true);
    try {
      const res = await base44.functions.invoke("chatMessageInteract", { messageId, ...payload });
      if (res.data?.error) throw new Error(res.data.error);
      if (ok) toast.success(ok);
      onChanged?.();
      return true;
    } catch (e) {
      toast.error(e?.response?.data?.error || e.message || "No se pudo guardar");
      return false;
    } finally {
      setBusy(false);
    }
  };

  const apuntar = async () => {
    if (!nombre.trim()) return;
    if (await call({ action: "lista_add", nombre: nombre.trim() }, "¡Apuntado!")) setNombre("");
  };

  return (
    <div className="mt-1 bg-white rounded-2xl p-3 border-2 border-slate-200">
      <div className="flex items-start justify-between gap-2 mb-2">
        <p className="text-sm font-bold text-slate-900">📝 {lista.titulo}</p>
        {lista.cerrada && <span className="text-xs text-red-600 bg-red-100 px-2 py-0.5 rounded-full flex-shrink-0">Cerrada</span>}
      </div>

      {apuntados.length === 0 ? (
        <p className="text-sm text-slate-500 italic mb-2">Todavía no hay nadie apuntado</p>
      ) : (
        <ol className="space-y-1 mb-2">
          {apuntados.map((a, i) => (
            <li key={i} className="flex items-center gap-2 text-sm bg-slate-50 rounded-lg px-2 py-1.5">
              <span className="font-bold text-slate-500 w-6">{i + 1}.</span>
              <span className="flex-1 text-slate-900">{a.nombre}</span>
              {!lista.cerrada && (a.usuario_email === userEmail || puedeGestionar) && (
                <button disabled={busy} onClick={() => call({ action: "lista_remove", index: i }, "Quitado de la lista")} className="text-slate-400 hover:text-red-600" title="Quitar">
                  <X className="w-4 h-4" />
                </button>
              )}
            </li>
          ))}
        </ol>
      )}

      {!lista.cerrada && (
        <div className="flex gap-2">
          <Input value={nombre} onChange={(e) => setNombre(e.target.value)} onKeyDown={(e) => e.key === "Enter" && apuntar()} placeholder="Nombre de tu hijo/a" className="h-10" disabled={busy} />
          <Button onClick={apuntar} disabled={busy || !nombre.trim()} className="h-10 bg-green-600 hover:bg-green-700 flex-shrink-0">
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <><Plus className="w-4 h-4 mr-1" />Apuntar</>}
          </Button>
        </div>
      )}

      <div className="flex items-center justify-between mt-2 pt-2 border-t">
        <p className="text-xs text-slate-600">{apuntados.length} apuntado{apuntados.length !== 1 ? "s" : ""}</p>
        {puedeGestionar && (
          <button disabled={busy} onClick={() => call({ action: "lista_toggle" }, lista.cerrada ? "Lista reabierta" : "Lista cerrada")} className="text-xs text-slate-600 hover:text-slate-900 flex items-center gap-1">
            {lista.cerrada ? <><Unlock className="w-3 h-3" />Reabrir</> : <><Lock className="w-3 h-3" />Cerrar lista</>}
          </button>
        )}
      </div>
    </div>
  );
}