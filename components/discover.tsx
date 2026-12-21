"use client";
// ============================================================
// DESCUBRIR · GENTE CERCA de Hey U! (función original de Hey U!)
//
// Tarjetas de personas que tienen "Aparecer en Flint" activado:
//  • ❤ da like: si la otra persona también te dio like, ¡es recíproco!
//    Ambos quedan conectados como contactos y pueden chatear al instante.
//  • ✕ pasa a la siguiente tarjeta (no se vuelve a mostrar).
//  • El Modo fantasma te oculta automáticamente de la lista.
// Vive dentro de Chats › botón burbuja › "Flint".
// ============================================================
import React, { useEffect, useMemo, useState } from "react";
import { useStore } from "./store";
import { Avatar } from "./ui";
import { Icon } from "./icons";
import {
  subscribeDiscoverCandidates, subscribeDiscoverState, setDiscoverOn,
  subscribeMyHeartTargets, subscribeIncomingLikes, subscribeMyMatches,
  likeUserCloud, passUserCloud,
  type DiscoverProfile, type HeartCard,
} from "./cloud";

// Las tarjetas que pasé se recuerdan en este dispositivo
const PASSED_KEY = "heyu-descubrir-pasadas";
function loadPassed(): string[] {
  try { return JSON.parse(localStorage.getItem(PASSED_KEY) || "[]"); } catch { return []; }
}
function savePassed(list: string[]) {
  try { localStorage.setItem(PASSED_KEY, JSON.stringify(list.slice(-500))); } catch { /* */ }
}

