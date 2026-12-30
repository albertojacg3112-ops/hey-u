"use client";
// ============================================================
// SHAAMVIEW · crea tus animes, historias y mangas con IA (Hey U!)
//
// El usuario pide su historia por texto o VOZ ("crea un anime de
// lobos"), Job escribe la biblia (título, mundo, personajes con
// poderes) y pinta las viñetas del capítulo. La historia queda
// guardada en su biblioteca y después se dice "continuamos con la
// historia ..." y Job crea el SIGUIENTE capítulo con los mismos
// personajes.
// Economy: 3 creaciones gratis CADA DÍA (hasta nueva orden); después
// 50 Gold Coins por capítulo (o acceso VIP concedido por el administrador).
// ============================================================
import React, { useEffect, useRef, useState } from "react";
import { useStore } from "./store";
import { Icon } from "./icons";
import { useMyGold } from "./gifts";
import {
  SHAM_FREE_USES, SHAM_COST_COINS, subscribeShaamConfig, subscribeShaamState,
  chargeShaamUse, refundShaamUse, subscribeMyStories, saveShaamStory,
  appendShaamChapter, deleteShaamStory, isEmailAdmin,
  type ShaamConfig, type ShamStory, type ShamChapter, type ShamCharacter,
} from "./cloud";
import { publishPostCloud } from "./cloud";
import { Avatar, AdCard } from "./ui";
import { MUESTRAS_SHAAM } from "./muestras-datos";
import { subscribeAds, adsFor, subscribeMuestrasOn, type AdDoc } from "./cloud";

// Ideas en tendencia (chips de inspiración rápida)
const TRENDING = [
  "Un anime de lobos con poderes de luna",
  "Academia de héroes con poderes musicales",
  "Dragones de neón en una ciudad futurista",
  "Ninjas urbanos que protegen su barrio",
  "Robots con corazón que buscan su creador",
  "Guardianes mágicos del bosque encantado",
  "Una competencia espacial entre planetas",
  "Espíritus de la cocina que salvan un restaurante",
];

type Charge = { kind: "free" | "paid"; giftedUsed: number; purchasedUsed: number };
type Phase = null | { step: "script" | "art"; done: number; total: number };

// Biblia de la historia tal como la devuelve la IA
interface ShamBible {
  title: string; genre: string; world: string; styleNote: string;
  characters: ShamCharacter[];
  chapter: { number: number; title: string; hook?: string; scenes: { imagePrompt: string; narration: string }[] };
}

// Sistema compacto para pedir la biblia DESDE EL DISPOSITIVO del usuario
// (así cada usuario usa SU cuota gratuita y no satura el servidor; el
// servidor de Hey U! queda como respaldo).
const SHAM_SYSTEM_DEVICE =
  "Eres el guionista de anime de SHAAMVIEW, el estudio de historias dentro de la red social Hey U!. " +
  "Crea una historia ORIGINAL en ESPAÑOL (NUNCA copies ni nombres franquicias reales). Si kids=true, tono tierno apto para niños pequeños, sin violencia. " +
  "Responde SOLO un objeto JSON válido, sin explicaciones ni bloques de código, con esta forma exacta: " +
  '{"title":"nombre","genre":"género en 2-4 palabras","world":"mundo en 1-2 frases","styleNote":"estilo visual breve",' +
  '"characters":[{"name":"Nombre","role":"protagonista","appearance":"look MUY detallado: pelo, ojos, ropa, rasgo único","powers":"poder especial"}],' +
  '"chapter":{"number":1,"title":"título del capítulo","hook":"gancho corto","scenes":[{"imagePrompt":"prompt EN INGLÉS: composición + apariencia COMPLETA de cada personaje que sale + acción + fondo, terminando en: anime style, detailed","narration":"narración en español del momento, máximo 220 caracteres"}]}} ' +
  "Reglas: 2-3 personajes; 4-6 escenas; repite SIEMPRE la apariencia completa de los personajes dentro de cada imagePrompt (así se ven iguales); sin marcas, logos ni texto dentro de las imágenes.";

function extractJsonLoose(text: string): unknown | null {
  const t = text.replace(/```json/gi, "```").trim();
  const parts = t.split("```");
  const candidates = parts.length > 1 ? parts : [t];
  for (const c of candidates) {
    const s = c.indexOf("{");
    const e = c.lastIndexOf("}");
    if (s === -1 || e <= s) continue;
    try { return JSON.parse(c.slice(s, e + 1)); } catch { /* siguiente */ }
  }
  return null;
}

function clampLoose(v: unknown, n: number): string {
  return typeof v === "string" ? v.trim().slice(0, n) : "";
}

function normalizeLoose(raw: unknown, fallbackNumber: number): ShamBible | null {
  if (!raw || typeof raw !== "object") return null;
  const b = raw as Record<string, unknown>;
  const chRaw = (b.chapter && typeof b.chapter === "object" ? b.chapter : {}) as Record<string, unknown>;
  const scenesRaw = Array.isArray(chRaw.scenes) ? chRaw.scenes : [];
  const scenes = scenesRaw
    .map((s) => {
      const sc = (s && typeof s === "object" ? s : {}) as Record<string, unknown>;
      return { imagePrompt: clampLoose(sc.imagePrompt, 600), narration: clampLoose(sc.narration, 260) };
    })
    .filter((s) => s.imagePrompt.length > 8 && s.narration.length > 2)
    .slice(0, 6);
  const charsRaw = Array.isArray(b.characters) ? b.characters : [];
  const characters = charsRaw
    .map((c) => {
      const cc = (c && typeof c === "object" ? c : {}) as Record<string, unknown>;
      return {
        name: clampLoose(cc.name, 40) || "Personaje",
        role: clampLoose(cc.role, 40),
        appearance: clampLoose(cc.appearance, 300),
        powers: clampLoose(cc.powers, 160),
      };
    })
    .filter((c) => c.name)
    .slice(0, 4);
  const number = Math.max(1, Math.min(200, Math.round(Number(chRaw.number) || fallbackNumber)));
  const title = clampLoose(b.title, 90);
  if (!title || !scenes.length || !characters.length) return null;
  return {
    title,
    genre: clampLoose(b.genre, 60) || "Aventura",
    world: clampLoose(b.world, 400),
    styleNote: clampLoose(b.styleNote, 160) || "anime 2D, colores vivos",
    characters,
    chapter: {
      number,
      title: clampLoose(chRaw.title, 90) || `Capítulo ${number}`,
      hook: clampLoose(chRaw.hook, 160),
      scenes,
    },
  };
}

// Pregunta al servicio de texto desde el propio teléfono del usuario
// (con espera educada si el servicio pide reintento)
async function shaamTextDevice(task: string): Promise<string> {
  const full = `${SHAM_SYSTEM_DEVICE}\n\nPEDIDO:\n${task}\n\n(SOLO el JSON, sin texto extra)`;
  for (let attempt = 0; attempt < 2; attempt++) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 45000);
    try {
      const r = await fetch(`https://text.pollinations.ai/${encodeURIComponent(full.slice(0, 3800))}`, { signal: ctrl.signal });
      clearTimeout(timer);
      if (r.ok) {
        const t = (await r.text()).trim();
        if (t && !t.includes("Free limit reached")) return t;
        return "";
      }
      const retry = Number(r.headers.get("retry-after") || 0);
      if ((r.status === 402 || r.status === 429) && attempt === 0 && retry > 0 && retry <= 90) {
        await new Promise((res) => setTimeout(res, (retry + 1) * 1000));
        continue;
      }
      return "";
    } catch { clearTimeout(timer); return ""; }
  }
  return "";
}

