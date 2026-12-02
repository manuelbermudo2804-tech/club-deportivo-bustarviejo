import React, { useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { Loader2, ShoppingCart, ArrowUpRight } from "lucide-react";
import DecimoTicket from "@/components/loteria/DecimoTicket";
import SeccionLoteria from "@/components/loteria/SeccionLoteria";
import TuLoteroAccess from "@/components/loteria/TuLoteroAccess";
import CompartirLoteriaButton from "@/components/loteria/CompartirLoteriaButton";
import PremioResultado from "@/components/loteria/PremioResultado";
import TextoLoteria from "@/components/loteria/TextoLoteria";
import BackToWebsiteButton from "@/components/public/BackToWebsiteButton";
import usePublicPageTracker from "@/components/public/usePublicPageTracker";
import VentaCerradaAviso from "@/components/loteria/VentaCerradaAviso";
import CuentaAtrasLoteria from "@/components/loteria/CuentaAtrasLoteria";
import { ventaCerrada, textoCierre } from "@/lib/loteriaCierre";

const FONDO = "min-h-screen bg-gradient-to-b from-[#0b1f16] via-[#12261c] to-[#3b0a12]";
const URL_TULOTERO = "https://web.tulotero.es/empresas/cdb26";

export default function LoteriaNavidad() {
  usePublicPageTracker("LoteriaNavidad");

  const { data, isLoading } = useQuery({
    queryKey: ["loteriaPublic"],
    queryFn: async () => {
      const res = await base44.functions.invoke("loteriaPublic", {});
      return res.data;
    },
    refetchInterval: 60000,
    refetchOnWindowFocus: true,
    staleTime: 0,
  });

  // Metadatos específicos para buscadores y para compartir esta página pública.
  // Se actualizan desde la página, sin alterar la carga de la campaña ni los pagos.
  useEffect(() => {
    const title = "Lotería de Navidad 2026 | CD Bustarviejo";
    const description = "La Lotería de Navidad del C.D. Bustarviejo está agotada en los comercios. Consigue los últimos décimos disponibles exclusivamente online a través de TuLotero.";
    document.title = title;

    const setMeta = (selector, attribute, value) => {
      let element = document.head.querySelector(selector);
      if (!element) {
        element = document.createElement("meta");
        const match = selector.match(/\[(name|property)="([^"]+)"\]/);
        if (match) element.setAttribute(match[1], match[2]);
        document.head.appendChild(element);
      }
      element.setAttribute(attribute, value);
    };

    setMeta('meta[name="description"]', "content", description);
    setMeta('meta[property="og:title"]', "content", title);
    setMeta('meta[property="og:description"]', "content", description);
    setMeta('meta[property="og:url"]', "content", window.location.href);
    setMeta('meta[name="twitter:title"]', "content", title);
    setMeta('meta[name="twitter:description"]', "content", description);
  }, []);

  if (isLoading) {
    return (
      <div className={`${FONDO} flex items-center justify-center`}>
        <Loader2 className="w-8 h-8 text-amber-400 animate-spin" />
      </div>
    );
  }

  const campana = data?.campana;
  const cerrada = ventaCerrada(campana);

  if (!campana) {
    return (
      <div className={`${FONDO} flex items-center justify-center p-6 text-center`}>
        <div>
          <p className="text-4xl mb-3">🎄</p>
          <h1 className="text-xl font-black text-white">Lotería de Navidad del C.D. Bustarviejo</h1>
          <p className="text-emerald-200/80 mt-2">Consulta la información de la campaña, el número del club y las opciones de compra online. Si los datos no se cargan, vuelve a intentarlo en unos minutos.</p>
        </div>
      </div>
    );
  }

  return (
    <div className={`${FONDO} pb-14`}>
      <BackToWebsiteButton />
      <div className="max-w-2xl mx-auto px-4 pt-16 space-y-5">
        {campana.resultado_publicado === true && <PremioResultado campana={campana} />}

        {cerrada ? <VentaCerradaAviso /> : (
        <section className="overflow-hidden rounded-3xl border-2 border-amber-300 bg-gradient-to-br from-amber-300 via-yellow-400 to-amber-500 p-5 text-center text-red-950 shadow-2xl sm:p-6">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-red-950 text-amber-300 shadow-lg">
            <ShoppingCart className="h-7 w-7" />
          </div>
          <p className="mb-2 text-xs font-black uppercase tracking-[0.16em]">🎟️ Lotería de Navidad · CD Bustarviejo</p>
          <h2 className="text-2xl font-black leading-tight sm:text-3xl">¡Agotados en los comercios!</h2>
          <p className="mx-auto mt-2 max-w-lg text-base font-black sm:text-lg">Los últimos décimos están disponibles exclusivamente online.</p>
          {typeof data?.tulotero?.restantes === "number" && (
            <div className="mx-auto mt-4 inline-flex flex-col items-center rounded-2xl bg-red-950 px-6 py-3 text-amber-300 shadow-lg">
              <span className="text-4xl font-black leading-none sm:text-5xl">{data.tulotero.restantes}</span>
              <span className="mt-1 text-xs font-black uppercase tracking-[0.14em] text-amber-200">décimos disponibles online</span>
            </div>
          )}
          <p className="mx-auto mt-3 max-w-lg text-sm font-semibold leading-relaxed sm:text-base">Ya no quedan décimos en los puntos de venta del pueblo. Si todavía no tienes el tuyo, puedes conseguirlo online a través de TuLotero.</p>
          <div className="mx-auto mt-4 max-w-lg rounded-2xl border border-red-950/15 bg-white/45 px-4 py-3 text-sm leading-relaxed shadow-sm sm:text-base">
            <p className="font-black">🧡 Tu décimo también ayuda al club</p>
            <p className="mt-1">De los 22 €, <strong>2 € son para el CD Bustarviejo</strong> y contribuyen a financiar la actividad de nuestros equipos. ¡Gracias por apoyar al club! ⚽</p>
          </div>
          <a href={campana.tulotero_url || URL_TULOTERO} target="_blank" rel="noopener noreferrer" className="mt-5 flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-red-950 px-5 py-4 text-base font-black text-white shadow-lg transition hover:bg-red-900 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white sm:text-lg">
            COMPRAR LOTERÍA ONLINE <ArrowUpRight className="h-5 w-5" />
          </a>
          <p className="mt-3 text-xs font-semibold text-red-950/80">Compra online a través de TuLotero</p>
          {campana.fecha_cierre && (
            <div className="mt-3 rounded-xl bg-red-950 px-3 py-2 text-amber-300">
              <CuentaAtrasLoteria fechaCierre={campana.fecha_cierre} className="text-lg font-black sm:text-xl" />
              <p className="text-xs font-semibold text-amber-200/80">Venta abierta hasta el {textoCierre(campana)}</p>
            </div>
          )}
        </section>
        )}

        <DecimoTicket
          titulo={campana.titulo}
          numero={campana.numero}
          precio={campana.precio_decimo}
          fechaSorteo={campana.fecha_sorteo_texto}
        />

        {campana.texto_intro && (
          <div className="rounded-2xl border border-amber-400/30 bg-black/25 backdrop-blur p-5">
            <TextoLoteria texto={campana.texto_intro} />
          </div>
        )}

        {!cerrada && <>
        <div className="rounded-2xl border border-amber-300/40 bg-amber-300/10 p-4 text-center text-amber-100">
          <p className="font-black">🏪 Venta en comercios agotada</p>
          <p className="mt-1 text-sm">A partir de ahora, la compra se realiza únicamente online.</p>
        </div>

        {campana.tulotero_password && (
          <SeccionLoteria numero="1" titulo="Acceso a TuLotero" icono="📱">
            <TuLoteroAccess password={campana.tulotero_password} />
          </SeccionLoteria>
        )}
        </>}

        {campana.texto_como_funciona && (
          <SeccionLoteria numero="3" titulo="Cómo funciona" icono="ℹ️">
            <TextoLoteria texto={campana.texto_como_funciona} oscuro={false} />
          </SeccionLoteria>
        )}

        <div className="rounded-2xl border border-amber-400/40 bg-white/5 backdrop-blur p-5 text-center space-y-3">
          <p className="text-amber-100 font-semibold">
            🍀 Consigue tu décimo online y ayuda al CD Bustarviejo
          </p>
          <CompartirLoteriaButton mensaje={campana.mensaje_whatsapp} />
        </div>

        <p className="text-center text-amber-300/60 text-xs pt-2 uppercase tracking-[0.25em]">
          🎄 CD Bustarviejo · Feliz Navidad
        </p>
      </div>
    </div>
  );
}