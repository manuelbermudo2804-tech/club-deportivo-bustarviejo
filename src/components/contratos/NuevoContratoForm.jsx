import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { sha256 } from "./contratoPdf";
import { PLANTILLAS } from "./plantillasDocumentos";
import { toast } from "sonner";
import { Checkbox } from "@/components/ui/checkbox";
import { useFirmaClub } from "./FirmaClubConfig";

const rellenar = (t, nombre, jugador) => t.replaceAll("{nombre}", nombre || "").replaceAll("{jugador}", jugador || "");

export default function NuevoContratoForm({ onCreated }) {
  const [tipo, setTipo] = useState("voluntariado");
  const [destino, setDestino] = useState("");
  const [buscarFirmante, setBuscarFirmante] = useState("");
  const [titulo, setTitulo] = useState(PLANTILLAS[0].titulo);
  const [texto, setTexto] = useState("");
  const [saving, setSaving] = useState(false);
  const [conSello, setConSello] = useState(false);
  const { data: firmaClub } = useFirmaClub();
  const hayFirmaClub = !!(firmaClub?.sello_uri || firmaClub?.firma_uri);
  const plantilla = PLANTILLAS.find((p) => p.id === tipo);
  const familia = plantilla.grupo === "familia";

  const { data } = useQuery({
    queryKey: ["firmantesContrato"],
    queryFn: async () => {
      const [users, practicas, jugadores] = await Promise.all([
        base44.entities.User.list(),
        base44.entities.Player.filter({ "entrenador_practicas.activo": true }),
        base44.entities.Player.filter({ activo: true }),
      ]);
      const staff = users.filter((u) => u.es_entrenador || u.es_coordinador)
        .map((u) => ({ key: u.email, email: u.email, nombre: u.full_name || u.email, menor: false }));
      // Los menores pueden necesitar firma de su tutor aunque NO sean entrenadores en prácticas.
      const menoresPorId = new Map();
      const esMenorLegal = (p) => {
        if (p.es_mayor_edad === true) return false;
        if (p.fecha_nacimiento) {
          const nacimiento = new Date(p.fecha_nacimiento);
          if (!Number.isNaN(nacimiento.getTime())) {
            const hoy = new Date();
            let edad = hoy.getFullYear() - nacimiento.getFullYear();
            const cumpleEsteAño = new Date(hoy.getFullYear(), nacimiento.getMonth(), nacimiento.getDate());
            if (hoy < cumpleEsteAño) edad--;
            return edad < 18;
          }
        }
        return !!p.acceso_menor_email && p.es_mayor_edad !== true;
      };
      [...practicas, ...jugadores].forEach((p) => {
        if (!esMenorLegal(p) || !(p.email_padre || p.email_tutor_2)) return;
        menoresPorId.set(p.id, p);
      });
      const menores = [...menoresPorId.values()].map((p) => ({
        key: `menor:${p.id}`, email: p.acceso_menor_email || p.email_padre || p.email_tutor_2, nombre: p.nombre, menor: true, jugador: p,
      }));
      const familias = jugadores.filter((p) => p.email_padre || p.email_tutor_2).sort((a, b) => a.nombre.localeCompare(b.nombre))
        .map((p) => ({ key: p.id, email: p.email_padre || p.email_tutor_2, nombre: p.nombre_tutor_legal || p.email_padre || p.email_tutor_2, jugador: p, menor: esMenorLegal(p) }));
      const registrados = new Set(users.map((u) => (u.email || "").toLowerCase()));
      const añadirTutores = (registro) => {
        const p = registro.jugador;
        registro.tutores = [
          p.email_padre && { email: p.email_padre, nombre: p.nombre_tutor_legal || p.email_padre },
          p.email_tutor_2 && { email: p.email_tutor_2, nombre: p.nombre_tutor_2 || p.email_tutor_2 },
        ].filter(Boolean)
          .filter((t, i, arr) => arr.findIndex((x) => x.email.toLowerCase() === t.email.toLowerCase()) === i)
          .map((t) => ({ ...t, enApp: registrados.has(t.email.toLowerCase()) }));
      };
      familias.forEach(añadirTutores);
      menores.forEach(añadirTutores);
      // Los jugadores adultos autorizados a acceder a la app firman su propia autorización de imagen.
      const adultos = jugadores.filter((p) => !esMenorLegal(p) && p.email_jugador && p.acceso_jugador_autorizado === true)
        .map((p) => ({ key: `adulto:${p.id}`, email: p.email_jugador, nombre: p.nombre, jugador: p, menor: false,
          tutores: [{ email: p.email_jugador, nombre: p.nombre, enApp: registrados.has(p.email_jugador.toLowerCase()) }] }));
      return { staff: [...staff, ...menores], familias: [...familias, ...adultos] };
    },
  });
  const listaCompleta = (familia ? data?.familias : data?.staff) || [];
  const esSancion = tipo === "sancion_disciplinaria";
  const lista = esSancion
    ? listaCompleta.filter((s) => s.menor && s.tutores?.some((t) => t.enApp))
    : tipo === "autorizacion_imagen"
      ? listaCompleta.filter((s) => (s.menor || s.key.startsWith("adulto:")) && s.tutores?.some((t) => t.enApp))
      : listaCompleta;
  const normalizarBusqueda = (valor) => (valor || "").toString().normalize("NFD").replace(/[\\u0300-\\u036f]/g, "").toLowerCase();
  const terminoBusqueda = normalizarBusqueda(buscarFirmante.trim());
  const listaFiltrada = terminoBusqueda ? lista.filter((s) => {
    const campos = [
      s.nombre, s.email, s.jugador?.nombre, s.jugador?.email_jugador,
      s.jugador?.email_padre, s.jugador?.email_tutor_2,
      ...(s.tutores || []).flatMap((t) => [t.nombre, t.email]),
    ];
    return campos.some((campo) => normalizarBusqueda(campo).includes(terminoBusqueda));
  }) : lista;
  const elegido = lista.find((s) => s.key === destino);
  const [quienes, setQuienes] = useState([]);
  const [entrenadoraMenor, setEntrenadoraMenor] = useState(false);
  const elegir = (key) => {
    setDestino(key);
    const f = lista.find((s) => s.key === key);
    setQuienes(f?.tutores ? f.tutores.filter((t) => t.enApp).map((t) => t.email).slice(0, 1) : []);
    setEntrenadoraMenor(false);
  };
  const toggleQuien = (email) => setQuienes((q) => esSancion ? (q.includes(email) ? [] : [email]) : (q.includes(email) ? q.filter((e) => e !== email) : [...q, email]));
  // En documentos de staff, el destinatario es siempre el propio entrenador, también si es menor.
  // La firma del tutor legal se recoge dentro del modal de firma. Solo los documentos de familia
  // se envían directamente al progenitor/tutor seleccionado.
  const requiereTutor = false;
  const seleccionaTutores = familia && elegido;
  const dobleFirmaEntrenadora = !familia && !!elegido && !requiereTutor && entrenadoraMenor;
  const sinFirmante = seleccionaTutores && quienes.length === 0;

  const cambiarTipo = (id) => {
    const p = PLANTILLAS.find((x) => x.id === id);
    if (p.grupo !== plantilla.grupo || p.id === "sancion_disciplinaria" || tipo === "sancion_disciplinaria") { setDestino(""); setQuienes([]); }
    setBuscarFirmante("");
    setTipo(id); setTitulo(p.titulo); setTexto(p.texto);
  };

  const crear = async () => {
    if (!elegido) return;
    setSaving(true);
    try {
      const datosBase = {
        tipo, grupo: plantilla.grupo, titulo, estado: "pendiente",
        ...(conSello && hayFirmaClub ? {
          club_sello_uri: firmaClub.sello_uri, club_firma_uri: firmaClub.firma_uri,
          club_firmante: [firmaClub.firmante_nombre, firmaClub.firmante_cargo].filter(Boolean).join(" · "),
        } : {}),
      };
      const crearFirma = async ({ email, nombre, textoFirmar, esMenor, jugadorId, jugadorNombre, rolFirmante }) => {
        await base44.entities.ContratoVoluntariado.create({
          ...datosBase,
          entrenador_email: email,
          entrenador_nombre: nombre,
          es_menor: !!esMenor,
          jugador_id: jugadorId,
          jugador_nombre: jugadorNombre,
          texto: textoFirmar,
          texto_hash: await sha256(textoFirmar),
          ...(rolFirmante ? { rol_firmante: rolFirmante } : {}),
        });
      };

      if (dobleFirmaEntrenadora) {
        // La casilla marca el documento como menor: al firmarlo, la aplicación solicita también la firma del tutor legal.
        const final = rellenar(texto, elegido.nombre, elegido.nombre);
        await crearFirma({
          email: elegido.email, nombre: elegido.nombre,
          textoFirmar: final, esMenor: true,
        });
      } else {
        const firmaPorTutor = familia;
        const firmantes = firmaPorTutor ? elegido.tutores.filter((t) => t.enApp && quienes.includes(t.email)) : [elegido];
        for (const f of firmantes) {
          const nombreParaDocumento = requiereTutor ? elegido.jugador.nombre : f.nombre;
          const final = rellenar(texto, nombreParaDocumento, elegido.jugador?.nombre);
          await crearFirma({
            email: f.email,
            nombre: firmaPorTutor ? (tipo === "autorizacion_imagen" && !elegido.menor ? elegido.jugador.nombre : `${elegido.jugador.nombre} (tutor legal · ${f.nombre})`) : elegido.nombre,
            textoFirmar: final, esMenor: esSancion ? true : (!familia && !!elegido.menor),
            jugadorId: elegido.jugador?.id, jugadorNombre: elegido.jugador?.nombre,
            rolFirmante: tipo === "autorizacion_imagen" ? (elegido.menor ? "tutor_legal" : "jugador_adulto") : undefined,
          });
        }
      }
      toast.success(esSancion
        ? "Sanción enviada de forma confidencial para firma del jugador y su tutor legal."
        : dobleFirmaEntrenadora
          ? "Documento preparado para doble firma: entrenadora y tutor legal."
          : "Documento enviado. Le aparecerá al abrir la app.");
      setDestino(""); setTexto(plantilla.texto); setEntrenadoraMenor(false);
      onCreated();
    } catch (error) {
      console.error("Error al crear documentos para firma", error);
      toast.error("No se pudieron enviar todos los documentos. Revisa los datos e inténtalo de nuevo.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bg-white rounded-xl border p-4 space-y-3">
      <h2 className="font-bold">Nuevo documento</h2>
      <Select value={tipo} onValueChange={cambiarTipo}>
        <SelectTrigger><SelectValue /></SelectTrigger>
        <SelectContent>
          {PLANTILLAS.map((p) => <SelectItem key={p.id} value={p.id}>{p.grupo === "staff" ? "👔 Staff · " : "👪 Familia · "}{p.titulo}</SelectItem>)}
        </SelectContent>
      </Select>
      {esSancion && <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">Documento disciplinario confidencial. Solo aparecerán jugadores menores con al menos un tutor que tenga acceso a la app. El texto lo introduces tú y se solicitarán las dos firmas: jugador y tutor legal.</div>}
      <div className="space-y-1">
        <Input
          value={buscarFirmante}
          onChange={(e) => setBuscarFirmante(e.target.value)}
          placeholder="Buscar por nombre de jugador o correo electrónico..."
          aria-label="Buscar jugador o correo electrónico"
        />
        {buscarFirmante && <p className="text-xs text-slate-500">{listaFiltrada.length} resultado(s)</p>}
      </div>
      <Select value={destino} onValueChange={elegir}>
        <SelectTrigger><SelectValue placeholder={familia ? "Elige el jugador (firma su familia)" : "Elige quién firma"} /></SelectTrigger>
        <SelectContent>
          {listaFiltrada.map((s) => (
            <SelectItem key={s.key} value={s.key}>
              {familia ? `${s.jugador.nombre} · ${s.email}` : `${s.nombre}${s.menor ? " · menor (firma en su panel y autoriza su tutor)" : ""}`}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {!familia && elegido && !elegido.menor && !requiereTutor && (
        <div className="rounded-lg border border-orange-200 bg-orange-50 p-3 space-y-2">
          <label className="flex items-start gap-2 text-sm font-medium">
            <Checkbox checked={entrenadoraMenor} onCheckedChange={(v) => setEntrenadoraMenor(!!v)} />
            <span>Esta entrenadora es menor de edad y necesita doble firma (la suya y la de su tutor legal).</span>
          </label>
          {entrenadoraMenor && <p className="text-xs text-slate-600">Al firmar el documento, se solicitarán también los datos y la firma del tutor legal.</p>}
        </div>
      )}
      {seleccionaTutores && (
        <div className="border rounded-lg p-3 space-y-2 bg-slate-50">
          <p className="text-sm font-semibold">{esSancion ? "Selecciona el tutor legal que recibirá la solicitud de firma" : "¿Quién tiene que firmar?"}</p>
          {elegido.tutores.map((t) => (
            <label key={t.email} className={`flex items-center gap-2 text-sm ${t.enApp ? "" : "opacity-50"}`}>
              <Checkbox disabled={!t.enApp} checked={quienes.includes(t.email)} onCheckedChange={() => toggleQuien(t.email)} />
              {t.nombre} · {t.email} {!t.enApp && <span className="text-red-600 text-xs">(no tiene la app, no le llegaría)</span>}
            </label>
          ))}
          {sinFirmante && <p className="text-xs text-red-600">Marca al menos un progenitor con la app.</p>}
        </div>
      )}
      <Input value={titulo} onChange={(e) => setTitulo(e.target.value)} placeholder="Título" />
      <Textarea rows={10} value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Texto del documento" />
      <label className={`flex items-center gap-2 text-sm ${hayFirmaClub ? "" : "opacity-50"}`}>
        <Checkbox disabled={!hayFirmaClub} checked={conSello} onCheckedChange={(v) => setConSello(!!v)} />
        Incluir sello y firma del club{!hayFirmaClub && " (súbelos arriba primero)"}
      </label>
      <Button disabled={!elegido || sinFirmante || !texto.trim() || saving} onClick={crear} className="w-full bg-orange-600 hover:bg-orange-700">
        {saving ? "Enviando..." : "Enviar para firmar"}
      </Button>
    </div>
  );
}