// Arma el pedido para la IA según el modo
function buildTask(mode: "create" | "continue", prompt: string, kids: boolean, story?: {
  title?: string; world?: string; genre?: string; characters?: ShamCharacter[];
  chapters?: { number: number; title: string; hook?: string; panels?: { narration: string }[] }[];
  nextNumber?: number;
}): string {
  if (mode === "create") {
    return `Crea la biblia de una historia nueva con este pedido del usuario: "${prompt}". El capítulo debe ser el número 1.`
      + (kids ? " El modo infantil está ACTIVADO: historia tierna, divertida y 100% apta para niños pequeños." : "");
  }
  const nextNumber = Math.max(1, Math.min(200, Math.round(Number(story?.nextNumber) || 2)));
  const chars = story?.characters || [];
  const chapters = story?.chapters || [];
  const last = chapters.length ? chapters[chapters.length - 1] : null;
  return [
    `CONTINUAMOS la historia "${(story?.title || "").slice(0, 90)}" con el capítulo número ${nextNumber}.`,
    story?.world ? `Mundo: ${story.world.slice(0, 300)}.` : "",
    story?.genre ? `Género: ${story.genre.slice(0, 60)}.` : "",
    chars.length ? `Personajes fijos (conserva sus nombres y apariencias EXACTAS): ${JSON.stringify(chars.slice(0, 4).map((c) => ({ name: c.name, appearance: (c.appearance || "").slice(0, 220), powers: (c.powers || "").slice(0, 120) })))}` : "",
    chapters.length ? `Resumen de capítulos anteriores: ${chapters.slice(-3).map((c) => `Cap ${c.number}: ${(c.title || "").slice(0, 80)} - ${(c.hook || "").slice(0, 140)}`).join(" | ")}` : "",
    last?.panels?.length ? `Última escena previa (continúa desde ahí): ${JSON.stringify(last.panels.slice(-2).map((p) => (p.narration || "").slice(0, 160)))}` : "",
    prompt && prompt.toLowerCase() !== "continuar" ? `Indicación extra del usuario: "${prompt}".` : "",
    kids ? "El modo infantil está ACTIVADO: tono tierno y 100% apto para niños pequeños." : "",
    "Mantén el mismo mundo, los mismos personajes y el estilo de la historia; avanza la trama con giros emocionantes.",
  ].filter(Boolean).join("\n");
}

// Pide la biblia: primero DESDE EL DISPOSITIVO (cuota propia del usuario)
// y si falla, por el servidor de Hey U! (que espera y reintenta solo).
// IMPORTANTE: los pedidos LARGOS (guiones pegados de más de ~2800 letras)
// van DIRECTO al servidor, porque el servicio del teléfono corta el texto
// y así el prompt llegaría incompleto (el servidor acepta hasta 12000).
async function askBible(mode: "create" | "continue", prompt: string, kids: boolean, story?: {
  title?: string; world?: string; genre?: string; characters?: ShamCharacter[];
  chapters?: { number: number; title: string; hook?: string; panels?: { narration: string }[] }[];
  nextNumber?: number;
}): Promise<ShamBible | null> {
  const task = buildTask(mode, prompt, kids, story);
  if (task.length <= 2800) {
    try {
      const raw = await shaamTextDevice(task);
      if (raw) {
        const n = normalizeLoose(extractJsonLoose(raw), mode === "continue" ? Math.round(Number(story?.nextNumber) || 2) : 1);
        if (n) return n;
      }
    } catch { /* vía 2 */ }
  }
  try {
    const r = await fetch("/api/shaam", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode, prompt, kids, story }),
    });
    const d = await r.json();
    if (d?.bible) return d.bible as ShamBible;
  } catch { /* */ }
  return null;
}

