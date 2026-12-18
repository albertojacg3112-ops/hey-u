// Módulo Llamadas: en la fase 2 se conectan llamadas y videollamadas reales
// entre usuarios (WebRTC). Por ahora la sección muestra el estado "muy pronto".
"use client";
import React from "react";
import { useStore } from "./store";
import { Avatar, EmptyState } from "./ui";
import { Icon } from "./icons";
import { gradCss } from "./data";

export function CallsTab() {
  const { s, toast } = useStore();

  return (
    <div className="flex-1 overflow-y-auto pb-28">
      <div className="px-4 py-3">
        <h2 className="text-xl font-bold mb-3">Llamadas</h2>
        <div className="rounded-3xl overflow-hidden border border-line bg-surface relative mb-3">
          <div className="h-32 grid place-items-center" style={{ background: gradCss(["#8b5cf6", "#22d3ee"]) }}>
            <div className="flex flex-col items-center text-white">
              <span className="w-14 h-14 rounded-full bg-white/20 backdrop-blur grid place-items-center"><Icon name="video" size={26} /></span>
              <p className="font-bold mt-2 text-sm">Videollamadas · Muy pronto</p>
            </div>
          </div>
          <div className="p-4">
            <p className="text-sm text-dim leading-relaxed">
              Las llamadas y videollamadas reales entre usuarios son la siguiente fase de Hey U!.
              Tus permisos de cámara y micrófono ya quedan listos para cuando lleguen.
            </p>
          </div>
        </div>

        <div className="rounded-3xl border border-line bg-surface p-5">
          <EmptyState icon="phone" title="Aún no hay llamadas" desc="Cuando activemos las llamadas verás aquí tu historial" />
          {s.contacts.filter((c) => c.onHeyU).length > 0 && (
            <p className="text-xs text-dim text-center -mt-2">
              Mientras tanto, chatea con tus {s.contacts.filter((c) => c.onHeyU).length} amigo{s.contacts.filter((c) => c.onHeyU).length === 1 ? "" : "s"} conectados.
            </p>
          )}
          <button onClick={() => toast("Las llamadas llegan en la fase 2 de Hey U!")}
            className="w-full mt-2 text-xs font-bold text-dim bg-white/5 border border-line rounded-full px-3 py-2">
            Más información
          </button>
        </div>
      </div>
    </div>
  );
}

// Overlay conservado para compatibilidad: muestra el aviso de fase 2.
export function CallOverlay() {
  const { call, setCall, toast } = useStore();
  React.useEffect(() => {
    if (call) {
      toast("Las llamadas y videollamadas llegan en la fase 2");
      setCall(null);
    }
  }, [call]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}
