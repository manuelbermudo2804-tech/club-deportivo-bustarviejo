import React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { MapPin, Phone, Store } from "lucide-react";

// Comercios con descuento para socios. Los códigos solo se muestran con el carnet activo.
export default function ComerciosDescuento({ comercios, isActive }) {
  if (!comercios?.length) return null;
  return (
    <Card className="border-2 border-white shadow-xl">
      <CardContent className="p-6">
        <h2 className="text-xl font-bold text-slate-900 mb-4 flex items-center gap-2">
          <Store className="w-6 h-6 text-orange-600" /> Descuentos disponibles
        </h2>
        <div className="space-y-3">
          {comercios.map((comercio, index) => (
            <div key={index} className="bg-white rounded-xl p-4 shadow-sm border border-slate-100">
              <div className="flex items-start justify-between mb-2">
                <div className="flex-1">
                  <h3 className="font-bold text-slate-900">{comercio.nombre}</h3>
                  {comercio.categoria && <Badge className="mt-1 bg-orange-100 text-orange-700 text-xs">{comercio.categoria}</Badge>}
                </div>
                <Badge className="bg-green-600 text-white text-lg font-bold px-3 py-1">{comercio.descuento}</Badge>
              </div>
              {comercio.direccion && <p className="text-sm text-slate-600 flex items-center gap-1 mt-2"><MapPin className="w-3 h-3" /> {comercio.direccion}</p>}
              {comercio.telefono && <p className="text-sm text-slate-600 flex items-center gap-1 mt-1"><Phone className="w-3 h-3" /> {comercio.telefono}</p>}
              {comercio.codigo_descuento && isActive && (
                <div className="mt-3 bg-blue-50 border-2 border-blue-300 border-dashed rounded-lg p-3">
                  <p className="text-xs text-blue-700 font-semibold mb-1">🏷️ Código de descuento:</p>
                  <p className="text-lg font-mono font-black text-blue-900 tracking-wider text-center bg-white rounded px-2 py-1 border border-blue-200 select-all">{comercio.codigo_descuento}</p>
                  {comercio.instrucciones_codigo && <p className="text-xs text-blue-600 mt-1.5 text-center">{comercio.instrucciones_codigo}</p>}
                </div>
              )}
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}