// Dictado por voz del navegador (Web Speech API)
interface ShamVoiceRec {
  lang: string; interimResults: boolean; continuous: boolean;
  start: () => void; stop: () => void;
  onresult: ((ev: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
}
type ShamVoiceCtor = new () => ShamVoiceRec;

// ============ Entrada principal de ShaamView ============
export function ShaamSheet({ onClose }: { onClose: () => void }) {
  const { authUid, s, toast, actAs } = useStore();
  const gold = useMyGold();
  const isAdmin = isEmailAdmin(s.email);
  const [config, setConfig] = useState<ShaamConfig>({ enabled: true, openToAll: true });
  const [freeUsed, setFreeUsed] = useState(0);
  const [stories, setStories] = useState<ShamStory[]>([]);
  const [view, setView] = useState<"home" | "create" | "story">("home");
  const [openStory, setOpenStory] = useState<ShamStory | null>(null);
  const [phase, setPhase] = useState<Phase>(null);

  useEffect(() => subscribeShaamConfig(setConfig), []);
  useEffect(() => { if (authUid) return subscribeShaamState(authUid, setFreeUsed); }, [authUid]);
  // Biblioteca: si el dueño está actuando como usuario de promoción,
  // aquí aparecen las historias de ESE personaje.
  useEffect(() => { if (authUid) return subscribeMyStories(actAs?.uid ?? authUid, setStories); }, [authUid, actAs?.uid]);
  // Publicidad destinada a ShaamView + interruptor de muestras
  const [allAds, setAllAds] = useState<AdDoc[]>([]);
  useEffect(() => subscribeAds(setAllAds), []);
  const adShaam = adsFor(allAds, "shaamview")[0];
  const [muestrasOn, setMuestrasOn] = useState(true);
  useEffect(() => subscribeMuestrasOn(setMuestrasOn), []);

  const hasVip = !!gold?.shaamAccess || isAdmin;
  const busy = !!phase;

  // ---- Cobra un uso (gratis, VIP o coins) y devuelve el recibo ----
  const ensureCharge = async (): Promise<Charge | "vip" | null> => {
    if (!authUid) { toast("Entra con tu cuenta para usar ShaamView"); return null; }
    if (hasVip) return "vip";
    if (freeUsed < SHAM_FREE_USES) return await chargeShaamUse(authUid);
    const bal = (gold?.goldCoins ?? 0) + (gold?.goldCoinsGifted ?? 0);
    if (bal < SHAM_COST_COINS) {
      toast(`Necesitas ${SHAM_COST_COINS} Gold Coins. Recárgalos en el Monedero`);
      window.dispatchEvent(new Event("heyu-wallet"));
      return null;
    }
    const ok = window.confirm(`Tu capítulo costará ${SHAM_COST_COINS} Gold Coins. ¿Continuamos?`);
    if (!ok) return null;
    return await chargeShaamUse(authUid);
  };

  // ---- Pide la biblia a la IA y pinta las viñetas ----
  const genPanels = async (
    bible: { styleNote?: string; chapter: { scenes: { imagePrompt: string; narration: string }[] } },
    seed: number,
    onOne: (idx: number, img: string | null) => void,
  ): Promise<{ img: string; narration: string }[]> => {
    const scenes = bible.chapter.scenes;
    const out: { img: string; narration: string }[] = [];
    for (let i = 0; i < scenes.length; i++) {
      setPhase({ step: "art", done: i + 1, total: scenes.length });
      const prompt = `${bible.styleNote || "anime 2D"}, ${scenes[i].imagePrompt}`;
      let img = "";
      for (let tries = 0; tries < 2 && !img; tries++) {
        try {
          const r = await fetch("/api/studio-ia", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ prompt, seed, width: 768, height: 1024 }),
          });
          const d = await r.json();
          if (d?.url) {
            const check = await fetch(d.url);
            if (check.ok) img = d.url as string;
          }
        } catch { /* reintenta */ }
      }
      onOne(i, img || null);
      out.push({ img, narration: scenes[i].narration });
    }
    return out;
  };

  // ---- Crear una historia nueva ----
  const createStory = async (promptRaw: string, kids: boolean) => {
    const prompt = promptRaw.trim();
    if (!prompt) { toast("Cuenta la idea de tu historia (voz o texto)"); return; }
    if (!authUid) { toast("Entra con tu cuenta para crear historias"); return; }
    if (stories.length >= 60) { toast("Tu biblioteca está llena; borra una historia para crear otra"); return; }

    const charge = await ensureCharge();
    if (!charge) return;

    setPhase({ step: "script", done: 0, total: 0 });
    try {
      const bible = await askBible("create", prompt, kids);
      if (!bible) throw new Error("ia");
      const seed = Math.floor(Math.random() * 999_999) + 1;
      const panels = await genPanels(bible, seed, () => {});
      if (!panels.some((p) => p.img)) throw new Error("arte");
      await saveShaamStory(actAs?.uid ?? authUid, actAs?.name ?? (s.me.name || "Creador"), (actAs?.grad ?? s.me.grad) as [string, string], {
        title: bible.title, genre: bible.genre, world: bible.world, styleNote: bible.styleNote,
        kids, characters: bible.characters,
        chapter: { number: bible.chapter.number, title: bible.chapter.title, hook: bible.chapter.hook, panels },
        cover: bible.chapter.scenes[0] ? panels[0]?.img || "" : "",
        seed,
      }, !!actAs);
      setPhase(null);
      toast(charge === "vip" ? "¡Historia creada! (acceso VIP)" : charge.kind === "free" ? "¡Historia creada! (uso gratis)" : "¡Historia creada!");
      setView("home");
    } catch (err) {
      setPhase(null);
      const msg = err instanceof Error ? err.message : "";
      if (charge !== "vip" && authUid) await refundShaamUse(authUid, charge as Charge);
      toast(msg === "arte" ? "La IA de arte no respondió; intenta de nuevo (no se cobró nada)" : "Job está ocupado; intenta otra vez (no se cobró nada)");
    }
  };

  // ---- Continuar una historia existente ----
  const continueStory = async (story: ShamStory, extra: string) => {
    if (!authUid) { toast("Entra con tu cuenta"); return; }
    if ((story.chapters?.length ?? 0) >= 30) { toast("Esta historia llegó a su final (30 capítulos)"); return; }
    const nextNumber = (story.chapters?.length ?? 0) + 1;

    const charge = await ensureCharge();
    if (!charge) return;

    setPhase({ step: "script", done: 0, total: 0 });
    try {
      const bible = await askBible("continue", extra || "continuar", !!story.kids, {
        title: story.title, world: story.world, genre: story.genre,
        characters: story.characters,
        chapters: (story.chapters || []).slice(-3).map((ch) => ({
          number: ch.number, title: ch.title, hook: ch.hook,
          panels: (ch.panels || []).map((p) => ({ narration: p.narration })),
        })),
        nextNumber,
      });
      if (!bible) throw new Error("ia");
      const seed = story.seed || Math.floor(Math.random() * 999_999) + 1;
      const panels = await genPanels(bible, seed, () => {});
      if (!panels.some((p) => p.img)) throw new Error("arte");
      await appendShaamChapter(story.id, {
        number: bible.chapter.number, title: bible.chapter.title, hook: bible.chapter.hook, panels,
      });
      setPhase(null);
      toast(`¡Capítulo ${bible.chapter.number} listo!`);
      setView("home");
    } catch (err) {
      setPhase(null);
      const msg = err instanceof Error ? err.message : "";
      if (charge !== "vip" && authUid) await refundShaamUse(authUid, charge as Charge);
      toast(msg === "arte" ? "La IA de arte no respondió; intenta de nuevo (no se cobró nada)" : "Job está ocupado; intenta otra vez (no se cobró nada)");
    }
  };

  const publishChapter = async (story: ShamStory, ch: ShamChapter) => {
    if (!authUid) return;
    const cover = ch.panels.find((p) => p.img)?.img || story.cover || "";
    const text = `🎬 ShaamView · "${story.title}" — Capítulo ${ch.number}: ${ch.title}`;
    try {
      await publishPostCloud(authUid, s.me.name || "Creador", s.me.grad, text, cover || undefined, cover ? "image" : undefined);
      toast("¡Capítulo publicado en Blynk!");
    } catch { toast("No se pudo publicar"); }
  };

  // ---- Pantalla de generación ----
  if (phase) {
    return (
      <div className="fixed inset-0 z-[130] bg-[var(--bg)] flex flex-col items-center justify-center px-8 text-center">
        <div className="w-16 h-16 rounded-3xl grad grid place-items-center text-white shadow-xl animate-pulse">
          <Icon name={phase.step === "script" ? "sparkle" : "image"} size={30} />
        </div>
        <p className="text-xl font-extrabold mt-6">
          {phase.step === "script" ? "Job está escribiendo tu historia…" : "Pintando las viñetas de tu anime…"}
        </p>
        <p className="text-sm text-dim mt-2 max-w-xs">
          {phase.step === "script"
            ? "Creando personajes, poderes y el guion del capítulo"
            : `Viñeta ${phase.done} de ${phase.total} · puede tardar 10-30 segundos cada una`}
        </p>
        {phase.step === "art" && (
          <div className="w-56 h-1.5 rounded-full bg-white/10 mt-5 overflow-hidden">
            <div className="h-full grad rounded-full transition-all" style={{ width: `${Math.round((phase.done / Math.max(1, phase.total)) * 100)}%` }} />
          </div>
        )}
        <p className="text-[10px] text-dim mt-6">ShaamView · dentro de Hey U!</p>
      </div>
    );
  }

  // ---- Pantallas de acceso ----
  if (!config.enabled) {
    return (
      <GateScreen onClose={onClose} icon="clock" title="ShaamView en mantenimiento"
        text="El estudio está recibiendo mejoras del administrador. Vuelve en un rato; tus historias quedan guardadas." />
    );
  }
  if (!config.openToAll && !hasVip) {
    return (
      <GateScreen onClose={onClose} icon="lock" title="Sección exclusiva"
        text="ShaamView está en fase privada. Pide al administrador de Hey U! que te dé acceso y podrás crear tus animes e historias." />
    );
  }

  return (
    <div className="fixed inset-0 z-[125] bg-[var(--bg)] flex flex-col" onClick={(e) => e.stopPropagation()}>
      <header className="glass border-b border-line flex items-center gap-3 px-4 py-3">
        {view !== "home" ? (
          <button onClick={() => { setView("home"); setOpenStory(null); }} className="p-2 rounded-full hover:bg-white/10" aria-label="Volver"><Icon name="left" size={20} /></button>
        ) : (
          <button onClick={onClose} className="p-2 rounded-full hover:bg-white/10" aria-label="Cerrar"><Icon name="x" size={20} /></button>
        )}
        <div className="w-9 h-9 rounded-xl bg-orange-500/15 text-orange-400 grid place-items-center shrink-0"><Icon name="zap" size={18} /></div>
        <div className="min-w-0 flex-1">
          <h1 className="font-bold leading-tight">ShaamView</h1>
          <p className="text-[10px] text-dim">crea tus animes, historias y mangas con IA</p>
        </div>
        <span className="text-[10px] font-bold px-2.5 py-1.5 rounded-full bg-white/5 border border-line shrink-0">
          {gold?.goldCoins ?? 0} 🪙
        </span>
      </header>

      <div className="flex-1 overflow-y-auto max-w-[560px] w-full mx-auto p-4">
        {view === "home" && (
          <HomeView
            stories={stories} muestras={muestrasOn ? MUESTRAS_SHAAM : []}
            ad={adShaam}
            freeLeft={Math.max(0, SHAM_FREE_USES - freeUsed)} vip={hasVip}
            isAdmin={isAdmin}
            onNew={() => setView("create")}
            onOpen={(st) => { setOpenStory(st); setView("story"); }}
            onDelete={async (st) => {
              if (!window.confirm(`¿Borrar la historia "${st.title}" con todos sus capítulos?`)) return;
              try { await deleteShaamStory(st.id); toast("Historia borrada"); } catch { toast("No se pudo borrar"); }
            }}
          />
        )}

        {view === "create" && (
          <CreateView
            freeLeft={Math.max(0, SHAM_FREE_USES - freeUsed)} vip={hasVip}
            onCreate={createStory} busy={busy}
            phase={phase}
          />
        )}

        {view === "story" && openStory && (
          <StoryView
            story={openStory} isAdmin={isAdmin}
            esMuestra={typeof openStory.id === "string" && openStory.id.startsWith("muestra-")}
            freeLeft={Math.max(0, SHAM_FREE_USES - freeUsed)} vip={hasVip}
            onContinue={(st, extra) => continueStory(st, extra)}
            onPublish={publishChapter}
            onGoCreate={() => { setOpenStory(null); setView("create"); }}
          />
        )}
      </div>

      <p className="text-center text-[10px] text-dim py-2 border-t border-line">
        ShaamView está dentro del botón ＋ de Hey U! · historias 100% originales creadas con inteligencia artificial
      </p>
    </div>
  );
}

