import React, { useState, useEffect, useRef, useCallback } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { MessageCircle, Users, Search, X, FileText, Download, Play, Pause, Smile, UserCircle } from "lucide-react";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { parseChatDate } from "@/lib/chatDate";
import { toast } from "sonner";
import PollMessage from "../components/chat/PollMessage";
import LocationMessage from "../components/chat/LocationMessage";
import EscalateToCoordinatorButton from "../components/coach/EscalateToCoordinatorButton";
import ChatGalleryButton from "@/components/chat/ChatGalleryButton";
import CoachProfilePreview from "../components/coach/CoachProfilePreview";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import UnifiedChatInput from "../components/chat/UnifiedChatInput";
import { useImageUpload } from "../components/utils/useImageUpload";
import EmojiScaler from "../components/chat/EmojiScaler";
import ChatImageBubble from "../components/chat/ChatImageBubble";
import ChatAudioBubble from "../components/chat/ChatAudioBubble";
import { useChatUnreadCounts } from "../components/chat/useChatUnreadCounts";
import ChatMessageActions from "../components/chat/ChatMessageActions";
import EditMessageDialog from "../components/chat/EditMessageDialog";
import ReadTicks from "../components/chat/ReadTicks";
import NewMessageButton from "../components/chat/NewMessageButton";
import ChatLocationDialog from "../components/chat/ChatLocationDialog";
import ChatPollDialog from "../components/chat/ChatPollDialog";
import { mentionCandidates } from "@/lib/chatMentions";
import { uploadChatImage } from "@/components/chat/uploadChatImage";
import useMentionNames from "@/hooks/useMentionNames";
import { newClientId, isNetworkError, queueChatMessage } from "@/lib/chatQueue";
import ChatPendingBanner from "@/components/chat/ChatPendingBanner";
import ListaMessage from "@/components/chat/ListaMessage";
import ChatListaDialog from "@/components/chat/ChatListaDialog";


const REACTIONS = ["👍", "❤️", "😊", "👏", "🎉", "⚽"];

// Normalización de categorías (ignora paréntesis/acentos y espacios)
const normalizeCategory = (s) =>
  (s || "")
    .toString()
    .replace(/\(.*?\)/g, "")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();

import { toGroupId } from "@/lib/chatGroupId";

