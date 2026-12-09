import React from "react";
import { motion } from "framer-motion";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Edit, Pin, Clock, Trash2, Eye, ChevronDown, ChevronUp, ShieldAlert, ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import { format, differenceInHours } from "date-fns";
import { es } from "date-fns/locale";
import ShareButtons from "../social/ShareButtons";
import ReadConfirmationPanel from "./ReadConfirmationPanel";
import LinkifiedText from "./LinkifiedText";

export default function AnnouncementCard({ announcement, onEdit, onDelete, isAdmin, onMarkAsRead, userEmail }) {
  const priorityConfig = {
    Urgente: {
      gradient: "from-red-600 to-red-700",
      icon: "🚨",
      bgColor: "bg-red-50",
      borderColor: "border-red-200"
    },
    Importante: {
      gradient: "from-orange-600 to-orange-700",
      icon: "⚠️",
      bgColor: "bg-orange-50",
      borderColor: "border-orange-200"
    },
    Normal: {
      gradient: "from-blue-600 to-blue-700",
      icon: "ℹ️",
      bgColor: "bg-blue-50",
      borderColor: "border-blue-200"
    }
  };

  const config = priorityConfig[announcement.prioridad] || priorityConfig.Normal;

  const isNew = announcement.fecha_publicacion 
    ? differenceInHours(new Date(), new Date(announcement.fecha_publicacion)) < 48
    : false;

  const isExpiringSoon = announcement.fecha_expiracion
    ? differenceInHours(new Date(announcement.fecha_expiracion), new Date()) < 72 && 
      differenceInHours(new Date(announcement.fecha_expiracion), new Date()) > 0
    : false;

  const isRead = announcement.leido_por?.some(l => l.email === userEmail);

  const [expanded, setExpanded] = React.useState(false);
  const contenido = announcement.contenido || "";
  // Mostrar botón "Ver más" si el texto es largo (más de ~200 chars o tiene varios saltos de línea)
  const necesitaExpandir = contenido.length > 200 || (contenido.match(/\n/g) || []).length >= 3;

  // Marcar como leído automáticamente cuando se renderiza (si no es admin)
  React.useEffect(() => {
    if (!isAdmin && !isRead && userEmail && onMarkAsRead) {
      onMarkAsRead(announcement);
    }
  }, []);

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.8 }}
      transition={{ duration: 0.3 }}
      className="relative"
    >
      <Card className={`border ${config.borderColor} ${config.bgColor} shadow-md hover:shadow-lg transition-all duration-200 overflow-hidden`}>
        {announcement.destacado && (
          <div className="absolute top-2 right-2 z-10">
            <Badge className="bg-yellow-500 text-white text-xs">
              <Pin className="w-3 h-3 mr-1" />
            </Badge>
          </div>
        )}

        {!isRead && !isAdmin && (
          <div className="absolute top-2 left-2 z-10">
            <Badge className="bg-green-600 text-white text-xs animate-pulse">
              <Eye className="w-3 h-3 mr-1" />
              NUEVO
            </Badge>
          </div>
        )}

        <div className={`bg-gradient-to-r ${config.gradient} p-3`}>
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-start gap-2 flex-1">
              <span className="text-2xl">{config.icon}</span>
              <div className="flex-1">
                <h3 className="text-base font-bold text-white leading-tight">
                  {(announcement.titulo || "").split(/(\*\*.*?\*\*|==.*?==)/g).map((parte, j) => {
                    if (parte.startsWith("**") && parte.endsWith("**")) return <strong key={j} className="font-extrabold">{parte.slice(2, -2)}</strong>;
                    if (parte.startsWith("==") && parte.endsWith("==")) return <span key={j} className="rounded bg-yellow-200 px-1 text-slate-900">{parte.slice(2, -2)}</span>;
                    return <React.Fragment key={j}>{parte}</React.Fragment>;
                  })}
                </h3>
              </div>
            </div>
          </div>
        </div>

        <CardContent className="p-3">
          {announcement.cartel_imagen_url && (
            <div className="mb-3 overflow-hidden rounded-xl border border-slate-200 bg-white">
              <a href={announcement.cartel_imagen_url} target="_blank" rel="noopener noreferrer" className="block" title="Abrir cartel a tamaño completo">
                <img
                  src={announcement.cartel_imagen_url}
                  alt={`Cartel del anuncio: ${announcement.titulo || ""}`}
                  loading="lazy"
                  className="mx-auto max-h-[680px] w-full object-contain"
                />
                <span className="block border-t border-slate-100 bg-slate-50 px-3 py-2 text-center text-xs font-semibold text-slate-600">Toca para ampliar el cartel</span>
              </a>
            </div>
          )}
          <div className={`text-sm text-slate-700 mb-2 leading-relaxed whitespace-pre-wrap break-words ${!expanded && necesitaExpandir ? "line-clamp-3" : ""}`}>
            {contenido.split("\n").map((linea, i) => {
              const esTitulo = linea.startsWith("## ");
              const textoLinea = esTitulo ? linea.slice(3) : linea;
              const partes = textoLinea.split(/(\*\*.*?\*\*|==.*?==)/g);
              return (
                <p key={i} className={esTitulo ? "text-base font-extrabold text-orange-700 my-1" : ""}>
                  {partes.map((parte, j) => {
                    if (parte.startsWith("**") && parte.endsWith("**")) return <strong key={j} className="font-extrabold"><LinkifiedText text={parte.slice(2, -2)} /></strong>;
                    if (parte.startsWith("==") && parte.endsWith("==")) return <mark key={j} className="rounded bg-yellow-200 px-1 font-semibold text-slate-900"><LinkifiedText text={parte.slice(2, -2)} /></mark>;
                    return <LinkifiedText key={j} text={parte} />;
                  })}
                </p>
              );
            })}
          </div>
          {necesitaExpandir && (
            <button
              type="button"
              onClick={() => setExpanded(!expanded)}
              className="text-xs font-bold text-blue-600 hover:text-blue-800 flex items-center gap-1 mb-2"
            >
              {expanded ? (<><ChevronUp className="w-3 h-3" /> Ver menos</>) : (<><ChevronDown className="w-3 h-3" /> Ver más</>)}
            </button>
          )}

          {announcement.cta_url && (
            <div className="mb-3">
              {announcement.cta_url.startsWith("http") ? (
                <Button asChild size="sm" className="bg-indigo-600 hover:bg-indigo-700 text-white h-8 text-xs">
                  <a href={announcement.cta_url} target="_blank" rel="noopener noreferrer">
                    {announcement.cta_texto || "Abrir enlace"}
                    <ArrowRight className="w-3 h-3 ml-1" />
                  </a>
                </Button>
              ) : (
                <Button asChild size="sm" className="bg-indigo-600 hover:bg-indigo-700 text-white h-8 text-xs">
                  <Link to={announcement.cta_url}>
                    {announcement.cta_texto || "Ir a la sección"}
                    <ArrowRight className="w-3 h-3 ml-1" />
                  </Link>
                </Button>
              )}
            </div>
          )}

          <div className="flex flex-wrap gap-1 pt-2 border-t border-slate-200">
            <Badge variant="outline" className="text-[10px] px-1.5 py-0">
              {announcement.destinatarios_tipo}
            </Badge>
            
            {announcement.fecha_publicacion && (
              <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                {format(new Date(announcement.fecha_publicacion), "dd MMM", { locale: es })}
              </Badge>
            )}

            {isExpiringSoon && (
              <Badge className="bg-orange-500 text-white text-[10px] px-1.5 py-0">
                <Clock className="w-2 h-2 mr-1" />
                Expira pronto
              </Badge>
            )}

            {announcement.requiere_confirmacion && (
              <Badge className="bg-red-600 text-white text-[10px] px-1.5 py-0">
                <ShieldAlert className="w-2 h-2 mr-1" />
                Confirmación obligatoria
              </Badge>
            )}
          </div>

          {isAdmin && announcement.requiere_confirmacion && (
            <ReadConfirmationPanel announcement={announcement} />
          )}

          <div className="mt-3 pt-2 border-t border-slate-200">
            <ShareButtons 
              title={announcement.titulo}
              description={announcement.contenido.substring(0, 100)}
            />
          </div>

          {isAdmin && (onEdit || onDelete) && (
            <div className="flex gap-2 mt-2">
              {onEdit && (
                <Button
                  onClick={() => onEdit(announcement)}
                  variant="outline"
                  size="sm"
                  className="flex-1 h-7 text-xs"
                >
                  <Edit className="w-3 h-3 mr-1" />
                  Editar
                </Button>
              )}
              {onDelete && (
                <Button
                  onClick={() => onDelete(announcement)}
                  variant="destructive"
                  size="sm"
                  className="h-7 text-xs"
                >
                  <Trash2 className="w-3 h-3" />
                </Button>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </motion.div>
  );
}