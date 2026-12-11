// Texto de la guía de renovaciones que se muestra en el Centro de Renovaciones.
export const GUIA_FASES = [
  {
    titulo: "1 · Cambio de temporada (en junio, cuando acabe la temporada)",
    aviso: "Todos los jugadores quedan desactivados hasta que renueven. Hazlo solo cuando la temporada haya terminado.",
    pasos: [
      "Ve a Temporadas → sección Reset.",
      "Nombre de la nueva temporada: escribe 2027-2028 (con guion, sin espacios).",
      "Cuota única y cuota fraccionada: pon los importes de la nueva temporada.",
      "Deja marcadas «Archivar pagos» y «Resetear estado jugadores». El resto (chats, galería, anuncios…) solo si quieres borrarlo.",
      "Marca «Notificar al administrador por email», escribe el código y pulsa Ejecutar Reset.",
      "Resultado: la renovación queda CERRADA. A las familias todavía no les llega nada.",
    ],
  },
  {
    titulo: "2 · Prueba con un solo jugador (tu familia)",
    pasos: [
      "Paso 1 de abajo debe salir en verde con la temporada nueva.",
      "Paso 2: deja «Solo a quien yo elija». En Jugadores sueltos busca un jugador de TU familia y púlsalo. No marques equipos.",
      "Paso 3: pon la Fecha límite (ej. 30/06/2027), activa «Renovaciones abiertas» y «Recordatorios automáticos».",
      "Paso 4: debe decir «1 jugador pendiente de aviso». Pulsa Avisar ahora.",
      "Comprueba que te llega: aviso «Es hora de renovar la plaza» en la campana y email «Renovaciones abiertas» (mira también en spam).",
      "En Mis Jugadores debe salir el botón Renovar solo en ese jugador. Haz la renovación completa (el pago es real).",
    ],
  },
  {
    titulo: "3 · Abrir a los equipos",
    pasos: [
      "Si la prueba fue bien: Paso 2 → marca uno o varios equipos.",
      "Paso 4 → Avisar ahora. Solo se avisa a los equipos nuevos; nadie recibe el aviso dos veces.",
      "Repite con más equipos cuando quieras, o elige «A todo el club» y Avisar ahora.",
    ],
  },
  {
    titulo: "4 · Seguimiento y cierre",
    pasos: [
      "En Resumen, Familias y Jugadores ves quién ha renovado y puedes mandar recordatorios.",
      "Los recordatorios automáticos salen a 30, 15, 7, 3 y 1 día de la fecha límite (solo a equipos abiertos).",
      "Al pasar la fecha límite, quien no renovó queda como «no renueva» y te llega un email con el resumen.",
    ],
  },
];