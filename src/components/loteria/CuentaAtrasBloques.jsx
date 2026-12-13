import React, { useEffect, useState } from "react";

const pad = (n) => String(n).padStart(2, "0");

function Bloque({ valor, etiqueta }) {
  return (
    <div className="flex flex-col items-center">
      <span className="min-w-[2rem] rounded-md border border-amber-300/60 bg-black/50 px-1.5 py-1 text-center text-base font-black leading-none text-amber-300 tabular-nums shadow-inner sm:min-w-[2.4rem] sm:text-lg">
        {valor}
      </span>
      <span className="mt-0.5 text-[8px] font-bold uppercase tracking-widest text-amber-100/80 sm:text-[9px]">{etiqueta}</span>
    </div>
  );
}

// Cuenta atrás en bloques tipo marcador, actualizada cada segundo.
export default function CuentaAtrasBloques({ fechaCierre }) {
  const [ahora, setAhora] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setAhora(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const resto = new Date(fechaCierre).getTime() - ahora;
  if (resto <= 0) return null;
  const s = Math.floor(resto / 1000);

  return (
    <div className="flex items-start gap-1">
      <Bloque valor={Math.floor(s / 86400)} etiqueta="días" />
      <Bloque valor={pad(Math.floor((s % 86400) / 3600))} etiqueta="horas" />
      <Bloque valor={pad(Math.floor((s % 3600) / 60))} etiqueta="min" />
      <Bloque valor={pad(s % 60)} etiqueta="seg" />
    </div>
  );
}