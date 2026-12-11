import React from "react";
import { CheckCircle2 } from "lucide-react";

export default function PasoCard({ numero, titulo, ok, children }) {
  return (
    <section className={`rounded-2xl border bg-white p-4 shadow-sm sm:p-5 ${ok ? "border-emerald-200" : "border-slate-200"}`}>
      <div className="mb-3 flex items-center gap-3">
        {ok ? (
          <CheckCircle2 className="h-8 w-8 shrink-0 text-emerald-600" />
        ) : (
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-900 text-sm font-bold text-white">{numero}</span>
        )}
        <h3 className="font-bold text-slate-900">{titulo}</h3>
      </div>
      <div className="space-y-3 text-sm text-slate-700">{children}</div>
    </section>
  );
}