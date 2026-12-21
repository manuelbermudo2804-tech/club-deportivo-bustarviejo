import React, { useState } from "react";
import { Copy, Check } from "lucide-react";

// El carnet se ha abierto dentro de la app del club. Android siempre manda ahí los enlaces
// del club, así que la única forma fiable de instalarlo aparte es pegar el enlace en Chrome.
export default function CarnetDentroAppClub() {
  const [copied, setCopied] = useState(false);
  const url = `https://club-deportivo-bustarviejo-copy-92897991.base44.app${window.location.pathname}${window.location.search.replace(/&app=carnet/, "")}`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      window.prompt("Copia este enlace:", url);
    }
    setCopied(true);
  };

  return (
    <div className="rounded-2xl bg-white/95 p-4 text-sm text-slate-700 shadow">
      <p className="font-bold text-slate-900">¿Quieres el carnet con su propio icono?</p>
      <ol className="mt-2 list-decimal space-y-1 pl-5">
        <li>Pulsa <strong>Copiar enlace</strong>.</li>
        <li>Abre <strong>Chrome</strong> y pega el enlace en la barra de direcciones.</li>
        <li>Pulsa <strong>Instalar mi carnet</strong>.</li>
      </ol>
      <button
        onClick={copy}
        className="mt-3 w-full rounded-xl bg-orange-600 px-5 py-3.5 font-bold text-white shadow-lg flex items-center justify-center gap-2"
      >
        {copied ? <Check className="h-5 w-5" /> : <Copy className="h-5 w-5" />}
        {copied ? "Enlace copiado · ahora ábrelo en Chrome" : "Copiar enlace"}
      </button>
    </div>
  );
}