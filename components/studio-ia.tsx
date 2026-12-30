"use client";
// ============================================================
// FLUX STUDIO · estudio de imágenes con IA (función original de Hey U!)
//
// Vive dentro del botón "+" → "Flux Studio". El usuario escribe qué quiere
// ver, la IA genera la imagen y puede publicarla a Blynk o a su Historia.
//
// Costo: las 3 primeras imágenes son GRATIS; después cuestan 50 Gold
// Coins (se gastan primero las monedas regaladas por la app y luego las
// compradas — así las monedas regaladas no generan costo para la plataforma).
// ============================================================
import React, { useEffect, useState } from "react";
import { useStore } from "./store";
import { Icon } from "./icons";
import { useDictado, BotonDictado } from "./voz";
import {
  subscribeStudioState, chargeStudioImage, publishPostCloud, addStoryCloud,
  STUDIO_FREE_TRIES, STUDIO_COST_COINS,
} from "./cloud";
import { useMyGold } from "./gifts";

const IDEAS = [
  "Un cuervo dorado brillando sobre una ciudad de noche",
  "Gato astronauta flotando entre estrellas de colores",
  "Atardecer tropical estilo anime con palmeras",
  "Castillo de cristal flotando entre nubes rosas",
  "Robot músico tocando la guitarra en la playa",
  "Selva futurista con luces neón y mariposas",
];

