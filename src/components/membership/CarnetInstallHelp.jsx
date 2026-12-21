import React from "react";

// Ayuda breve cuando el navegador no ofrece la instalación automática.
export default function CarnetInstallHelp({ isIOS }) {
  return (
    <div className="mt-3 rounded-xl border border-orange-200 bg-white/95 p-4 text-left text-sm text-slate-700 shadow-sm">
      {isIOS ? (
        <>
          <p className="font-bold text-slate-900">Para añadirlo en iPhone</p>
          <p className="mt-1">En Safari, pulsa <strong>Compartir</strong> y después <strong>Añadir a pantalla de inicio</strong>.</p>
        </>
      ) : (
        <>
          <p className="font-bold text-slate-900">Para añadirlo en Android</p>
          <p className="mt-1">En Chrome, pulsa el menú <strong>⋮</strong> y elige <strong>Instalar aplicación</strong> o <strong>Añadir a pantalla de inicio</strong>.</p>
        </>
      )}
    </div>
  );
}
