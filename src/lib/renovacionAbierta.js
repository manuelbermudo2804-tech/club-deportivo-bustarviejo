// Reglas compartidas de renovación (espejo de las comprobaciones del servidor).
export const equipoRenovacionAbierto = (cfg, player) =>
  cfg?.renovaciones_por_equipos !== true ||
  (cfg.renovaciones_equipos_abiertos || []).includes(String(player?.categoria_principal || player?.deporte || "").trim());

// Pendiente de renovar para la temporada activa (sin mirar si su equipo está abierto).
export const pendienteRenovacion = (cfg, player) =>
  cfg?.permitir_renovaciones === true &&
  player?.estado_renovacion === "pendiente" &&
  player?.temporada_renovacion === cfg?.temporada;

// La familia puede renovar ya a este jugador.
export const puedeRenovar = (cfg, player) => pendienteRenovacion(cfg, player) && equipoRenovacionAbierto(cfg, player);