import React, { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";

// Crear una "lista de apuntados" (cena, viaje, quién trae qué...).
// Cada familia se apunta con un toque, sin copiar y pegar mensajes.
export default function ChatListaDialog({ open, onOpenChange, onSend }) {
  const [titulo, setTitulo] = useState("");

  const enviar = () => {
    if (!titulo.trim()) return toast.error("Escribe de qué es la lista");
    onSend({ mensaje: `📝 Lista: ${titulo.trim()}`, adjuntos: [], lista: { titulo: titulo.trim(), cerrada: false, apuntados: [] } });
    onOpenChange(false);
    setTitulo("");
    toast.success("Lista enviada");
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader><DialogTitle>📝 Crear lista de apuntados</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <p className="text-sm text-slate-600">Como en WhatsApp, pero sin copiar mensajes: cada familia pulsa "Apuntar" y escribe el nombre de su hijo/a.</p>
          <Input placeholder="Ej: Cena de Navidad sábado 20 - ¿quién viene?" value={titulo} onChange={(e) => setTitulo(e.target.value)} onKeyDown={(e) => e.key === "Enter" && enviar()} />
          <div className="flex gap-2 justify-end">
            <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
            <Button onClick={enviar}>Enviar lista</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}