export function StudioIA({ onClose }: { onClose: () => void }) {
  const { authUid, s, toast, actAs } = useStore();
  const gold = useMyGold();
  const [prompt, setPrompt] = useState("");
  const [freeUsed, setFreeUsed] = useState(0);
  const [loading, setLoading] = useState(false);
  const [imgUrl, setImgUrl] = useState<string | null>(null);
  const [imgOk, setImgOk] = useState(false);
  const [charged, setCharged] = useState<"free" | "paid" | null>(null);
  const [publishing, setPublishing] = useState(false);
  const [retries, setRetries] = useState(0);

  // Dictado por voz: la idea se escribe sola mientras hablas
  const { escuchando, toggle: toggleDictado } = useDictado((t) => setPrompt(t));

  useEffect(() => {
    if (!authUid) { setFreeUsed(0); return () => {}; }
    return subscribeStudioState(authUid, setFreeUsed);
  }, [authUid]);

  const freeLeft = Math.max(0, STUDIO_FREE_TRIES - freeUsed);
  const totalBalance = (gold?.goldCoins ?? 0) + (gold?.goldCoinsGifted ?? 0);
  const necesitaCoins = freeLeft <= 0;

  // Generar: pide la imagen a la IA; el cobro se hace cuando la imagen carga bien
  const generate = async () => {
    if (!authUid) { toast("Entra con tu cuenta para usar Flux Studio"); return; }
    if (necesitaCoins && totalBalance < STUDIO_COST_COINS) {
      toast(`Necesitas ${STUDIO_COST_COINS} Gold Coins — recárgalos en tu Monedero`);
      window.dispatchEvent(new Event("heyu-wallet"));
      onClose();
      return;
    }
    const p = prompt.trim();
    if (!p) { toast("Escribe qué imagen quieres crear"); return; }
    setLoading(true); setImgUrl(null); setImgOk(false); setCharged(null);
    try {
      const r = await fetch("/api/studio-ia", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: p }),
      });
      const d = await r.json();
      if (!d?.url) throw new Error("sin_url");
      setImgUrl(d.url);
    } catch {
      toast("No se pudo generar la imagen, intenta de nuevo");
      setLoading(false);
    }
  };

  // La imagen cargó: cobramos (gratis o 50 coins) y avisamos
  const onImageLoaded = async () => {
    setImgOk(true);
    if (!authUid || charged) return;
    try {
      const how = await chargeStudioImage(authUid);
      setCharged(how);
      toast(how === "free"
        ? "¡Imagen lista! (prueba gratis)"
        : `¡Imagen lista! · costó ${STUDIO_COST_COINS} 🪙`);
    } catch (e: any) {
      setImgUrl(null);
      toast(e?.message === "Monedas insuficientes"
        ? "No tienes Gold Coins suficientes — recárgalos en tu Monedero"
        : "No se pudo cobrar la imagen");
    }
  };

  const onImageError = () => {
    // Reintento automático con otra semilla (hasta 2 veces)
    if (retries < 2) {
      setRetries((n) => n + 1);
      window.setTimeout(() => { if (imgUrl) setImgUrl(imgUrl.split("&seed=")[0] + "&seed=" + Math.floor(Math.random() * 1000000) + "&nologo=true"); }, 400);
      return;
    }
    setImgUrl(null);
    setLoading(false);
    toast("La IA tardó demasiado. Intenta de nuevo");
  };

  const publicarFeed = async () => {
    if (!imgUrl || !authUid || charged === null) return;
    setPublishing(true);
    try {
      await publishPostCloud(actAs?.uid ?? authUid, actAs?.name ?? (s.me.name || "Creador"), (actAs?.grad ?? s.me.grad) as [string, string],
        prompt.trim().slice(0, 140) || "Imagen creada con Flux Studio", imgUrl, "image", !!actAs);
      toast("¡Publicada en Blynk!");
      onClose();
    } catch {
      toast("No se pudo publicar en Blynk");
    }
    setPublishing(false);
  };

  const publicarHistoria = async () => {
    if (!imgUrl || !authUid || charged === null) return;
    setPublishing(true);
    try {
      await addStoryCloud(actAs?.uid ?? authUid, actAs?.name ?? (s.me.name || "Creador"), (actAs?.grad ?? s.me.grad) as [string, string], { kind: "image", src: imgUrl }, !!actAs);
      toast("¡Publicada en tu Historia!");
      onClose();
    } catch {
      toast("No se pudo publicar en la Historia");
    }
    setPublishing(false);
  };

  return (
    <div className="fixed inset-0 z-[125] bg-[var(--bg)] flex flex-col" onClick={(e) => e.stopPropagation()}>
      <header className="glass border-b border-line flex items-center gap-3 px-4 py-3">
        <button onClick={onClose} className="p-2 rounded-full hover:bg-white/10"><Icon name="left" size={20} /></button>
        <div>
          <h1 className="font-bold leading-tight">Flux Studio</h1>
          <p className="text-[10px] text-dim">crea imágenes con inteligencia artificial</p>
        </div>
        <span className="ml-auto text-[10px] font-bold px-2.5 py-1.5 rounded-full bg-white/10">
          {freeLeft > 0 ? `${freeLeft} gratis` : `${STUDIO_COST_COINS} 🪙 c/u`}
        </span>
      </header>

      <div className="flex-1 overflow-y-auto max-w-[560px] w-full mx-auto p-4 space-y-4">
        <div className="rounded-3xl border border-line bg-surface p-4">
          <p className="text-xs font-bold mb-2">¿Qué imagen creamos hoy?</p>
          <div className="relative">
            <textarea value={prompt} onChange={(e) => setPrompt(e.target.value)}
              placeholder="Ej: un cuervo dorado volando sobre una ciudad de noche"
              rows={3} maxLength={300}
              className="w-full bg-white/5 border border-line rounded-2xl px-4 py-3 pr-14 text-sm outline-none focus:border-[var(--accent)] resize-none" />
            <div className="absolute top-2.5 right-2.5">
              <BotonDictado onTexto={(t) => setPrompt(t)} vivo={escuchando} alTocar={toggleDictado} />
            </div>
          </div>
          {escuchando && <p className="text-[10px] text-rose-400 mt-1 font-bold">Escuchando… di tu idea y la IA la dibuja</p>}
          <div className="flex flex-wrap gap-2 mt-3">
            {IDEAS.slice(0, 4).map((idea) => (
              <button key={idea} onClick={() => setPrompt(idea)}
                className="text-[10px] font-semibold text-dim border border-line rounded-full px-2.5 py-1.5 hover:bg-white/10 transition">
                {idea.length > 34 ? idea.slice(0, 34) + "…" : idea}
              </button>
            ))}
          </div>
          <button onClick={generate} disabled={loading || !!imgUrl}
            className="grad w-full text-white font-bold rounded-2xl py-3.5 mt-3 text-sm disabled:opacity-60">
            {loading ? "Generando con IA… (puede tardar 10-30 s)" : imgUrl ? "Imagen lista" : "✨ Generar imagen"}
          </button>
          {necesitaCoins && (
            <p className="text-[10px] text-dim mt-2 text-center">
              Usaste tus {STUDIO_FREE_TRIES} pruebas gratis · cada imagen cuesta {STUDIO_COST_COINS} 🪙
            </p>
          )}
        </div>

        {loading && (
          <div className="rounded-3xl border border-line bg-surface p-8 text-center">
            <div className="w-10 h-10 rounded-full border-4 border-white/15 border-t-[var(--accent)] animate-spin mx-auto" />
            <p className="text-xs text-dim mt-3">La IA está pintando tu imagen…</p>
          </div>
        )}

        {imgUrl && (
          <div className="rounded-3xl border border-line bg-surface p-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={imgUrl} alt={prompt || "Imagen de Flux Studio"} onLoad={onImageLoaded} onError={onImageError}
              className="w-full rounded-2xl bg-white/5" />
            {imgOk && (
              <>
                <div className="grid grid-cols-2 gap-2 mt-3">
                  <button onClick={publicarFeed} disabled={publishing || charged === null}
                    className="grad text-white font-bold rounded-2xl py-3 text-xs disabled:opacity-60">
                    Publicar en Blynk
                  </button>
                  <button onClick={publicarHistoria} disabled={publishing || charged === null}
                    className="border border-line font-bold rounded-2xl py-3 text-xs hover:bg-white/5 transition disabled:opacity-60">
                    Publicar en Historia
                  </button>
                </div>
                <button onClick={() => { setImgUrl(null); setImgOk(false); setCharged(null); setRetries(0); }}
                  className="w-full text-[11px] text-dim font-bold rounded-2xl py-2.5 mt-2 hover:bg-white/5 transition">
                  Generar otra
                </button>
              </>
            )}
          </div>
        )}

        <p className="text-[10px] text-dim text-center pb-2">
          Flux Studio está dentro del botón ＋ de Hey U! · tus 3 primeras imágenes son gratis
        </p>
      </div>
    </div>
  );
}
