import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";

// Configuración anual de San Isidro (un único registro)
export default function useSanIsidroConfig() {
  return useQuery({
    queryKey: ["sanIsidroConfig"],
    queryFn: async () => (await base44.entities.SanIsidroConfig.list("-created_date", 1))[0] || null,
  });
}

export const formatFecha = (d) =>
  d ? new Date(`${d}T00:00:00`).toLocaleDateString("es-ES", { day: "numeric", month: "long", year: "numeric" }) : "";