import React from "react";

// Ornamentación editorial y discreta: líneas, destellos y acentos de luz.
export default function FestiveDecor({ clave }) {
  const accent = {
    navidad: "rgba(224, 190, 112, .72)",
    reyes: "rgba(232, 199, 125, .78)",
    halloween: "rgba(222, 139, 75, .68)",
    carnaval: "rgba(231, 183, 104, .7)",
  }[clave] || "rgba(255,255,255,.55)";

  return (
    <div className="festive-ornament absolute inset-0 overflow-hidden pointer-events-none" aria-hidden="true">
      <div className="absolute inset-x-0 top-0 h-px" style={{ background: `linear-gradient(90deg, transparent, ${accent}, transparent)` }} />
      <div className="absolute -right-16 -top-28 h-64 w-64 rounded-full border" style={{ borderColor: accent, opacity: .2 }} />
      <div className="absolute -right-5 -top-20 h-44 w-44 rounded-full border" style={{ borderColor: accent, opacity: .16 }} />
      <div className="absolute right-10 top-8 h-2 w-2 rotate-45 border" style={{ borderColor: accent, opacity: .8 }} />
      <div className="absolute right-24 top-16 h-1.5 w-1.5 rounded-full" style={{ background: accent, opacity: .75 }} />
      <div className="absolute bottom-0 left-0 h-px w-2/3" style={{ background: `linear-gradient(90deg, ${accent}, transparent)`, opacity: .5 }} />
    </div>
  );
}