// ============ Biblioteca (inicio) ============
function HomeView({ stories, muestras, ad, freeLeft, vip, isAdmin, onNew, onOpen, onDelete }: {
  stories: ShamStory[]; muestras: ShamStory[]; ad?: AdDoc; freeLeft: number; vip: boolean; isAdmin: boolean;
  onNew: () => void; onOpen: (s: ShamStory) => void; onDelete: (s: ShamStory) => void;
}) {
  return (
    <div className="space-y-4">
      {/* Estado de usos */}
      <div className="rounded-3xl border border-line bg-surface p-4 flex items-center gap-3">
        <div className="w-11 h-11 rounded-2xl grad grid place-items-center text-white shrink-0"><Icon name="zap" size={20} /></div>
        <div className="flex-1 min-w-0">
          {vip ? (
            <>
              <p className="font-bold text-sm">Acceso VIP activo</p>
              <p className="text-[11px] text-dim">Crea sin límites; el administrador te dio acceso</p>
            </>
          ) : freeLeft > 0 ? (
            <>
              <p className="font-bold text-sm">{freeLeft} {freeLeft === 1 ? "creación gratis hoy" : "creaciones gratis hoy"}</p>
              <p className="text-[11px] text-dim">Cada día se renuevan · después: {SHAM_COST_COINS} Gold Coins por capítulo</p>
            </>
          ) : (
            <>
              <p className="font-bold text-sm">{SHAM_COST_COINS} Gold Coins por capítulo</p>
              <p className="text-[11px] text-dim">Tus 3 gratis de hoy se usaron; vuelve mañana y se renuevan, o recarga en el Monedero</p>
            </>
          )}
        </div>
        {isAdmin && <span className="text-[9px] font-extrabold grad text-white px-2 py-1 rounded-full shrink-0">admin</span>}
      </div>

      {/* Botón nueva historia */}
      <button onClick={onNew}
        className="w-full grad text-white font-extrabold rounded-3xl py-4 text-sm flex items-center justify-center gap-2 active:scale-[.99] transition shadow-lg">
        <Icon name="plus" size={18} /> Crear mi anime o historia
      </button>

      {/* Publicidad destinada a ShaamView */}
      {ad && <AdCard ad={ad} />}

      {/* Muestras de la comunidad: animes completos para leer sin crear nada
          (el dueño las puede apagar desde su panel) */}
      {muestras.length > 0 && <div>
        <p className="font-bold text-sm px-1">Muestras de la comunidad</p>
        <p className="text-[11px] text-dim px-1 mb-2">Animes creados en ShaamView · toca uno y lee su capítulo 1 completo</p>
        <div className="flex gap-3 overflow-x-auto no-scrollbar pb-1">
          {muestras.map((m) => (
            <button key={m.id} onClick={() => onOpen(m)}
              className="w-[150px] shrink-0 rounded-3xl border border-line bg-surface overflow-hidden text-left active:scale-[.99] transition">
              <div className="aspect-[4/3] bg-white/5 relative">
                {m.cover ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img src={m.cover} alt={m.title} className="w-full h-full object-cover" loading="lazy" />
                ) : (
                  <div className="w-full h-full grid place-items-center text-3xl">🎬</div>
                )}
              </div>
              <div className="p-2.5">
                <p className="font-bold text-xs truncate">{m.title}</p>
                <p className="text-[10px] text-dim truncate">por {m.name}</p>
              </div>
            </button>
          ))}
        </div>
      </div>}

      {/* Biblioteca */}
      <div>
        <p className="font-bold text-sm px-1 mb-2">Mis historias ({stories.length})</p>
        {stories.length === 0 && (
          <div className="rounded-3xl border border-line bg-surface p-6 text-center">
            <p className="text-3xl">🎬</p>
            <p className="font-bold text-sm mt-2">Aún no tienes historias</p>
            <p className="text-[11px] text-dim mt-1">Pide por voz o texto: «crea un anime de lobos» y Job hace el resto</p>
          </div>
        )}
        <div className="grid grid-cols-2 gap-3">
          {stories.map((st) => (
            <div key={st.id} className="rounded-3xl border border-line bg-surface overflow-hidden relative">
              <button onClick={() => onOpen(st)} className="block w-full text-left active:scale-[.99] transition">
                <div className="aspect-[4/3] bg-white/5 relative">
                  {st.cover ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img src={st.cover} alt={st.title} className="w-full h-full object-cover" loading="lazy" />
                  ) : (
                    <div className="w-full h-full grid place-items-center text-3xl">📖</div>
                  )}
                  <span className="absolute top-2 left-2 text-[9px] font-extrabold bg-black/60 text-white rounded-full px-2 py-0.5">
                    {st.chaptersCount ?? st.chapters?.length ?? 0} caps
                  </span>
                  {st.kids && <span className="absolute top-2 right-2 text-[9px] font-extrabold bg-emerald-500/90 text-white rounded-full px-2 py-0.5">kids</span>}
                </div>
                <div className="p-3">
                  <p className="font-bold text-sm truncate">{st.title}</p>
                  <p className="text-[10px] text-dim truncate">{st.genre || "Aventura"}</p>
                </div>
              </button>
              <button onClick={() => onDelete(st)}
                className="absolute bottom-2.5 right-2.5 p-1.5 rounded-full bg-black/55 text-white/90 hover:text-rose-400" aria-label="Borrar historia">
                <Icon name="trash" size={13} />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ============ Crear (voz o texto + modo kids) ============
function CreateView({ freeLeft, vip, onCreate, busy }: {
  freeLeft: number; vip: boolean; busy: boolean;
  onCreate: (prompt: string, kids: boolean) => void;
  phase: Phase;
}) {
  const { toast } = useStore();
  const [prompt, setPrompt] = useState("");
  const [kids, setKids] = useState(false);
  const [listening, setListening] = useState(false);
  const recRef = useRef<ShamVoiceRec | null>(null);

  const toggleVoice = () => {
    const SR = (window as unknown as { SpeechRecognition?: ShamVoiceCtor; webkitSpeechRecognition?: ShamVoiceCtor }).SpeechRecognition
      || (window as unknown as { webkitSpeechRecognition?: ShamVoiceCtor }).webkitSpeechRecognition;
    if (!SR) { toast("Tu navegador no soporta dictado; escribe tu idea"); return; }
    if (recRef.current) { try { recRef.current.stop(); } catch { /* */ } recRef.current = null; setListening(false); return; }
    try {
      const rec: ShamVoiceRec = new SR();
      rec.lang = "es-MX";
      rec.interimResults = true;
      rec.continuous = false;
      rec.onresult = (ev) => {
        let t = "";
        for (let i = ev.resultIndex; i < ev.results.length; i++) t += ev.results[i][0].transcript;
        setPrompt(t.trim());
      };
      rec.onend = () => { setListening(false); recRef.current = null; };
      rec.onerror = () => { setListening(false); recRef.current = null; };
      recRef.current = rec;
      setListening(true);
      rec.start();
    } catch { setListening(false); }
  };

  useEffect(() => () => { try { recRef.current?.stop(); } catch { /* */ } }, []);

  return (
    <div className="space-y-4">
      <div className="rounded-3xl border border-line bg-surface p-4">
        <p className="font-bold text-sm">¿Qué anime creamos hoy?</p>
        <p className="text-[11px] text-dim mt-0.5">
          {vip ? "Acceso VIP: crea sin límite"
            : freeLeft > 0 ? `Hoy te quedan ${freeLeft} de ${SHAM_FREE_USES} creaciones gratis`
            : `Este capítulo usará ${SHAM_COST_COINS} Gold Coins · mañana renuevas 3 gratis`}
        </p>
        <div className="relative mt-3">
          <textarea value={prompt} onChange={(e) => setPrompt(e.target.value)}
            placeholder='Ej: "Crea un anime de lobos donde el protagonista despierta poderes de la luna" — puedes pegar aquí un prompt largo, de más de 8000 letras'
            rows={6} maxLength={12000}
            className="w-full bg-white/5 border border-line rounded-2xl px-4 py-3 pr-14 text-sm outline-none focus:border-[var(--accent)] resize-none" />
          <button onClick={toggleVoice} aria-label="Dictar por voz"
            className={`absolute top-2.5 right-2.5 p-2.5 rounded-full transition ${listening ? "bg-rose-500 text-white animate-pulse" : "bg-white/10 text-dim hover:text-ink"}`}>
            <Icon name={listening ? "micOff" : "mic"} size={16} />
          </button>
        </div>
        {listening && <p className="text-[10px] text-rose-400 mt-1 font-bold">Escuchando… habla ahora</p>}

        <p className="text-[10px] font-bold text-dim mt-3 mb-1.5">En tendencia hoy:</p>
        <div className="flex flex-wrap gap-1.5">
          {TRENDING.map((t) => (
            <button key={t} onClick={() => setPrompt(t)}
              className="text-[10px] font-semibold text-dim border border-line rounded-full px-2.5 py-1.5 hover:bg-white/10 transition text-left">
              {t}
            </button>
          ))}
        </div>

        {/* Modo kids */}
        <button onClick={() => setKids((v) => !v)}
          className={`mt-4 w-full rounded-2xl border px-4 py-3 flex items-center gap-3 transition ${kids ? "border-emerald-500/50 bg-emerald-500/10" : "border-line bg-white/5"}`}>
          <span className="text-xl">{kids ? "🧒" : "🍿"}</span>
          <span className="text-left flex-1">
            <p className="text-sm font-bold">Modo kidsdrama {kids ? "activado" : "desactivado"}</p>
            <p className="text-[10px] text-dim">{kids ? "Historia tierna y 100% apta para niños" : "Historia para todo público"}</p>
          </span>
          <span className={`w-9 h-5 rounded-full relative transition ${kids ? "bg-emerald-500" : "bg-white/15"}`}>
            <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all ${kids ? "left-[18px]" : "left-0.5"}`} />
          </span>
        </button>

        <button onClick={() => onCreate(prompt, kids)} disabled={busy}
          className="mt-4 w-full grad text-white font-extrabold rounded-2xl py-3.5 text-sm active:scale-[.99] transition disabled:opacity-60">
          ✨ Crear mi historia (Capítulo 1)
        </button>
        <p className="text-[10px] text-dim mt-2 text-center">
          Job crea los personajes, sus poderes y las viñetas · puedes continuar la historia cuando quieras
        </p>
      </div>
    </div>
  );
}

// ============ Detalle de la historia ============
function StoryView({ story, esMuestra, onGoCreate, freeLeft, vip, isAdmin, onContinue, onPublish }: {
  story: ShamStory; esMuestra?: boolean; onGoCreate?: () => void;
  freeLeft: number; vip: boolean; isAdmin: boolean;
  onContinue: (s: ShamStory, extra: string) => void;
  onPublish: (s: ShamStory, ch: ShamChapter) => void;
}) {
  const [extra, setExtra] = useState("");
  const [openCh, setOpenCh] = useState<number | null>(null);
  const chapters = story.chapters || [];
  const chars: ShamCharacter[] = story.characters || [];

  if (openCh !== null && chapters[openCh]) {
    return (
      <Reader story={story} ch={chapters[openCh]} onBack={() => setOpenCh(null)}
        onPublish={onPublish} esMuestra={esMuestra} onGoCreate={onGoCreate} freeLeft={freeLeft} vip={vip} />
    );
  }

  return (
    <div className="space-y-4">
      {/* Portada */}
      <div className="rounded-3xl overflow-hidden border border-line bg-surface">
        {story.cover ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img src={story.cover} alt={story.title} className="w-full aspect-[16/10] object-cover" />
        ) : (
          <div className="w-full aspect-[16/10] grid place-items-center text-4xl">📖</div>
        )}
        <div className="p-4">
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="font-extrabold text-lg">{story.title}</h2>
            {story.kids && <span className="text-[9px] font-extrabold bg-emerald-500/20 text-emerald-400 px-2 py-0.5 rounded-full">kidsdrama</span>}
          </div>
          <p className="text-[11px] text-dim mt-0.5">{story.genre || "Aventura"}</p>
          {story.world && <p className="text-xs text-dim mt-2 leading-relaxed">{story.world}</p>}
          {esMuestra && story.name && (
            <div className="flex items-center gap-2.5 mt-3 pt-3 border-t border-line">
              <Avatar name={story.name} grad={story.grad ?? ["#8b5cf6", "#ec4899"]} size={32} />
              <div className="flex-1 min-w-0">
                <p className="text-xs font-bold truncate">{story.name}</p>
                <p className="text-[10px] text-dim">Muestra de la comunidad ShaamView</p>
              </div>
              <span className="text-[9px] font-extrabold px-2 py-0.5 rounded-full bg-white/10 text-dim shrink-0">Muestra</span>
            </div>
          )}
        </div>
      </div>

      {/* Personajes y poderes */}
      <div className="rounded-3xl border border-line bg-surface p-4">
        <p className="font-bold text-sm mb-2">Personajes y poderes</p>
        <div className="space-y-2">
          {chars.map((c, i) => (
            <div key={i} className="rounded-2xl bg-white/5 border border-line p-3">
              <p className="text-sm font-bold">{c.name} <span className="text-[10px] font-semibold text-dim">· {c.role || "personaje"}</span></p>
              {c.powers && <p className="text-[11px] mt-0.5" style={{ color: "var(--accent)" }}>⚡ {c.powers}</p>}
              {c.appearance && <p className="text-[10px] text-dim mt-1 leading-snug">{c.appearance}</p>}
            </div>
          ))}
        </div>
      </div>

      {/* Capítulos */}
      <div className="rounded-3xl border border-line bg-surface p-4">
        <p className="font-bold text-sm mb-2">Capítulos ({chapters.length})</p>
        <div className="space-y-2">
          {chapters.map((ch, i) => (
            <button key={i} onClick={() => setOpenCh(i)}
              className="w-full text-left rounded-2xl border border-line px-4 py-3 hover:bg-white/5 transition flex items-center gap-3">
              <span className="w-8 h-8 rounded-xl bg-orange-500/15 text-orange-400 grid place-items-center text-xs font-extrabold shrink-0">{ch.number}</span>
              <span className="flex-1 min-w-0">
                <p className="text-sm font-semibold truncate">{ch.title}</p>
                <p className="text-[10px] text-dim">{ch.panels?.length ?? 0} viñetas · toca para leer</p>
              </span>
              <Icon name="right" size={16} />
            </button>
          ))}
        </div>
      </div>

      {/* Continuar historia (o llamado a crear si es una muestra) */}
      {esMuestra ? (
        <div className="rounded-3xl border border-line bg-surface p-4 text-center">
          <p className="font-extrabold text-sm">¿Te gustó? Crea el tuyo</p>
          <p className="text-[11px] text-dim mt-1">Job crea tu anime con voz o texto · 3 creaciones gratis cada día</p>
          <button onClick={onGoCreate}
            className="mt-3 w-full grad text-white font-extrabold rounded-2xl py-3.5 text-sm active:scale-[.99] transition">
            ✨ Crear mi anime gratis
          </button>
        </div>
      ) : (
      <div className="rounded-3xl border border-line bg-surface p-4">
        <p className="font-bold text-sm">Continuar la historia</p>
        <p className="text-[11px] text-dim mt-0.5">
          Job crea el capítulo {chapters.length + 1} con los mismos personajes
          {vip ? " · VIP" : freeLeft > 0 ? ` · gratis hoy: ${freeLeft} de ${SHAM_FREE_USES}` : ` · ${SHAM_COST_COINS} Gold Coins`}
        </p>
        <textarea value={extra} onChange={(e) => setExtra(e.target.value)} maxLength={12000} rows={3}
          placeholder="¿Algo que quieras en el próximo capítulo? (opcional) — puedes pegar un prompt largo"
          className="w-full bg-white/5 border border-line rounded-2xl px-4 py-3 text-sm outline-none focus:border-[var(--accent)] mt-3 resize-none" />
        <button onClick={() => onContinue(story, extra)}
          className="mt-3 w-full grad text-white font-extrabold rounded-2xl py-3.5 text-sm active:scale-[.99] transition">
          ▶️ Continuamos con «{story.title}» (Cap. {chapters.length + 1})
        </button>
        {chapters.length > 0 && (
          <button onClick={() => onPublish(story, chapters[chapters.length - 1])}
            className="mt-2 w-full border border-line text-dim font-bold rounded-2xl py-3 text-sm hover:bg-white/5 transition">
            Publicar último capítulo en Blynk
          </button>
        )}
        {isAdmin && <p className="text-[10px] text-dim mt-2">Eres el administrador: tus creaciones no consumen coins.</p>}
      </div>
      )}
    </div>
  );
}

// ============ Lector de capítulos (viñetas estilo manga) ============
function Reader({ story, ch, onBack, onPublish, esMuestra, onGoCreate, freeLeft, vip }: {
  story: ShamStory; ch: ShamChapter; onBack: () => void;
  onPublish: (s: ShamStory, ch: ShamChapter) => void;
  esMuestra?: boolean; onGoCreate?: () => void;
  freeLeft: number; vip: boolean;
}) {
  const { toast } = useStore();
  const panels = ch.panels || [];
  const publish = () => onPublish(story, ch);
  return (
    <div className="space-y-3">
      <div className="rounded-3xl border border-line bg-surface p-4">
        <div className="flex items-center gap-2">
          <button onClick={onBack} className="p-2 rounded-full hover:bg-white/10" aria-label="Volver"><Icon name="left" size={18} /></button>
          <div className="min-w-0">
            <p className="text-[10px] text-dim">Capítulo {ch.number}</p>
            <p className="font-bold text-sm truncate">{ch.title}</p>
          </div>
          {!esMuestra && (
            <button onClick={publish} className="ml-auto text-[10px] font-bold px-3 py-2 rounded-full border border-line hover:bg-white/5 shrink-0">Publicar</button>
          )}
        </div>
        {ch.hook && <p className="text-xs mt-2 px-1 italic" style={{ color: "var(--accent)" }}>“{ch.hook}”</p>}
      </div>

      {/* Viñetas */}
      {panels.map((p, i) => (
        <div key={i} className="rounded-3xl overflow-hidden border border-line bg-surface">
          <div className="relative aspect-[3/4] bg-white/5">
            {p.img ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img src={p.img} alt={`Viñeta ${i + 1}`} className="w-full h-full object-cover" loading="lazy" />
            ) : (
              <div className="w-full h-full grid place-items-center bg-gradient-to-br from-indigo-900/40 to-fuchsia-900/40 px-6 text-center">
                <p className="text-[11px] text-white/70">Viñeta no disponible · la IA de arte no respondió</p>
              </div>
            )}
            <span className="absolute top-2 left-2 text-[9px] font-extrabold bg-black/60 text-white rounded-full px-2 py-0.5">{i + 1} / {panels.length}</span>
          </div>
          <p className="px-4 py-3 text-sm leading-relaxed">{p.narration}</p>
        </div>
      ))}

      {/* Fin del capítulo (en muestras: llamado a crear) */}
      <div className="rounded-3xl border border-line bg-surface p-4 text-center">
        <p className="font-extrabold text-sm">Fin del capítulo {ch.number}</p>
        {esMuestra ? (
          <>
            <p className="text-[11px] text-dim mt-1">Así se ve una historia creada en ShaamView · la tuya queda guardada en tu biblioteca</p>
            <button onClick={onGoCreate}
              className="mt-3 w-full grad text-white font-extrabold rounded-2xl py-3.5 text-sm active:scale-[.99] transition">
              ✨ Crear mi anime gratis
            </button>
            <button onClick={onBack}
              className="mt-2 w-full border border-line text-dim font-bold rounded-2xl py-3 text-sm hover:bg-white/5 transition">
              Volver a la biblioteca
            </button>
          </>
        ) : (
          <>
            <p className="text-[11px] text-dim mt-1">
              {vip ? "Continúa gratis con tu VIP"
                : freeLeft > 0 ? `Te quedan ${freeLeft} creaciones gratis hoy`
                : `El próximo capítulo cuesta ${SHAM_COST_COINS} Gold Coins · mañana renuevas 3 gratis`}
            </p>
            <button onClick={() => { onBack(); }}
              className="mt-3 w-full grad text-white font-extrabold rounded-2xl py-3.5 text-sm active:scale-[.99] transition">
              Continuar esta historia
            </button>
            <button onClick={publish}
              className="mt-2 w-full border border-line text-dim font-bold rounded-2xl py-3 text-sm hover:bg-white/5 transition">
              Publicar este capítulo en Blynk
            </button>
            <button onClick={() => { void navigator.clipboard?.writeText(`${story.title} — Capítulo ${ch.number}: ${ch.title}`).then(() => toast("Título copiado")); }}
              className="mt-2 w-full text-[11px] text-dim font-bold rounded-2xl py-2 hover:bg-white/5 transition">
              Continuamos con la historia «{story.title}»
            </button>
          </>
        )}
      </div>
    </div>
  );
}

// ============ Pantalla de puerta (mantenimiento / privado) ============
function GateScreen({ onClose, icon, title, text }: { onClose: () => void; icon: "clock" | "lock"; title: string; text: string }) {
  return (
    <div className="fixed inset-0 z-[125] bg-[var(--bg)] flex flex-col">
      <header className="glass border-b border-line flex items-center gap-3 px-4 py-3">
        <button onClick={onClose} className="p-2 rounded-full hover:bg-white/10" aria-label="Cerrar"><Icon name="x" size={20} /></button>
        <h1 className="font-bold">ShaamView</h1>
      </header>
      <div className="flex-1 grid place-items-center px-8 text-center">
        <div>
          <div className="w-16 h-16 rounded-3xl bg-orange-500/15 text-orange-400 grid place-items-center mx-auto">
            <Icon name={icon} size={28} />
          </div>
          <p className="font-extrabold text-lg mt-4">{title}</p>
          <p className="text-sm text-dim mt-2 max-w-xs">{text}</p>
          <button onClick={onClose} className="mt-6 text-xs font-bold px-5 py-2.5 rounded-full border border-line hover:bg-white/5">Volver a Hey U!</button>
        </div>
      </div>
    </div>
  );
}
