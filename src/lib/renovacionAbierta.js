// Reglas compartidas de renovación (espejo de las comprobaciones del servidor).
export const categoriaRenovacion = (player) => String(player?.categoria_principal || player?.deporte || "").trim();

export const fechaLimiteEquipo = (cfg, player) => {
  const categoria = categoriaRenovacion(player);
  const plazo = (Array.isArray(cfg?.renovaciones_plazos_por_equipo) ? cfg.renovaciones_plazos_por_equipo : [])
    .find((item) => String(item?.equipo || "").trim() === categoria);
  return plazo?.fecha_limite || cfg?.fecha_limite_renovaciones || null;
};

export const equipoRenovacionAbierto = (cfg, player) => {
  if (cfg?.renovaciones_por_equipos !== true) return true;
  const categoria = categoriaRenovacion(player);
  const individual = (cfg?.renovaciones_jugadores_abiertos || []).includes(player?.id);
  const plazo = (Array.isArray(cfg?.renovaciones_plazos_por_equipo) ? cfg.renovaciones_plazos_por_equipo : [])
    .find((item) => String(item?.equipo || "").trim() === categoria);
  const abierto = (cfg?.renovaciones_equipos_abiertos || []).includes(categoria);
  return individual || (abierto && !!fechaLimiteEquipo(cfg, player));
};

export const plazoRenovacionVigente = (cfg, player, now = new Date()) => {
  const raw = fechaLimiteEquipo(cfg, player);
  if (!raw) return false;
  const deadline = new Date(`${String(raw).slice(0, 10)}T23:59:59`);
  return !Number.isNaN(deadline.getTime()) && now <= deadline;
};

export const pendienteRenovacion = (cfg, player) =>
  cfg?.permitir_renovaciones === true &&
  player?.estado_renovacion === "pendiente" &&
  player?.temporada_renovacion === cfg?.temporada;

export const puedeRenovar = (cfg, player) =>
  pendienteRenovacion(cfg, player) && equipoRenovacionAbierto(cfg, player) && plazoRenovacionVigente(cfg, player);