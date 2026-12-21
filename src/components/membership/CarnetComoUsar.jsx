import React, { useState } from "react";
import { ChevronDown, Info } from "lucide-react";

const PUNTOS = [
  ["🎫", "Enséñalo en la entrada", "Muéstralo desde el móvil en torneos, campus, jornadas y actividades del club para acreditar que eres socio."],
  ["⏱️", "El reloj en directo", "La hora se mueve en tiempo real: así se ve que es el carnet auténtico y no una captura de pantalla."],
  ["🏪", "Descuentos en comercios", "Con el carnet activo puedes usar los descuentos de los comercios colaboradores que aparecen debajo."],
  ["📶", "Funciona sin cobertura", "Después de abrirlo una vez con internet, se puede ver aunque no tengas señal."],
  ["📅", "Validez", "Es válido hasta la fecha que indica. Cuando renueves tu cuota, se actualiza solo."],
  ["🔒", "Es personal", "Cada socio tiene el suyo. No compartas el enlace con otras personas."],
];

// Explicación breve de cómo usar el carnet digital.
export default function CarnetComoUsar({ defaultOpen = false }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="rounded-2xl bg-white/90 shadow">
      <button onClick={() => setOpen(!open)} className="flex w-full items-center justify-between px-4 py-3 text-left">
        <span className="flex items-center gap-2 font-bold text-slate-900">
          <Info className="h-5 w-5 text-orange-600" /> ¿Cómo uso mi carnet?
        </span>
        <ChevronDown className={`h-5 w-5 text-slate-500 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="space-y-3 px-4 pb-4">
          {PUNTOS.map(([icono, titulo, texto]) => (
            <div key={titulo} className="flex gap-3">
              <span className="text-xl leading-none">{icono}</span>
              <div>
                <p className="text-sm font-semibold text-slate-900">{titulo}</p>
                <p className="text-sm text-slate-600">{texto}</p>
              </div>
            </div>
          ))}
          <p className="pt-1 text-xs text-slate-500">
            ¿Dudas? Escribe a <a href="mailto:info@cdbustarviejo.com" className="text-orange-700 underline">info@cdbustarviejo.com</a>
          </p>
        </div>
      )}
    </div>
  );
}