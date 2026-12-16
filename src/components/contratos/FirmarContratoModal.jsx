import React, { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import SignaturePad from "./SignaturePad";
import TutorFirmaBloque from "./TutorFirmaBloque";
import SelloFirmaClub from "./SelloFirmaClub";
import { sha256, ESCUDO_URL } from "./contratoPdf";
import { toast } from "sonner";

const subirFirma = async (canvas) => {
  const blob = await new Promise((r) => canvas.toBlob(r, "image/png"));
  const { file_uri } = await base44.integrations.Core.UploadPrivateFile({ file: new File([blob], "firma.png", { type: "image/png" }) });
  return file_uri;
};
const dniOk = (d) => d.trim().length >= 8;

// Aparece al entrenador (o menor en prácticas) cuando tiene un acuerdo pendiente
export default function FirmarContratoModal({ user }) {
  const qc = useQueryClient();
  const [canvas, setCanvas] = useState(null);
  const [tutorCanvas, setTutorCanvas] = useState(null);
  const [tutor, setTutor] = useState({ nombre: "", dni: "", relacion: "" });
  const [dni, setDni] = useState("");
  const [nombre, setNombre] = useState("");
  const [acepto, setAcepto] = useState(false);
  const [privacidad, setPrivacidad] = useState(false);
  const [saving, setSaving] = useState(false);
  const [later, setLater] = useState(false);
  const [selectedId, setSelectedId] = useState(null);

  useEffect(() => {
    const reabrir = (event) => {
      setSelectedId(event.detail?.contractId || null);
      setLater(false);
    };
    window.addEventListener("abrir-firma-documento", reabrir);
    return () => window.removeEventListener("abrir-firma-documento", reabrir);
  }, []);

  const { data: pendientes = [] } = useQuery({
    queryKey: ["contratosPendientes", user?.email],
    queryFn: () => base44.entities.ContratoVoluntariado.filter({ entrenador_email: user.email, estado: "pendiente" }),
    enabled: !!user?.email,
  });
  const c = pendientes.find((doc) => doc.id === selectedId) || pendientes[0];
  if (!c || later) return null;
  const menor = !!c.es_menor;

  const valido = canvas && acepto && privacidad && dniOk(dni) && nombre.trim().split(/\s+/).length >= 2 &&
    (!menor || (tutorCanvas && tutor.nombre.trim().split(/\s+/).length >= 2 && dniOk(tutor.dni) && tutor.relacion.trim()));

  const firmar = async () => {
    setSaving(true);
    try {
      const hash = await sha256(c.texto);
      if (c.texto_hash && hash !== c.texto_hash) throw new Error("El texto no coincide con el original");
      const data = {
        estado: "firmado", firma_uri: await subirFirma(canvas), firma_fecha: new Date().toISOString(),
        firma_dni: dni.trim().toUpperCase(), firma_nombre: nombre.trim(),
        firma_user_agent: navigator.userAgent, acepta_privacidad: true,
      };
      if (menor) Object.assign(data, {
        tutor_nombre: tutor.nombre.trim(), tutor_dni: tutor.dni.trim().toUpperCase(),
        tutor_relacion: tutor.relacion.trim(), tutor_firma_uri: await subirFirma(tutorCanvas),
      });
      await base44.entities.ContratoVoluntariado.update(c.id, data);
      // Al firmarse la autorización, actualizamos el estado de imagen del jugador.
      if (c.tipo === "autorizacion_imagen" && c.jugador_id) {
        try {
          await base44.entities.Player.update(c.jugador_id, { autorizacion_fotografia: "SI AUTORIZO" });
        } catch (e) {
          console.error("La firma quedó guardada, pero no se pudo actualizar el estado de autorización de imagen", e);
          toast.error("La firma se ha guardado, pero el estado de autorización necesita revisión del club.");
        }
      }
      if (c.grupo !== "familia") {
        await base44.auth.updateMe({ nombre_completo_oficial: data.firma_nombre, dni_entrenador: data.firma_dni });
      }
      toast.success("Acuerdo firmado. ¡Gracias!");
      setLater(true);
      setSelectedId(null);
      qc.invalidateQueries({ queryKey: ["contratosPendientes"] });
      qc.invalidateQueries({ queryKey: ["misDocumentosFirmados"] });
    } catch (e) {
      toast.error("No se pudo firmar: " + e.message);
    }
    setSaving(false);
  };

  return (
    <Dialog open onOpenChange={(o) => !o && setLater(true)}>
      <DialogContent className="w-[95vw] max-w-2xl max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <img src={ESCUDO_URL} alt="Escudo CD Bustarviejo" className="w-12 h-12 object-contain" />
            <div><p className="text-xs font-semibold text-slate-500">CD Bustarviejo</p><DialogTitle>{c.titulo}</DialogTitle></div>
          </div>
        </DialogHeader>
        <div className="text-sm whitespace-pre-wrap bg-slate-50 border rounded-lg p-3 max-h-60 overflow-y-auto">{c.texto}</div>
        <SelloFirmaClub sello={c.club_sello_uri} firma={c.club_firma_uri} firmante={c.club_firmante} />
        <div className="border rounded-lg p-3 space-y-2">
          <p className="font-semibold text-sm">🧑 Firma {menor ? "del menor" : c.rol_firmante === "jugador_adulto" ? `de ${c.jugador_nombre}` : c.grupo === "familia" ? `del padre, madre o tutor de ${c.jugador_nombre}` : "del firmante"}</p>
          <Input placeholder={`Nombre y apellidos ${menor ? "del menor" : "de quien firma"}`} value={nombre} onChange={(e) => setNombre(e.target.value)} />
          <Input placeholder={`DNI / NIE ${menor ? "del menor" : ""}`} value={dni} onChange={(e) => setDni(e.target.value)} />
          <SignaturePad onChange={setCanvas} />
        </div>
        {menor && <TutorFirmaBloque tutor={tutor} setTutor={setTutor} onFirma={setTutorCanvas} />}
        <label className="flex items-start gap-2 text-sm">
          <Checkbox checked={acepto} onCheckedChange={(v) => setAcepto(!!v)} className="mt-0.5" />
          {c.tipo === "sancion_disciplinaria"
            ? "Confirmo que he recibido y conozco esta comunicación disciplinaria. Mi firma acredita su recepción, no implica conformidad ni aceptación de la sanción."
            : c.tipo === "autorizacion_imagen"
              ? `Autorizo expresamente la captación y el uso de imágenes y vídeos de ${c.jugador_nombre} en los términos indicados en este documento.`
              : `He leído el acuerdo y lo acepto${menor ? " (y, como tutor, autorizo al menor)" : ""}.`}
        </label>
        <label className="flex items-start gap-2 text-sm">
          <Checkbox checked={privacidad} onCheckedChange={(v) => setPrivacidad(!!v)} className="mt-0.5" />
          <span>Acepto que el CD Bustarviejo trate mis datos (y los del menor, si procede) solo para gestionar este documento, conforme al RGPD. Puedo ejercer mis derechos escribiendo al club. <a href="/Privacidad" target="_blank" className="underline text-orange-700">Política de privacidad</a></span>
        </label>
        <div className="flex gap-2 justify-end">
          <Button variant="outline" onClick={() => setLater(true)}>Más tarde</Button>
          <Button disabled={!valido || saving} onClick={firmar} className="bg-orange-600 hover:bg-orange-700">
            {saving ? "Firmando..." : "Firmar"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}