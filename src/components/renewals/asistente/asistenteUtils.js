import { equipoRenovacionAbierto } from "@/lib/renovacionAbierta";

// La temporada activa es la siguiente a la que se está jugando (las temporadas empiezan en septiembre).
export const temporadaEsSiguiente = (temporada) => {
  const now = new Date();
  const enJuego = now.getMonth() >= 8 ? now.getFullYear() : now.getFullYear() - 1;
  return parseInt(String(temporada || ""), 10) > enJuego;
};

export const fechaLimiteValida = (fecha) => {
  if (!fecha) return false;
  const d = new Date(`${String(fecha).slice(0, 10)}T23:59:59`);
  return !Number.isNaN(d.getTime()) && d >= new Date();
};

// Jugadores que recibirán el aviso al pulsar "Avisar" (mismo criterio que el servidor).
export const jugadoresPorAvisar = (cfg, players) => players.filter((p) => {
  const deEsta = p.temporada_renovacion === cfg.temporada;
  if (!(p.activo === true || (deEsta && ["pendiente", "renovado"].includes(p.estado_renovacion)))) return false;
  if (!equipoRenovacionAbierto(cfg, p)) return false;
  if (deEsta && ["renovado", "no_renueva"].includes(p.estado_renovacion)) return false;
  const yaAvisado = deEsta && p.estado_renovacion === "pendiente" && (p.recordatorios_renovacion_enviados || []).includes("apertura");
  return !yaAvisado;
});