export default function ParentCoachChat() {
  const [user, setUser] = useState(null);
  const [myPlayers, setMyPlayers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [lockedCategory, setLockedCategory] = useState(null);
  const { counts, markRead, clearActiveChat } = useChatUnreadCounts(user);
  const [uploading, setUploading] = useState(false);
  const [uploadingImage, uploadFile] = useImageUpload();
  const [searchTerm, setSearchTerm] = useState("");
  const [showSearch, setShowSearch] = useState(false);
  const [showImagePreview, setShowImagePreview] = useState(null);
  const [playingAudio, setPlayingAudio] = useState(null);
  const [showReactions, setShowReactions] = useState(null);
  const [editDialogMsg, setEditDialogMsg] = useState(null);
  const [replyingTo, setReplyingTo] = useState(null);
  const [categoryCoach, setCategoryCoach] = useState(null);
  const teamMentionNames = useMentionNames("equipo", selectedCategory);
  const messagesEndRef = useRef(null);
  const audioRef = useRef(null);
  const queryClient = useQueryClient();

  const categoryKey = toGroupId(selectedCategory || "");

  // Obtener entrenador de la categoría desde CoachSettings (debe declararse ANTES del useEffect que lo usa)
  const { data: coachSettings } = useQuery({
    queryKey: ['coachSettings', selectedCategory],
    queryFn: async () => {
      if (!selectedCategory) return null;
      const allSettings = await base44.entities.CoachSettings.list('-updated_date', 50);
      return allSettings.find(s => (s.categorias_entrena || []).includes(selectedCategory)) || null;
    },
    enabled: !!selectedCategory,
    staleTime: 120000,
  });

  useEffect(() => {
    let cancelled = false;
    const fetchUser = async (attempt = 0) => {
      try {
        const currentUser = await base44.auth.me();
        if (cancelled) return;
        setUser(currentUser);

        const allPlayers = await base44.entities.Player.filter({
          $or: [
            { email_padre: currentUser.email },
            { email_tutor_2: currentUser.email },
            { email_jugador: currentUser.email }
          ],
          activo: true
        });
        if (cancelled) return;
        setMyPlayers(allPlayers);
        
        if (allPlayers.length > 0 && !selectedCategory) {
          const urlParams = new URLSearchParams(window.location.search);
          const urlCategory = urlParams.get('category');
          if (urlCategory && allPlayers.some(p => [p.categoria_principal, p.deporte, ...(Array.isArray(p.categorias) ? p.categorias : [])].filter(Boolean).includes(urlCategory))) {
            setSelectedCategory(urlCategory);
            setLockedCategory(urlCategory);
          } else {
            const firstCat = allPlayers[0].categoria_principal || allPlayers[0].deporte;
            setSelectedCategory(firstCat);
          }
        }
        setLoading(false);
      } catch (error) {
        if (cancelled) return;
        const is429 = error?.status === 429 || error?.message?.includes('Rate limit');
        if (is429 && attempt < 3) {
          const delay = Math.min(5000, 1500 * Math.pow(2, attempt));
          console.log(`⏳ Chat: rate limited, reintentando en ${delay}ms...`);
          setTimeout(() => fetchUser(attempt + 1), delay);
          return;
        }
        console.error("Error loading chat:", error);
        setLoading(false);
      }
    };
    fetchUser();
    return () => { cancelled = true; };
  }, []);

  // Actualizar entrenador de la categoría cuando cambie coachSettings
  useEffect(() => {
    if (selectedCategory && coachSettings) {
      setCategoryCoach({
        full_name: coachSettings.entrenador_nombre || coachSettings.entrenador_email,
        email: coachSettings.entrenador_email,
        foto_perfil_url: coachSettings.foto_perfil_url,
        bio_entrenador: coachSettings.bio_entrenador,
        telefono_contacto: coachSettings.telefono_contacto,
        categorias_entrena: coachSettings.categorias_entrena,
        mostrar_email_publico: coachSettings.mostrar_email_publico,
        mostrar_telefono_publico: coachSettings.mostrar_telefono_publico,
      });
    } else {
      setCategoryCoach(null);
    }
  }, [selectedCategory, coachSettings]);

  // Obtener mensajes SOLO del grupo seleccionado
  const { data: messages = [], isLoading: messagesLoading } = useQuery({
    queryKey: ['coachParentChatMessages', categoryKey],
    queryFn: async () => {
      if (!user || !selectedCategory) return [];
      // Leer vía backend service-role: el RLS de ChatMessage depende de campos de usuario
      // (categorias_hijos/categorias_entrena) desincronizados con el grupo_id real, lo que
      // impedía leer. El backend resuelve el acceso con los jugadores/categorías reales.
      const { data } = await base44.functions.invoke('chatGetTeamMessages', { categoria: selectedCategory });
      const server = data?.messages || [];
      // Conservar mensajes recién enviados que el servidor aún no devuelve (consistencia eventual)
      const gid = toGroupId(selectedCategory);
      const cached = queryClient.getQueryData(['coachParentChatMessages', gid]) || [];
      const serverIds = new Set(server.map(m => m.id));
      const now = Date.now();
      // Conservar mis mensajes recientes hasta 5 min (como WhatsApp): aunque el
      // servidor aún no los devuelva por consistencia eventual, no deben desaparecer.
      const pendientes = cached.filter(m =>
        !serverIds.has(m.id) &&
        m.remitente_email === user?.email &&
        m.created_date && (now - new Date(m.created_date).getTime() < 300000)
      );
      if (pendientes.length > 0) {
        return [...server, ...pendientes].sort((a, b) => new Date(a.created_date) - new Date(b.created_date));
      }
      return server;
    },
    enabled: !!user && !!selectedCategory,
    // Revalidar periódicamente: la suscripción realtime puede no llegar a todos los móviles/PWA.
    refetchInterval: 10000,
    refetchIntervalInBackground: false,
    // Recargar al entrar/cambiar de categoría y al reconectar: así aparecen
    // los mensajes que pudieran haberse perdido (app en segundo plano, sin red…).
    refetchOnMount: 'always',
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
    staleTime: 0,
  });

  // REAL-TIME: Suscripción a mensajes del grupo activo
  useEffect(() => {
    if (!user || !categoryKey) return;
    
    const unsub = base44.entities.ChatMessage.subscribe((event) => {
      // Match by normalized grupo_id OR by deporte name
      const eventGid = toGroupId(event.data?.grupo_id || event.data?.deporte || '');
      if (eventGid === categoryKey && event.data?.remitente_email !== user.email) {
        queryClient.invalidateQueries({ queryKey: ['coachParentChatMessages', categoryKey] });
      }
    });
    
    return unsub;
  }, [user?.email, categoryKey, queryClient]);

  const getUnreadCountByCategory = (categoria) => {
    if (!user) return 0;
    const key = toGroupId(categoria);
    // 1) Usa el contador oficial del backend (evita parpadeos)
    const backendCount = counts?.team_chats?.[key];
    if (typeof backendCount === 'number') return backendCount;
    // 2) Fallback con mensajes locales si aún no tenemos el mapeo
    const normCat = normalizeCategory(categoria);
    return messages.filter(m => {
      const normMsgCat = normalizeCategory(m.deporte || "");
      const matchGroup = m.grupo_id && m.grupo_id === key;
      const matchName = normMsgCat && (normMsgCat === normCat || normMsgCat.startsWith(normCat) || normCat.startsWith(normMsgCat));
      return (matchGroup || matchName) &&
        (m.tipo === 'entrenador_a_grupo' || m.tipo === 'padre_a_grupo') &&
        (!m.leido_por || !m.leido_por.some(lp => lp.email === user.email));
    }).length;
  };

  // Marcar como leído cada vez que se entra en una categoría (con lógica anti-parpadeo en el hook)
  useEffect(() => {
    if (!user?.email || !selectedCategory) return;
    const gid = toGroupId(selectedCategory);
    if (gid) {
      markRead('team', gid);
    }
  }, [user?.email, selectedCategory]);

  // Al salir del chat, limpiar el chat activo para que vuelvan a contar los +1
  useEffect(() => {
    return () => {
      try { clearActiveChat(); } catch {}
    };
  }, []);

  // messages ya viene filtrado por grupo_id desde la query
  const categoryMessages = [...messages].sort((a, b) => new Date(a.created_date) - new Date(b.created_date));

  const visibleMessages = categoryMessages.filter(m => !m.eliminado);
  const filteredMessages = searchTerm 
    ? visibleMessages.filter(m => m.mensaje?.toLowerCase().includes(searchTerm.toLowerCase()))
    : visibleMessages;

  // Solo bajar solo si ya estabas abajo; si estás leyendo arriba, mostrar botón de nuevos
  const [atBottom, setAtBottom] = useState(true);
  const [newCount, setNewCount] = useState(0);
  const prevCountRef = useRef(0);
  const handleScroll = (e) => {
    const { scrollTop, scrollHeight, clientHeight } = e.target;
    const bottom = scrollHeight - scrollTop - clientHeight < 100;
    setAtBottom(bottom);
    if (bottom) setNewCount(0);
  };
  useEffect(() => {
    prevCountRef.current = 0;
    setAtBottom(true);
    setNewCount(0);
  }, [selectedCategory]);
  useEffect(() => {
    const nuevos = messages.length - prevCountRef.current;
    prevCountRef.current = messages.length;
    if (atBottom) {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    } else if (nuevos > 0) {
      setNewCount(c => c + nuevos);
    }
  }, [messages]);



  const DIAS_SEMANA = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];

  const sendMessageMutation = useMutation({
    onMutate: async (messageData) => {
      const gid = toGroupId(selectedCategory || "");
      await queryClient.cancelQueries({ queryKey: ['coachParentChatMessages', gid] });
      const previousMessages = queryClient.getQueryData(['coachParentChatMessages', gid]);

      const optimisticMessage = {
        id: `temp-${Date.now()}`,
        mensaje: messageData.mensaje,
        tipo: "padre_a_grupo",
        remitente_email: user.email,
        remitente_nombre: user.full_name,
        adjuntos: messageData.adjuntos || [],
        archivos_adjuntos: messageData.adjuntos || [],
        audio_url: messageData.audio_url,
        audio_duracion: messageData.audio_duracion,
        respuesta_a: messageData.respuesta_a,
        mensaje_citado: messageData.mensaje_citado,
        created_date: new Date().toISOString(),
        grupo_id: gid,
        deporte: selectedCategory,
        leido_por: [{ email: user.email, nombre: user.full_name, fecha: new Date().toISOString() }],
      };

      queryClient.setQueryData(['coachParentChatMessages', gid], (old = []) => [...old, optimisticMessage]);
      return { previousMessages, tempId: optimisticMessage.id, gid };
    },
    onError: (err, vars, context) => {
      if (context?.previousMessages) {
        queryClient.setQueryData(['coachParentChatMessages', context.gid], context.previousMessages);
      }
      toast.error("Error al enviar mensaje");
    },
    mutationFn: async (messageData) => {
       const gid = toGroupId(selectedCategory || "");

       const payload = {
         client_id: newClientId(),
         tipo: "padre_a_grupo",
         remitente_email: user.email,
         remitente_nombre: user.full_name,
         mensaje: messageData.mensaje,
         audio_url: messageData.audio_url,
         audio_duracion: messageData.audio_duracion,
         archivos_adjuntos: messageData.adjuntos || [],
         ...(messageData.ubicacion ? { ubicacion: messageData.ubicacion } : {}),
         ...(messageData.encuesta ? { encuesta: messageData.encuesta } : {}),
         ...(messageData.lista ? { lista: messageData.lista } : {}),
         ...(messageData.respuesta_a ? { respuesta_a: messageData.respuesta_a } : {}),
         ...(messageData.mensaje_citado ? { mensaje_citado: messageData.mensaje_citado } : {}),
         grupo_id: gid,
         deporte: selectedCategory,
         leido_por: [{ email: user.email, nombre: user.full_name, fecha: new Date().toISOString() }],
       };
       let newMessage;
       try {
         newMessage = await base44.entities.ChatMessage.create(payload);
       } catch (err) {
         if (!isNetworkError(err)) throw err;
         // Sin cobertura: se guarda en el móvil y se enviará solo
         queueChatMessage(payload);
         return { ...payload, id: `pending-${payload.client_id}`, created_date: new Date().toISOString() };
       }

       // Avisar a los entrenadores en SEGUNDO PLANO: no retrasa ni hace fallar el envío
       const categoriaEnvio = selectedCategory;
       const textoAviso = messageData.mensaje || "Archivo en el chat";
       (async () => {
         const allSettings = await base44.entities.CoachSettings.list();
         const categoryShort = categoriaEnvio.replace('Fútbol ', '').replace(' (Mixto)', '');
         await Promise.all(allSettings
           .filter(s => s.categorias_entrena?.includes(categoriaEnvio) && s.entrenador_email && s.entrenador_email !== user.email)
           .map(coach => base44.entities.AppNotification.create({
             usuario_email: coach.entrenador_email,
             titulo: `⚽ ${categoryShort}: Mensaje de ${user.full_name}`,
             mensaje: `${textoAviso.substring(0, 100)}${textoAviso.length > 100 ? '...' : ''}`,
             tipo: "importante",
             icono: "⚽",
             enlace: "CoachParentChat",
             vista: false
           })));
       })().catch(e => console.log('Error notificando al entrenador:', e));

       return newMessage;
    },
    onSuccess: async (createdMessage, vars, context) => {
      const gid = context?.gid || toGroupId(selectedCategory || "");
      // Cancelar cualquier refetch en vuelo para que no pise el merge de abajo
      // (un refetch que termine después borraría el mensaje recién enviado).
      await queryClient.cancelQueries({ queryKey: ['coachParentChatMessages', gid] });
      // Reemplazar el mensaje optimista por el real en la caché.
      queryClient.setQueryData(['coachParentChatMessages', gid], (old = []) => {
        if (!old || old.length === 0) return [createdMessage];
        const replaced = old.map(m => (m.id === context?.tempId ? createdMessage : m));
        // Si por cualquier motivo no estaba el optimista, añadirlo
        if (!replaced.some(m => m.id === createdMessage.id)) replaced.push(createdMessage);
        return replaced;
      });
      setReplyingTo(null);
    },
  });

  const votePollMutation = useMutation({
    mutationFn: async ({ messageId, optionIndex }) => {
      await base44.functions.invoke('chatMessageInteract', { action: 'vote', messageId, optionIndex });
    },
    onError: () => toast.error("No se pudo registrar el voto"),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['coachParentChatMessages', categoryKey] });
      toast.success("Voto registrado");
    },
  });

  const editMessageMutation = useMutation({
    mutationFn: ({ id, mensaje }) =>
      base44.functions.invoke('chatMessageInteract', { action: 'edit', messageId: id, mensaje }),
    onMutate: ({ id, mensaje }) => {
      queryClient.setQueryData(['coachParentChatMessages', categoryKey], (old = []) =>
        old.map(m => (m.id === id ? { ...m, mensaje, editado: true } : m)));
    },
    onError: () => toast.error("No se pudo editar el mensaje"),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['coachParentChatMessages', categoryKey] }),
  });

  const deleteMessageMutation = useMutation({
    mutationFn: async (messageId) => {
      await base44.functions.invoke('chatMessageInteract', { action: 'delete', messageId });
    },
    onMutate: (messageId) => {
      queryClient.setQueryData(['coachParentChatMessages', categoryKey], (old = []) =>
        old.map(m => (m.id === messageId ? { ...m, eliminado: true } : m)));
    },
    onError: () => {
      toast.error("No se pudo borrar el mensaje");
      queryClient.invalidateQueries({ queryKey: ['coachParentChatMessages', categoryKey] });
    },
    onSuccess: () => {
      toast.success("Mensaje eliminado");
      queryClient.invalidateQueries({ queryKey: ['coachParentChatMessages', categoryKey] });
    },
  });

  const addReaction = async (messageId, emoji) => {
    try {
      await base44.functions.invoke('chatMessageInteract', { action: 'react', messageId, emoji });
    } catch {
      toast.error("No se pudo guardar la reacción");
    }

    queryClient.invalidateQueries({ queryKey: ['coachParentChatMessages', categoryKey] });
    setShowReactions(null);
  };

  const [showLocationDlg, setShowLocationDlg] = useState(false);
  const [showPollDlg, setShowPollDlg] = useState(false);
  const [showListaDlg, setShowListaDlg] = useState(false);
  const handleSendMessage = useCallback((messageData) => {
    if (replyingTo) {
      messageData.respuesta_a = replyingTo.id;
      messageData.mensaje_citado = {
        autor_nombre: replyingTo.remitente_nombre,
        mensaje: (replyingTo.mensaje || (replyingTo.audio_url ? "🎤 Audio" : "📎 Archivo")).substring(0, 100)
      };
    }
    sendMessageMutation.mutate(messageData);
  }, [sendMessageMutation, replyingTo]);

  // Subida de imágenes/archivos (lo que antes faltaba en el lado familia)
  const handleFileUpload = async (e) => {
    const files = Array.from(e.target.files);
    setUploading(true);
    try {
      const uploaded = [];
      for (const file of files) {
        const isImage = file.type?.startsWith('image/') || /\.(jpe?g|png|webp|heic|heif)$/i.test(file.name || '');
        if (isImage) {
          const url = (await uploadChatImage(file)).url;
          if (url) uploaded.push({ url, nombre: file.name, tipo: 'image/jpeg', tamano: file.size });
        } else {
          const { file_url } = await base44.integrations.Core.UploadFile({ file });
          uploaded.push({ url: file_url, nombre: file.name, tipo: file.type, tamano: file.size });
        }
      }
      if (uploaded.length > 0) toast.success("Archivos adjuntados");
      return uploaded;
    } catch (error) {
      toast.error(error?.message || "Error al subir archivos");
      return [];
    } finally {
      setUploading(false);
    }
  };

  const handleCameraCapture = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return null;
    setUploading(true);
    try {
      const url = (await uploadChatImage(file)).url;
      if (!url) return null;
      toast.success("Foto capturada");
      return { url, nombre: file.name, tipo: 'image/jpeg', tamano: file.size };
    } catch (error) {
      toast.error(error?.message || "Error al capturar foto");
      return null;
    } finally {
      setUploading(false);
    }
  };

  const togglePlayAudio = (audioUrl) => {
    if (playingAudio === audioUrl) {
      audioRef.current?.pause();
      setPlayingAudio(null);
    } else {
      if (audioRef.current) {
        audioRef.current.src = audioUrl;
        audioRef.current.play();
        setPlayingAudio(audioUrl);
      }
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-2"></div>
          <p className="text-slate-500 text-sm">Cargando chat...</p>
        </div>
      </div>
    );
  }

  if (!user || myPlayers.length === 0) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="text-center max-w-md">
          <MessageCircle className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <p className="text-slate-600 font-semibold mb-2">No hay jugadores registrados</p>
          <p className="text-slate-500 text-sm">Para acceder al chat del entrenador, primero debes tener jugadores activos registrados.</p>
        </div>
      </div>
    );
    }

    const categories = Array.from(new Map(
      myPlayers
        .flatMap(p => [p.categoria_principal, p.deporte, ...(Array.isArray(p.categorias) ? p.categorias : [])])
        .filter(Boolean)
        .map(cat => [normalizeCategory(cat), cat])
    ).values());

    // ====== Render mensajes (compartido mobile y desktop) ======
    const renderMessages = () => (
      <div className="flex-1 flex flex-col overflow-hidden min-h-0">
        {!atBottom && newCount > 0 && (
          <NewMessageButton
            onClick={() => { messagesEndRef.current?.scrollIntoView({ behavior: "smooth" }); setNewCount(0); }}
            unreadCount={newCount}
          />
        )}
        <div className="flex-1 overflow-y-auto px-3 py-2 space-y-0 min-h-0" style={{backgroundColor: '#E5DDD5'}} onScroll={handleScroll}>
          {filteredMessages.length === 0 ? (
            <div className="text-center py-8">
              <MessageCircle className="w-10 h-10 text-slate-300 mx-auto mb-2" />
              <p className="text-slate-500 text-sm">{searchTerm ? "No se encontraron mensajes" : "Aún no hay mensajes"}</p>
            </div>
          ) : (
            filteredMessages.map((msg, idx) => {
              const showDateSeparator = idx === 0 || 
                parseChatDate(filteredMessages[idx - 1].created_date).toDateString() !== 
                parseChatDate(msg.created_date).toDateString();
              const dateLabel = parseChatDate(msg.created_date).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });
              const isMine = msg.remitente_email === user.email;
              const isCoach = msg.tipo === "entrenador_a_grupo";
              const sameAuthorRun = !showDateSeparator && filteredMessages[idx - 1]?.remitente_email === msg.remitente_email;
              const showAuthor = !isMine && !sameAuthorRun;

              return (
                <React.Fragment key={msg.id}>
                  {showDateSeparator && (
                    <div className="flex justify-center my-4">
                      <div className="bg-white px-4 py-1 rounded-full text-xs text-slate-600 shadow-sm">{dateLabel}</div>
                    </div>
                  )}
                  <div className={`flex ${isMine ? 'justify-end mr-2' : 'justify-start ml-2'} group ${sameAuthorRun ? 'mt-0.5' : 'mt-2'}`}>
                    {(msg.mensaje || msg.audio_url || msg.archivos_adjuntos?.length > 0) && !msg.encuesta && !msg.poll && !msg.lista && !msg.ubicacion && (
                      <div className="max-w-[72%] rounded-2xl px-3 py-2 relative" style={{
                        fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
                        fontSize: '15px', lineHeight: '1.4', fontWeight: 400, wordWrap: 'break-word', whiteSpace: 'pre-wrap',
                        backgroundColor: isMine ? '#DCF8C6' : '#FFFFFF', boxShadow: '0 1px 0.5px rgba(0,0,0,0.13)'
                      }}>
                        <div className="flex items-center justify-between gap-1 mb-1">
                          <div className={`flex items-center gap-1 ${showAuthor ? '' : 'hidden'}`}>
                            <p className={`text-xs font-semibold ${isCoach ? 'text-green-700' : 'text-blue-700'}`}>{isCoach ? '🏃 ' : ''}{msg.remitente_nombre}</p>
                            {isCoach && <Badge className="text-[10px] bg-green-500 px-1 py-0 h-4">Entrenador</Badge>}
                          </div>
                          <div className="ml-auto" />
                          <ChatMessageActions message={msg} isMine={isMine} onReply={(m) => setReplyingTo(m)} onEdit={(m) => setEditDialogMsg(m)} onDelete={(m) => deleteMessageMutation.mutate(m.id)} />
                        </div>
                        {msg.mensaje_citado && (
                          <div className="mb-2 p-2 rounded border-l-2 bg-slate-100 border-slate-400">
                            <p className="text-xs opacity-70">{msg.mensaje_citado.autor_nombre}</p>
                            <p className="text-xs italic truncate">{msg.mensaje_citado.mensaje}</p>
                          </div>
                        )}
                        {msg.mensaje && <p style={{fontSize: '15px', lineHeight: '1.4', whiteSpace: 'pre-wrap', wordWrap: 'break-word'}}><EmojiScaler content={msg.mensaje} currentUserName={user?.full_name} /></p>}
                        {msg.audio_url && <div className="mt-1"><ChatAudioBubble url={msg.audio_url} duration={msg.audio_duracion} isMine={isMine} /></div>}
                        {(() => {
                          const attachments = msg.archivos_adjuntos || [];
                          const images = attachments.filter(f => f.tipo?.startsWith('image/') || f.url?.match(/\.(jpg|jpeg|png|gif|webp)$/i));
                          const audios = attachments.filter(f => f.tipo?.startsWith('audio/'));
                          const files = attachments.filter(f => !f.tipo?.startsWith('image/') && !f.tipo?.startsWith('audio/'));
                          return (
                            <>
                              {images.length > 0 && <div className="mt-1"><ChatImageBubble images={images} isMine={isMine} /></div>}
                              {audios.map((file, i) => <div key={`a-${i}`} className="mt-1"><ChatAudioBubble url={file.url} duration={file.duracion} isMine={isMine} /></div>)}
                              {files.length > 0 && <div className="mt-1 space-y-1">{files.map((file, i) => (
                                <a key={i} href={file.url} target="_blank" rel="noopener noreferrer" className={`flex items-center gap-2 text-xs p-2 rounded ${isMine ? 'bg-black/5' : 'bg-slate-100'}`}>
                                  <FileText className="w-3 h-3" /><span className="flex-1 truncate">{file.nombre}</span><Download className="w-3 h-3" />
                                </a>
                              ))}</div>}
                            </>
                          );
                        })()}
                        {msg.reacciones?.length > 0 && <EmojiScaler reactions={msg.reacciones} />}
                        <div className="flex items-center gap-1 justify-end mt-1">
                          <p style={{fontSize: '11px', opacity: 0.6}}>{format(parseChatDate(msg.created_date), "HH:mm", { locale: es })}</p>
                          {isMine && <ReadTicks message={msg} senderEmail={user.email} />}
                          <Button size="sm" variant="ghost" className="opacity-50 hover:opacity-100 h-5 w-5 p-0 text-slate-600" onClick={() => setShowReactions(msg.id)}>
                            <Smile className="w-3 h-3" />
                          </Button>
                        </div>
                        {showReactions === msg.id && (
                          <div className="absolute bottom-full mb-2 right-0 bg-white rounded-lg shadow-xl p-2 flex gap-2 z-10 border">
                            {REACTIONS.map(emoji => (<button key={emoji} onClick={() => addReaction(msg.id, emoji)} className="text-2xl hover:scale-125 transition-transform">{emoji}</button>))}
                            <button onClick={() => setShowReactions(null)} className="ml-2 text-slate-400"><X className="w-4 h-4" /></button>
                          </div>
                        )}
                      </div>
                    )}
                    {(msg.encuesta || msg.poll) && (
                      <div className="w-full max-w-[85%] rounded-2xl p-2" style={{ backgroundColor: isMine ? '#DCF8C6' : '#FFFFFF', boxShadow: '0 1px 0.5px rgba(0,0,0,0.13)' }}>
                        <div className="mb-1 px-2"><p className={`text-xs font-semibold ${isCoach ? 'text-green-700' : 'text-blue-700'}`}>{isMine ? 'Tú' : `${isCoach ? '🏃 ' : ''}${msg.remitente_nombre}`}</p></div>
                        <PollMessage encuesta={msg.encuesta || msg.poll} messageId={msg.id} userEmail={user.email} userName={user.full_name} onVote={(msgId, optionIdx) => votePollMutation.mutate({ messageId: msgId, optionIndex: optionIdx })} isCreator={msg.remitente_email === user.email} />
                        <p className="text-xs text-slate-500 mt-1 px-2">{format(parseChatDate(msg.created_date), "HH:mm", { locale: es })}</p>
                      </div>
                    )}
                    {msg.lista && (
                      <div className="w-full max-w-[85%] rounded-2xl p-2" style={{ backgroundColor: isMine ? '#DCF8C6' : '#FFFFFF', boxShadow: '0 1px 0.5px rgba(0,0,0,0.13)' }}>
                        <div className="mb-1 px-2"><p className={`text-xs font-semibold ${isCoach ? 'text-green-700' : 'text-blue-700'}`}>{isMine ? 'Tú' : `${isCoach ? '🏃 ' : ''}${msg.remitente_nombre}`}</p></div>
                        <ListaMessage lista={msg.lista} messageId={msg.id} userEmail={user.email} isCreator={msg.remitente_email === user.email} isAdmin={user.role === 'admin'} onChanged={() => queryClient.invalidateQueries({ queryKey: ['coachParentChatMessages', categoryKey] })} />
                        <p className="text-xs text-slate-500 mt-1 px-2">{format(parseChatDate(msg.created_date), "HH:mm", { locale: es })}</p>
                      </div>
                    )}
                    {msg.ubicacion && (
                      <div className="w-full max-w-[85%] rounded-2xl p-2" style={{ backgroundColor: isMine ? '#DCF8C6' : '#FFFFFF', boxShadow: '0 1px 0.5px rgba(0,0,0,0.13)' }}>
                        <div className="mb-1 px-2"><p className={`text-xs font-semibold ${isCoach ? 'text-green-700' : 'text-blue-700'}`}>{isMine ? 'Tú' : `${isCoach ? '🏃 ' : ''}${msg.remitente_nombre}`}</p></div>
                        <LocationMessage ubicacion={msg.ubicacion} />
                        <p className="text-xs text-slate-500 mt-1 px-2">{format(parseChatDate(msg.created_date), "HH:mm", { locale: es })}</p>
                      </div>
                    )}
                  </div>
                </React.Fragment>
              );
            })
          )}
          <div ref={messagesEndRef} />
        </div>
        {replyingTo && (
          <div className="mx-2 mb-1 p-2 rounded-lg bg-blue-50 border-l-4 border-blue-600 flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-blue-900">Respondiendo a {replyingTo.remitente_nombre || "mensaje"}</p>
              <p className="text-xs text-blue-700 truncate">{replyingTo.mensaje || (replyingTo.audio_url ? "🎤 Audio" : "📎 Archivo")}</p>
            </div>
            <Button size="sm" variant="ghost" onClick={() => setReplyingTo(null)} className="h-6 w-6 p-0">
              <X className="w-3 h-3" />
            </Button>
          </div>
        )}
        <ChatPendingBanner grupoId={toGroupId(selectedCategory || "")} />
        <UnifiedChatInput mentionCandidates={mentionCandidates(messages, user?.full_name, [categoryCoach?.full_name, ...teamMentionNames])} onSendMessage={handleSendMessage} onFileUpload={handleFileUpload} onCameraCapture={handleCameraCapture} onLocationClick={() => setShowLocationDlg(true)} onPollClick={() => setShowPollDlg(true)} onListClick={() => setShowListaDlg(true)} uploading={uploading || uploadingImage} placeholder="Escribe tu mensaje..." />
        <ChatLocationDialog open={showLocationDlg} onOpenChange={setShowLocationDlg} onSend={handleSendMessage} />
        <ChatPollDialog open={showPollDlg} onOpenChange={setShowPollDlg} onSend={handleSendMessage} />
        <ChatListaDialog open={showListaDlg} onOpenChange={setShowListaDlg} onSend={handleSendMessage} />
      </div>
    );

    return (
    <>
      <audio ref={audioRef} onEnded={() => setPlayingAudio(null)} />

      {showImagePreview && (
        <div className="fixed inset-0 z-[200] bg-black/90 flex items-center justify-center p-4" onClick={() => setShowImagePreview(null)}>
          <img src={showImagePreview} alt="Preview" className="max-w-full max-h-full rounded" onClick={e => e.stopPropagation()} />
          <Button variant="ghost" size="icon" onClick={() => setShowImagePreview(null)} className="absolute top-4 right-4 text-white hover:bg-white/20"><X className="w-6 h-6" /></Button>
        </div>
      )}

      {/* ====== Mismo diseño móvil/desktop, centrado en PC ====== */}
      <div className="fixed inset-0 flex flex-col overflow-hidden pt-[100px] lg:pt-0 lg:static lg:h-[calc(100vh-0px)]">
        <Card className="border-blue-200 shadow-lg h-full flex flex-col overflow-hidden rounded-none lg:rounded-lg">
          <CardHeader className="bg-gradient-to-r from-blue-600 to-blue-700 text-white p-2 flex-shrink-0">
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2 text-sm"><MessageCircle className="w-4 h-4" /> Chat Entrenador</CardTitle>
              <div className="flex items-center gap-1">
                {categoryCoach && (
                  <Dialog>
                    <DialogTrigger asChild>
                      <button className="flex items-center gap-1.5 bg-white/20 hover:bg-white/30 rounded-full px-2.5 py-1 transition-colors">
                        {categoryCoach.foto_perfil_url ? (
                          <img src={categoryCoach.foto_perfil_url} alt="" className="w-5 h-5 rounded-full object-cover" />
                        ) : (
                          <UserCircle className="w-4 h-4" />
                        )}
                        <span className="text-xs font-medium truncate max-w-[80px]">{categoryCoach.full_name?.split(' ')[0]}</span>
                      </button>
                    </DialogTrigger>
                    <DialogContent className="p-0 max-w-sm">
                      <CoachProfilePreview coach={categoryCoach} defaultOpen />
                    </DialogContent>
                  </Dialog>
                )}
                <ChatGalleryButton messages={messages} />
                <EscalateToCoordinatorButton user={user} categoria={selectedCategory} recentMessages={messages} />
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-0 flex-1 flex flex-col overflow-hidden min-h-0">
            {!lockedCategory && categories.some(cat => getUnreadCountByCategory(cat) > 0) && (
              <div className="px-2 py-1.5 bg-yellow-50 border-b border-yellow-200 flex gap-2 overflow-x-auto flex-wrap">
                <span className="text-xs font-semibold text-yellow-800 whitespace-nowrap">🔔 Nuevos mensajes:</span>
                {categories.filter(cat => getUnreadCountByCategory(cat) > 0).map(cat => (
                  <button key={cat} onClick={() => setSelectedCategory(cat)} className="bg-yellow-200 border border-yellow-400 rounded-full px-2 py-0.5 text-xs font-semibold text-yellow-900 hover:bg-yellow-300 transition-colors whitespace-nowrap">
                    {cat.replace('Fútbol ', '').replace(' (Mixto)', '')}
                    <Badge className="ml-1 bg-red-500 text-white text-[10px] px-1 py-0 h-4 animate-pulse">{getUnreadCountByCategory(cat)}</Badge>
                  </button>
                ))}
              </div>
            )}
            {!lockedCategory && categories.length > 1 && (
              <div className="flex gap-1.5 p-1.5 bg-slate-50 border-b overflow-x-auto flex-shrink-0">
                {categories.map(cat => {
                  const unreadCount = getUnreadCountByCategory(cat);
                  return (
                    <Button key={cat} variant={selectedCategory === cat ? "default" : "outline"} size="sm" onClick={() => setSelectedCategory(cat)} className="whitespace-nowrap text-xs px-2 py-1 h-7 relative">
                      {cat.replace('Fútbol ', '').replace(' (Mixto)', '')}
                      {unreadCount > 0 && <span className="absolute -top-1 -left-1 bg-red-500 text-white text-[10px] font-bold rounded-full w-4 h-4 flex items-center justify-center animate-pulse">{unreadCount}</span>}
                    </Button>
                  );
                })}
              </div>
            )}
            {/* Coach profile ahora se muestra como botón en el header */}
            {renderMessages()}
          </CardContent>
        </Card>
      </div>
      <EditMessageDialog
        message={editDialogMsg}
        onClose={() => setEditDialogMsg(null)}
        onSave={(m, mensaje) => editMessageMutation.mutate({ id: m.id, mensaje })}
      />
    </>
    );
    }