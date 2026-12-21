import React, { useState } from "react";
import { Copy, Check } from "lucide-react";

// Instrucciones para añadir el carnet a la pantalla de inicio, con botón para copiar el enlace.
export default function CarnetInstallHelp({ isIOS }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
    } catch {
      window.prompt("Copia este enlace:", window.location.href);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <div className="mt-3 rounded-xl bg-white/95 p-4 text-left text-sm text-slate-700 shadow space-y-3">
      {isIOS ? (
        <div>
          <p className="font-bold text-slate-900">En iPhone</p>
          <p className="mt-1">1. Copia el enlace con el botón de abajo.</p>
          <p>2. Abre <strong>Safari</strong> y pégalo en la barra de direcciones.</p>
          <p>3. Pulsa Compartir y elige «Añadir a pantalla de inicio».</p>
        </div>
      ) : (
        <div>
          <p className="font-bold text-slate-900">En Android</p>
          <p className="mt-1">Abre el menú de Chrome (⋮) y elige «Instalar aplicación» o «Añadir a pantalla de inicio».</p>
          <p className="mt-1">Si lo abriste desde el correo y no ves esa opción, copia el enlace y ábrelo en Chrome.</p>
        </div>
      )}
      <button
        onClick={copy}
        className="w-full rounded-lg border border-orange-300 bg-orange-50 px-4 py-2.5 font-semibold text-orange-800 flex items-center justify-center gap-2"
      >
        {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
        {copied ? "Enlace copiado" : "Copiar enlace del carnet"}
      </button>
    </div>
  );
}