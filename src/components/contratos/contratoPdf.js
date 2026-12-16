import { jsPDF } from "jspdf";
import { base44 } from "@/api/base44Client";

export const ESCUDO_URL = "https://media.base44.com/images/public/6992c6be619d2da592897991/5d59cb383_fc5d50e49_ChatGPTImage18dic202513_39_39.png";

export async function sha256(text) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

const toDataUrl = async (url) => {
  const blob = await (await fetch(url)).blob();
  return new Promise((res) => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(blob); });
};

// Genera y descarga el PDF del acuerdo con la firma y el registro de evidencias
export async function descargarContratoPdf(c) {
  const doc = new jsPDF();
  const W = 180;
  let y = 20;
  const ensure = (h) => { if (y + h > 280) { doc.addPage(); y = 20; } };

  doc.addImage(await toDataUrl(ESCUDO_URL), "PNG", 15, 10, 18, 18, undefined, "FAST");
  doc.setFont("helvetica", "bold").setFontSize(14);
  doc.text("CD Bustarviejo", 37, y + 2); y += 14;
  doc.setFontSize(12).text(c.titulo || "Acuerdo de voluntariado", 15, y); y += 10;
  doc.setFont("helvetica", "normal").setFontSize(10);
  doc.splitTextToSize(c.texto || "", W).forEach((line) => { ensure(6); doc.text(line, 15, y); y += 5; });

  if (c.club_sello_uri || c.club_firma_uri) {
    ensure(50); y += 6;
    doc.setFont("helvetica", "bold").text("Por el CD Bustarviejo:", 15, y); y += 3;
    for (const [uri, x, w] of [[c.club_firma_uri, 15, 60], [c.club_sello_uri, 80, 35]]) {
      if (!uri) continue;
      const { signed_url } = await base44.integrations.Core.CreateFileSignedUrl({ file_uri: uri });
      doc.addImage(await toDataUrl(signed_url), "PNG", x, y, w, 35, undefined, "FAST");
    }
    y += 38;
    doc.setFont("helvetica", "normal").setFontSize(8).text(c.club_firmante || "", 15, y); y += 4;
    doc.setFontSize(10);
  }

  if (c.tipo === "sancion_disciplinaria") {
    ensure(16); y += 6;
    doc.setFont("helvetica", "bold").setFontSize(9);
    doc.splitTextToSize("Las firmas que constan a continuación acreditan la recepción y conocimiento de esta comunicación; no implican conformidad ni aceptación de la sanción.", W).forEach((line) => { ensure(5); doc.text(line, 15, y); y += 4.5; });
  }

  if (c.estado === "firmado" && c.firma_uri) {
    const { signed_url } = await base44.integrations.Core.CreateFileSignedUrl({ file_uri: c.firma_uri });
    const img = await toDataUrl(signed_url);
    ensure(80); y += 8;
    const etiquetaFirma = c.es_menor
      ? (c.tipo === "sancion_disciplinaria" ? "Firma del jugador:" : "Firma del menor:")
      : c.tipo === "autorizacion_imagen"
        ? (c.rol_firmante === "jugador_adulto" ? "Firma del jugador adulto:" : "Firma del padre, madre o tutor:")
        : c.grupo === "familia" ? "Firma del familiar/tutor:" : "Firma del voluntario:";
    doc.setFont("helvetica", "bold").text(etiquetaFirma, 15, y);
    if (c.es_menor && c.tutor_firma_uri) doc.text(`Firma del tutor (${c.tutor_relacion || ""}):`, 105, y);
    y += 3;
    doc.addImage(img, "PNG", 15, y, 70, 30);
    if (c.es_menor && c.tutor_firma_uri) {
      const t = await base44.integrations.Core.CreateFileSignedUrl({ file_uri: c.tutor_firma_uri });
      doc.addImage(await toDataUrl(t.signed_url), "PNG", 105, y, 70, 30);
    }
    y += 34;
    if (c.es_menor) {
      doc.setFont("helvetica", "normal").setFontSize(8);
      doc.text(`Tutor: ${c.tutor_nombre || ""}   DNI: ${c.tutor_dni || ""}`, 15, y); y += 4;
    }
    doc.setFont("helvetica", "normal").setFontSize(8);
    [
      `Nombre: ${c.firma_nombre || c.entrenador_nombre || ""}   DNI: ${c.firma_dni || ""}`,
      `Email: ${c.entrenador_email}`,
      `Firmado el: ${new Date(c.firma_fecha).toLocaleString("es-ES", { timeZone: "Europe/Madrid" })}`,
      `Huella del texto (SHA-256): ${c.texto_hash || ""}`,
      `Dispositivo: ${(c.firma_user_agent || "").slice(0, 150)}`,
      `Protección de datos aceptada: ${c.acepta_privacidad ? "Sí" : "No"}`,
      "Firma electrónica simple (Reglamento UE 910/2014 eIDAS) realizada en la app del club.",
    ].forEach((l) => { doc.splitTextToSize(l, W).forEach((s) => { ensure(4); doc.text(s, 15, y); y += 4; }); });
  }
  doc.save(`Acuerdo_voluntariado_${(c.entrenador_nombre || c.entrenador_email).replace(/\s+/g, "_")}.pdf`);
}