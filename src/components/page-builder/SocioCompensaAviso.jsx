import React from "react";
import { PiggyBank, ArrowRight } from "lucide-react";

// Calcula si al no-socio le compensa hacerse socio y le ofrece darse de alta.
export default function SocioCompensaAviso({ opciones = [], opcionElegida, cantidad = 1, cuotaSocio, soloSocios, color = "#ea580c" }) {
  const ahorroDe = (op) => {
    const ps = op?.precio_socio;
    if (ps === null || ps === undefined || ps === "" || Number(ps) < 0) return 0;
    return Math.max(0, Number(op.precio) - Number(ps));
  };
  const ahorro = opcionElegida
    ? ahorroDe(opcionElegida) * cantidad
    : Math.max(0, ...opciones.map(ahorroDe));
  const cuota = Number(cuotaSocio) || 0;
  const compensa = cuota > 0 && ahorro >= cuota;

  // Solo se muestra si sale a cuenta o si la inscripción es de momento solo para socios
  if (!compensa && !soloSocios) return null;

  const neto = Number((ahorro - cuota).toFixed(2));
  return (
    <div className="p-4 rounded-2xl border-2 border-green-300 bg-green-50 space-y-3">
      <div className="flex items-start gap-3">
        <PiggyBank className="w-6 h-6 text-green-700 flex-shrink-0 mt-0.5" />
        <div className="text-sm text-green-900">
          {compensa ? (
            <>
              <p className="font-bold text-base">¡Te compensa hacerte socio!</p>
              <p>
                Ahorras <strong>{ahorro.toFixed(2)} €</strong> en esta inscripción y ser socio cuesta{" "}
                <strong>{cuota.toFixed(2)} € al año</strong>
                {neto > 0 ? <> (sales ganando <strong>{neto.toFixed(2)} €</strong>)</> : " (te sale gratis)"}.
                Además tienes descuentos en comercios y prioridad en otros eventos.
              </p>
            </>
          ) : (
            <>
              <p className="font-bold text-base">Hazte socio y apúntate ya</p>
              <p>Ahora mismo solo pueden inscribirse los socios{cuota > 0 ? ` (cuota: ${cuota.toFixed(2)} € al año)` : ""}.</p>
            </>
          )}
        </div>
      </div>
      <a
        href="/AltaSocio"
        target="_blank"
        rel="noreferrer"
        className="flex items-center justify-center gap-2 w-full px-4 py-3 rounded-xl text-white font-bold"
        style={{ background: color }}
      >
        Hacerme socio ahora <ArrowRight className="w-4 h-4" />
      </a>
      <p className="text-xs text-green-800">
        Se abre en otra pestaña. Cuando termines el alta, vuelve aquí y pulsa «Soy socio» para aplicar tus ventajas.
      </p>
    </div>
  );
}