export function DiscoverModal({ onClose }: { onClose: () => void }) {
  const { s, authUid, toast, setTab, openChat, chatOfContact } = useStore();
  const [discoverOn, setOn] = useState(false);
  const [candidates, setCandidates] = useState<DiscoverProfile[]>([]);
  const [seen, setSeen] = useState<string[]>([]);            // likes y pases guardados en la nube
  const [passedLocal, setPassedLocal] = useState<string[]>(loadPassed);
  const [incoming, setIncoming] = useState<HeartCard[]>([]); // ¡le gustas!
  const [matches, setMatches] = useState<HeartCard[]>([]);   // recíprocos
  const [exit, setExit] = useState<{ uid: string; dir: "like" | "pass" } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => subscribeDiscoverState(authUid, setOn), [authUid]);
  useEffect(() => { if (authUid) return subscribeDiscoverCandidates(authUid, setCandidates); }, [authUid]);
  useEffect(() => subscribeMyHeartTargets(authUid, setSeen), [authUid]);
  useEffect(() => subscribeIncomingLikes(authUid, setIncoming), [authUid]);
  useEffect(() => subscribeMyMatches(authUid, setMatches), [authUid]);

  const contactIds = useMemo(() => s.contacts.map((c) => c.id), [s.contacts]);
  const stack = useMemo(() =>
    candidates.filter((c) =>
      !seen.includes(c.uid) && !contactIds.includes(c.uid) && !passedLocal.includes(c.uid)),
    [candidates, seen, contactIds, passedLocal]);

  const doLike = async (uid: string) => {
    if (!authUid || busy) return;
    setBusy(true);
    setExit({ uid, dir: "like" });
    try {
      const mutual = await likeUserCloud(authUid, uid, { name: s.me.name, photo: s.me.photo, grad: s.me.grad });
      if (mutual) toast("¡Es recíproco! Ya son contactos: ábran su chat");
    } catch {
      toast("No se pudo enviar tu like; revisa tu conexión");
    }
    setTimeout(() => { setExit(null); setBusy(false); }, 240);
  };

  const doPass = (uid: string) => {
    if (busy) return;
    setExit({ uid, dir: "pass" });
    if (authUid) void passUserCloud(authUid, uid);
    const next = [...passedLocal, uid];
    setPassedLocal(next);
    savePassed(next);
    setTimeout(() => setExit(null), 240);
  };

  const respondIncoming = async (uid: string, wantLike: boolean) => {
    if (!authUid) return;
    if (!wantLike) {
      void passUserCloud(authUid, uid);
      return;
    }
    setBusy(true);
    try {
      const mutual = await likeUserCloud(authUid, uid, { name: s.me.name, photo: s.me.photo, grad: s.me.grad });
      if (mutual) toast("¡Es recíproco! Ya son contactos: ábran su chat");
    } catch {
      toast("No se pudo responder; revisa tu conexión");
    }
    setBusy(false);
  };

  const openChatWith = (uid: string) => {
    const chat = chatOfContact(uid);
    openChat(chat.id);
    setTab("chats");
    onClose();
  };

  const ghost = s.prefs.ghostMode;
  const top = stack.slice(0, 3);

  return (
    <div className="fixed inset-0 z-[128] bg-[var(--bg)] flex flex-col" onClick={(e) => e.stopPropagation()}>
      <header className="glass border-b border-line flex items-center gap-3 px-4 py-3" style={{ paddingTop: "max(env(safe-area-inset-top), 12px)" }}>
        <button onClick={onClose} className="p-2 rounded-full hover:bg-white/10" aria-label="Cerrar"><Icon name="left" size={20} /></button>
        <div>
          <h1 className="font-bold leading-tight">Flint</h1>
          <p className="text-[10px] text-dim">conoce gente nueva: si se gustan mutuamente, chatean</p>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto px-4 pb-24">
        {!authUid && (
          <div className="bg-amber-500/10 border border-amber-500/30 rounded-3xl p-4 mt-4 text-sm text-amber-200/90">
            Entra con tu cuenta para usar Flint.
          </div>
        )}

        {/* Interruptor: aparecer en Flint */}
        {authUid && (
          <div className="bg-surface border border-line rounded-3xl p-4 mt-4 flex items-center gap-3">
            <span className="w-10 h-10 rounded-2xl grad grid place-items-center text-white shrink-0"><Icon name="users" size={18} /></span>
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-sm">Aparecer en Flint</p>
              <p className="text-[11px] text-dim">{ghost ? "El Modo fantasma te mantiene oculto" : discoverOn ? "Tu tarjeta se muestra a otras personas" : "Tu tarjeta está oculta"}</p>
            </div>
            <button onClick={() => { if (ghost) { toast("Apaga el Modo fantasma en Ajustes › Privacidad para aparecer"); return; } void setDiscoverOn(authUid, !discoverOn); }}
              className={`w-12 h-7 rounded-full transition relative shrink-0 ${discoverOn && !ghost ? "" : "bg-white/10"}`}
              style={discoverOn && !ghost ? { background: "var(--accent)" } : undefined}
              aria-label="Aparecer en Flint">
              <span className={`absolute top-1 w-5 h-5 rounded-full bg-white transition-all ${discoverOn && !ghost ? "left-6" : "left-1"}`} />
            </button>
          </div>
        )}
        {ghost && <p className="text-[11px] text-amber-400/90 mt-2 px-1">👻 Modo fantasma activo: no apareces en Flint. Apágalo en Ajustes › Privacidad.</p>}

        {/* Coincidencias recíprocas */}
        {matches.length > 0 && (
          <section className="mt-4">
            <p className="text-xs font-bold text-dim uppercase tracking-wide px-1 mb-2">Coincidencias ({matches.length})</p>
            <div className="flex gap-2 overflow-x-auto pb-1">
              {matches.map((m) => (
                <div key={m.uid} className="bg-surface border border-line rounded-3xl p-3 flex flex-col items-center gap-2 shrink-0 w-28">
                  <Avatar name={m.name} grad={m.grad ?? ["#8b5cf6", "#ec4899"]} photo={m.photo} size={52} />
                  <p className="text-xs font-semibold truncate w-full text-center">{m.name}</p>
                  <button onClick={() => openChatWith(m.uid)}
                    className="grad text-white text-[11px] font-bold rounded-full px-3 py-1.5 active:scale-95 transition w-full">
                    Abrir chat
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Les gustas (pendientes de responder) */}
        {incoming.length > 0 && (
          <section className="mt-4">
            <p className="text-xs font-bold text-dim uppercase tracking-wide px-1 mb-2">Les gustas ({incoming.length})</p>
            <div className="flex gap-2 overflow-x-auto pb-1">
              {incoming.map((m) => (
                <div key={m.uid} className="bg-surface border border-line rounded-3xl p-3 flex flex-col items-center gap-2 shrink-0 w-28">
                  <Avatar name={m.name} grad={m.grad ?? ["#8b5cf6", "#ec4899"]} photo={m.photo} size={52} />
                  <p className="text-xs font-semibold truncate w-full text-center">{m.name}</p>
                  <div className="flex gap-1.5 w-full">
                    <button onClick={() => respondIncoming(m.uid, false)}
                      className="flex-1 rounded-full border border-line text-dim text-[11px] font-bold py-1.5 active:scale-95 transition">✕</button>
                    <button onClick={() => respondIncoming(m.uid, true)} disabled={busy}
                      className="flex-1 rounded-full bg-rose-500/90 text-white text-[11px] font-bold py-1.5 active:scale-95 transition disabled:opacity-50">❤</button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Pila de tarjetas */}
        <section className="mt-5">
          {top.length === 0 ? (
            <div className="bg-surface border border-line rounded-3xl p-6 text-center mt-2">
              <p className="text-2xl">💫</p>
              <p className="font-semibold text-sm mt-2">No hay más tarjetas por ahora</p>
              <p className="text-[12px] text-dim mt-1">Cuando más personas activen «Aparecer en Flint», aparecerán aquí.</p>
            </div>
          ) : (
            <div className="relative h-[420px] mt-2">
              {top.map((c, i) => {
                const isTop = i === 0;
                const leaving = exit?.uid === c.uid;
                return (
                  <div key={c.uid}
                    className="absolute inset-x-4 top-0 rounded-3xl border border-line bg-surface overflow-hidden transition-all duration-200"
                    style={{
                      transform: leaving
                        ? `translateX(${exit!.dir === "like" ? 140 : -140}%) rotate(${exit!.dir === "like" ? 12 : -12}deg)`
                        : `translateY(${i * 10}px) scale(${1 - i * 0.04})`,
                      opacity: leaving ? 0 : 1 - i * 0.35,
                      zIndex: 10 - i,
                    }}>
                    <div className="h-56 grid place-items-center" style={{ background: `linear-gradient(135deg, ${c.grad[0]}, ${c.grad[1]})` }}>
                      <Avatar name={c.name} grad={c.grad} photo={c.photo} size={110} />
                    </div>
                    <div className="p-4">
                      <p className="font-bold text-lg truncate">{c.name}</p>
                      {c.bio && <p className="text-[13px] text-dim mt-1 line-clamp-2">{c.bio}</p>}
                      {isTop && (
                        <div className="flex items-center justify-center gap-6 mt-4">
                          <button onClick={() => doPass(c.uid)} disabled={!isTop || busy}
                            className="w-14 h-14 rounded-full border-2 border-line grid place-items-center text-2xl text-dim active:scale-90 transition disabled:opacity-40"
                            aria-label="Pasar">✕</button>
                          <button onClick={() => doLike(c.uid)} disabled={!isTop || busy}
                            className="w-16 h-16 rounded-full grid place-items-center text-3xl text-white active:scale-90 transition disabled:opacity-40"
                            style={{ background: "linear-gradient(135deg, #f43f5e, #ec4899)" }}
                            aria-label="Me gusta">❤</button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <p className="text-[10px] text-dim text-center mt-5 pb-2">
          Flint está dentro de Hey U! · solo ven tu tarjeta las personas que también activaron «Aparecer»
        </p>
        <p className="text-center text-[10px] text-dim">© 2026 Grupo Gold Life Int. by J. Alberto Campos G. · Todos los derechos reservados</p>
      </div>
    </div>
  );
}
