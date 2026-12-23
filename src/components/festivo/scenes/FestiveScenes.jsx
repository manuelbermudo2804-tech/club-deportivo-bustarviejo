import React from "react";

// Sustituye las escenas caricaturescas por una atmósfera ambiental muy ligera.
export default function FestiveScenes({ clave }) {
  const tone = {
    navidad: "rgba(231, 207, 151, .12)",
    reyes: "rgba(238, 204, 139, .12)",
    halloween: "rgba(226, 151, 92, .1)",
    carnaval: "rgba(238, 199, 132, .1)",
  }[clave] || "rgba(255,255,255,.08)";

  return (
    <div className="festive-atmosphere fixed inset-0 z-[24] overflow-hidden pointer-events-none" aria-hidden="true">
      <div
        className="absolute -top-40 right-[8%] h-80 w-80 rounded-full blur-3xl"
        style={{ background: tone }}
      />
      <div
        className="absolute bottom-[12%] -left-40 h-72 w-72 rounded-full blur-3xl"
        style={{ background: tone, opacity: .65 }}
      />
    </div>
  );
}
