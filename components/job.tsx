"use client";
// ============================================================
// JOB · la inteligencia artificial oficial de Hey U!
//
// Chat amable con Job: da ideas para publicar, escribe textos y
// descripciones, arma guiones para videos, da consejos para crecer
// y para ganar Gold Coins, y responde preguntas generales.
// La conversación se guarda solo en este dispositivo.
// Vive dentro del botón "+" → "Job · Tu IA personal".
// ============================================================
import React, { useEffect, useRef, useState } from "react";
import { Icon } from "./icons";
import { useStore } from "./store";
import { useDictado, BotonDictado } from "./voz";

interface JobMsg {
  role: "user" | "assistant";
  content: string;
  imagen?: string;   // miniatura de la imagen adjunta (solo de esta sesión)
}

const STORE_KEY = "heyu-job-chat-v1";

const IDEAS: { icon: string; text: string }[] = [
  { icon: "💡", text: "Dame ideas para mi próximo directo" },
  { icon: "✍️", text: "Escríbeme un texto para publicar en Blynk" },
  { icon: "🎬", text: "Crea un guion corto para un video" },
  { icon: "🪙", text: "¿Cómo gano más Gold Coins con mis directos?" },
  { icon: "📈", text: "Consejos para conseguir más seguidores" },
  { icon: "🖼️", text: "Ideas para crear imágenes en Flux Studio" },
  { icon: "🐺", text: "¿Cómo creo mi anime en ShaamView?" },
];

function loadChat(): JobMsg[] {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list.slice(-40) : [];
  } catch { return []; }
}

// Tipos de archivo que Job puede leer como texto
const TEXTO_OK = /\.(txt|md|csv|json|srt|vtt|log|ts|tsx|js|jsx|html|css)$/i;
const TEXTO_MAX = 4000; // caracteres que Job lee de un archivo

// Comprime la foto o imagen elegida para que Job la reciba rápida
function comprimirImagen(file: File, maxLado = 1024): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const escala = Math.min(1, maxLado / Math.max(img.width || 1, img.height || 1));
        const c = document.createElement("canvas");
        c.width = Math.max(1, Math.round((img.width || maxLado) * escala));
        c.height = Math.max(1, Math.round((img.height || maxLado) * escala));
        const ctx = c.getContext("2d");
        if (!ctx) throw new Error("sin_lienzo");
        ctx.drawImage(img, 0, 0, c.width, c.height);
        resolve(c.toDataURL("image/jpeg", 0.82));
      } catch (e) {
        reject(e);
      } finally {
        URL.revokeObjectURL(url);
      }
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("imagen_invalida")); };
    img.src = url;
  });
}

// Personalidad de Job: se incluye en cada pregunta para que responda
// como la IA oficial de Hey U! y jamás mencione apps o marcas externas.
const PERSONA =
  "Eres Job, la inteligencia artificial oficial de Hey U!, la red social de Grupo Gold Life Int. by J. Alberto Campos G. " +
  "Responde SIEMPRE en español, de forma amable, breve (máximo 120 palabras) y motivadora. " +
  "Las secciones de Hey U! son: Wyless (mensajería), Novedades (historias), Blynk (publicaciones y videos), Zyless (canales y venta en directo), " +
  "Flux Studio (imágenes con IA), ShaamView (crear animes, historias y mangas con personajes y poderes), Zwish (ver películas en grupo), Orex (videos con IA), Flint (conocer gente) y el Monedero Gold Coins. " +
  "NUNCA menciones ni recomiendes otras aplicaciones ni marcas externas: Hey U! ya lo tiene todo dentro. " +
  "Ayudas con ideas, textos, guiones y consejos para crecer y ganar Gold Coins.";

// Pregunta a la IA: primero desde el propio teléfono del usuario (respuesta
// más rápida y con su propia cuota) y si falla, por el servidor de Hey U!.
// Si la IA está saturada, espera los segundos que ella pide y reintenta.
async function pollinationsGet(prompt: string): Promise<string> {
  for (let attempt = 0; attempt < 2; attempt++) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 45000);
    try {
      const r = await fetch(`https://text.pollinations.ai/${encodeURIComponent(prompt.slice(0, 1800))}`, { signal: ctrl.signal });
      clearTimeout(timer);
      if (r.ok) {
        const t = (await r.text()).trim();
        if (t && !t.includes("Free limit reached") && !t.startsWith("{")) return t.slice(0, 2000);
        return "";
      }
      const retry = Number(r.headers.get("retry-after") || 0);
      if ((r.status === 402 || r.status === 429) && attempt === 0 && retry > 0 && retry <= 60) {
        await new Promise((res) => setTimeout(res, (retry + 1) * 1000));
        continue;
      }
      return "";
    } catch {
      clearTimeout(timer);
      return "";
    }
  }
  return "";
}

async function askJob(history: JobMsg[], question: string, imagen?: string): Promise<string> {
  // Si la pregunta lleva imagen, Job la VE: va directo al servidor (visión)
  if (imagen) {
    try {
      const r = await fetch("/api/job", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: [...history, { role: "user", content: question }].slice(-8),
          imagen,
        }),
      });
      const d = await r.json();
      if (r.ok && d?.text) return String(d.text);
    } catch { /* */ }
    return "No pude ver la imagen en este momento: la IA está saturada. Inténtalo de nuevo en un minuto, o cuéntame con palabras qué contiene. 🙌";
  }

  const convo = history
    .slice(-6)
    .map((m) => `${m.role === "user" ? "Usuario" : "Job"}: ${m.content.slice(0, 300)}`)
    .join("\n");
  const full = `${PERSONA}\n\nConversación reciente:\n${convo}\n\nUsuario: ${question}\nJob:`;

  // Vía 1: llamada directa desde el dispositivo
  const direct = await pollinationsGet(full);
  if (direct) return direct;

  // Vía 2: servidor de Hey U!
  try {
    const r = await fetch("/api/job", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages: [...history, { role: "user", content: question }].slice(-8) }),
    });
    const d = await r.json();
    if (r.ok && d?.text) return String(d.text);
  } catch { /* */ }

  // Vía 3: consejos internos de Job (si la IA en línea está saturada)
  return localJob(question);
}

// ============ Consejos internos de Job ============
// Si la IA en línea no está disponible, Job responde con su propia base
// de consejos de Hey U!. Así la conversación nunca se queda sin respuesta.
const TIPS: { keys: string[]; reply: string }[] = [
  {
    keys: ["directo", "en vivo", "live", "transmit"],
    reply: "Ideas para tu próximo directo:\n\n1. Haz una sesión de preguntas y respuestas: tus fans escriben y tú contestas en vivo.\n2. Muestra paso a paso algo que sabes hacer (cocina, música, deportes).\n3. Estrena algo: un anuncio, una canción, un reto con tus amigos.\n4. Envía stickers con animación: suben el ambiente y cada regalo te deja el 50% de ganancias.\n5. Cierra con venta en directo desde tu catálogo de Zyless.\n\n Consejo: avisa la hora en tu Historia antes de empezar, así llegan con anticipación. 🎥",
  },
  {
    keys: ["texto", "publicar", "caption", "descripción", "descripcion", "escribe"],
    reply: "Plantillas de texto para tu publicación en Blynk:\n\n1. «Hoy probé algo nuevo y esto pasó… 🤯» (cuenta el final en la foto).\n2. «3 cosas que nadie me dijo de ___» (lista corta y real).\n3. «Antes / Después» — la comparación siempre gusta.\n4. «Dime tu opinión: ¿A o B?» (preguntar multiplica los comentarios).\n\n Tip: mándame el tema y te lo adapto en la próxima respuesta. ✍️",
  },
  {
    keys: ["guion", "guión", "video", "orex", "clip"],
    reply: "Guion corto para un video (listo para Orex):\n\n1. Escena 1 — Gancho: algo que sorprenda en los primeros 2 segundos.\n2. Escena 2 — Contexto: dónde estás y qué vas a mostrar.\n3. Escena 3 — Lo mejor: la acción principal con luz bonita.\n4. Escena 4 — Cierre: invita a seguirte o comentar.\n\n Escríbelo en Orex, elige 4 escenas y agrega música de la biblioteca. 🎬",
  },
  {
    keys: ["gold", "coin", "moneda", "monedas", "ganar", "dinero", "retiro", "pagar"],
    reply: "Cómo ganar más Gold Coins en Hey U!:\n\n1. Transmite en directo con regularidad: los regalos de tus fans te dejan el 50%.\n2. Publica seguido en Blynk: tus amigos pueden tocar «🎁 Regalar» en tus posts.\n3. Vende en tus directos con el catálogo de tu canal en Zyless.\n4. Sube de nivel como donador para desbloquear Crear con IA (stickers propios).\n\n Las monedas que Hey U! te regala sirven dentro de la app; las que recibes de fans compradas con tarjeta se vuelven ganancias reales en tu Monedero. 🪙",
  },
  {
    keys: ["seguidor", "seguidores", "famoso", "crecer", "fans", "más gente"],
    reply: "Consejos para crecer en Hey U!:\n\n1. Invita amigos con tu enlace de Wyless: cada invitado queda conectado contigo.\n2. Publica a la misma hora todos los días para que esperen tus posts.\n3. Responde TODOS los comentarios: la gente vuelve donde le contestan.\n4. Usa Flint para conocer gente nueva; si se gustan mutuamente, chatean.\n5. Colabora: sal en el directo de otro creador con Ventanitas. 📈",
  },
  {
    keys: ["imagen", "imágenes", "imagenes", "flux", "studio", "dibujo", "foto ia"],
    reply: "Ideas para crear imágenes en Flux Studio:\n\n1. Un paisaje imposible: ciudad flotante al atardecer.\n2. Tu mascota como héroe de película.\n3. Un retrato estilo anime con tus colores favoritos.\n4. Un cartel para tu próximo directo (luego lo publicas en Novedades).\n\n Recuerda: tus primeras 3 imágenes son gratis. ✨",
  },
  {
    keys: ["película", "pelicula", "zwish", "ver en grupo", "serie"],
    reply: "Para ver películas con tus amigos: toca el botón + › «Zwish · Ver en grupo», crea tu sala con el enlace del video y comparte el código de 5 letras. Todos ven sincronizado, con chat y reacciones en vivo. 🍿",
  },
  {
    keys: ["shaam", "anime", "manga", "historia", "lobos", "personajes", "poderes", "kidsdrama", "kids"],
    reply: "Para crear tu propio anime o historia: toca el botón + › «ShaamView · Crea tu anime». Pide tu historia por VOZ o por texto (ej: «crea un anime de lobos») y Job crea los personajes con sus poderes y las viñetas del capítulo 1. Guarda la historia en tu biblioteca y cuando quieras di «continuamos con la historia ...» para el siguiente capítulo. Tus primeras 3 creaciones son gratis; después cuesta 50 Gold Coins por capítulo. 🐺",
  },
  {
    keys: ["hola", "buenas", "hey", "saludos", "quién eres", "quien eres", "eres"],
    reply: "¡Hola! Soy Job, la IA oficial de Hey U!. Puedo darte ideas para tus directos, escribir textos para Blynk, armar guiones, darte consejos para crecer y ayudarte con Gold Coins. ¿Con qué empezamos? 😊",
  },
];

function localJob(question: string): string {
  const q = question.toLowerCase();
  const hit = TIPS.find((t) => t.keys.some((k) => q.includes(k)));
  if (hit) return hit.reply;
  return "Estoy aquí para ayudarte con Hey U! 🙌\n\nPuedo darte:\n• Ideas para tu próximo directo\n• Textos para publicar en Blynk\n• Guiones cortos para tus videos con Orex\n• Ayuda para crear tu anime en ShaamView\n• Consejos para crecer y ganar Gold Coins\n\nPregúntame de cualquier tema y seguimos. (La IA en línea está saturada en este momento, así que te contesto con mis consejos internos).";
}

export function JobSheet({ onClose }: { onClose: () => void }) {
  const [msgs, setMsgs] = useState<JobMsg[]>(loadChat);
  const [input, setInput] = useState("");
  const [thinking, setThinking] = useState(false);
  const listRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const { toast } = useStore();

  // Adjuntos: fotos, imágenes y archivos de texto que Job puede ver o leer
  const [adjunto, setAdjunto] = useState<
    | { tipo: "imagen"; dataUrl: string; nombre: string }
    | { tipo: "texto"; nombre: string; contenido: string }
    | null
  >(null);
  const [procesandoAdj, setProcesandoAdj] = useState(false);
  const clipRef = useRef<HTMLInputElement | null>(null);

  // Dictado por voz: tu orden se escribe sola mientras hablas
  const { escuchando, toggle: toggleDictado } = useDictado((t) => setInput(t));

  // Guardar la conversación en el dispositivo (las imágenes no se guardan:
  // solo viven en esta sesión para no llenar la memoria del teléfono)
  useEffect(() => {
    try {
      const plano = msgs.slice(-40).map((m) => ({ role: m.role, content: m.content }));
      localStorage.setItem(STORE_KEY, JSON.stringify(plano));
    } catch { /* */ }
  }, [msgs]);

  // Bajar al último mensaje
  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [msgs, thinking]);

  // Elegir foto, imagen o archivo para adjuntar
  const elegirAdjunto = async (f?: File) => {
    if (!f) return;
    setProcesandoAdj(true);
    try {
      if (f.type.startsWith("image/")) {
        const dataUrl = await comprimirImagen(f);
        setAdjunto({ tipo: "imagen", dataUrl, nombre: f.name });
      } else if (TEXTO_OK.test(f.name)) {
        const contenido = (await f.text()).slice(0, TEXTO_MAX);
        setAdjunto({ tipo: "texto", nombre: f.name, contenido });
      } else {
        toast("Ese tipo de archivo todavía no se puede leer; prueba con una foto, imagen o archivo de texto");
      }
    } catch {
      toast("No pude abrir el archivo; inténtalo con otra foto o imagen");
    } finally {
      setProcesandoAdj(false);
    }
  };

  const send = async (raw?: string) => {
    const text = (raw ?? input).trim();
    if ((!text && !adjunto) || thinking) return;
    const adj = adjunto;
    // Si es un archivo de texto, Job lee su contenido al responder
    const pregunta = adj?.tipo === "texto"
      ? `${text || `Revisa el archivo ${adj.nombre}`}\n\n[Archivo ${adj.nombre}]\n${adj.contenido}`
      : text || (adj?.tipo === "imagen" ? "¿Qué ves en esta imagen? Descríbela y dime cómo la uso en Hey U!" : "");
    setInput("");
    setAdjunto(null);
    const msgUser: JobMsg = adj?.tipo === "imagen"
      ? { role: "user", content: pregunta, imagen: adj.dataUrl }
      : { role: "user", content: pregunta };
    const next: JobMsg[] = [...msgs, msgUser];
    setMsgs(next);
    setThinking(true);
    try {
      const answer = await askJob(msgs, pregunta, adj?.tipo === "imagen" ? adj.dataUrl : undefined);
      setMsgs((cur) => [...cur, { role: "assistant", content: answer }]);
    } catch {
      setMsgs((cur) => [...cur, {
        role: "assistant",
        content: "Job alcanzó el límite de la IA en este momento (una respuesta por minuto). Espera un minuto e inténtalo de nuevo. 🙌",
      }]);
    } finally {
      setThinking(false);
      window.setTimeout(() => inputRef.current?.focus(), 50);
    }
  };

  const clear = () => {
    if (msgs.length === 0 || !window.confirm("¿Borrar esta conversación con Job?")) return;
    setMsgs([]);
    try { localStorage.removeItem(STORE_KEY); } catch { /* */ }
  };

  return (
    <div className="fixed inset-0 z-[125] bg-[var(--bg)] flex flex-col" onClick={(e) => e.stopPropagation()}>
      <header className="glass border-b border-line flex items-center gap-3 px-4 py-3">
        <button onClick={onClose} className="p-2 rounded-full hover:bg-white/10" aria-label="Volver"><Icon name="left" size={20} /></button>
        <span className="w-10 h-10 rounded-2xl grad grid place-items-center text-white shrink-0"><Icon name="sparkle" size={20} /></span>
        <div className="min-w-0 flex-1">
          <h1 className="font-bold leading-tight">Job</h1>
          <p className="text-[10px] text-dim">tu IA personal de Hey U! · ideas, textos y consejos</p>
        </div>
        {msgs.length > 0 && (
          <button onClick={clear} className="text-[10px] font-bold px-2.5 py-1.5 rounded-full bg-white/10 hover:bg-white/15 transition">Limpiar</button>
        )}
      </header>

      <div ref={listRef} className="flex-1 overflow-y-auto max-w-[560px] w-full mx-auto px-4 py-4 space-y-3">
        {msgs.length === 0 && (
          <>
            <div className="rounded-3xl border border-line bg-surface p-5 text-center">
              <span className="inline-grid place-items-center w-14 h-14 rounded-3xl grad text-white text-2xl"><Icon name="sparkle" size={24} /></span>
              <p className="font-bold mt-3">¡Hola! Soy Job 👋</p>
              <p className="text-[12px] text-dim mt-1 leading-relaxed">
                Tu inteligencia artificial dentro de Hey U!. Pídeme ideas, textos y guiones con el micrófono,
                por escrito o enviándome una foto o archivo: yo los veo y los leo, y te ayudo a crecer y ganar Gold Coins.
              </p>
            </div>
            <div className="grid grid-cols-1 gap-2 pt-1">
              {IDEAS.map((i) => (
                <button key={i.text} onClick={() => send(i.text)}
                  className="w-full text-left rounded-2xl border border-line bg-surface px-4 py-3 text-sm hover:bg-white/5 active:scale-[.99] transition flex items-center gap-3">
                  <span className="text-lg">{i.icon}</span>
                  <span className="flex-1">{i.text}</span>
                  <Icon name="send" size={15} className="text-dim" />
                </button>
              ))}
            </div>
          </>
        )}

        {msgs.map((m, i) => (
          <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
            <div className={`max-w-[85%] rounded-3xl px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap ${
              m.role === "user" ? "grad text-white rounded-br-lg" : "bg-surface border border-line rounded-bl-lg"
            }`}>
              {m.imagen && <img src={m.imagen} alt="Imagen que compartiste con Job" className="rounded-2xl mb-1.5 max-h-56 w-auto" />}
              {m.content}
            </div>
          </div>
        ))}

        {thinking && (
          <div className="flex justify-start">
            <div className="bg-surface border border-line rounded-3xl rounded-bl-lg px-4 py-3">
              <div className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-white/40 animate-bounce" style={{ animationDelay: "0ms" }} />
                <span className="w-2 h-2 rounded-full bg-white/40 animate-bounce" style={{ animationDelay: "120ms" }} />
                <span className="w-2 h-2 rounded-full bg-white/40 animate-bounce" style={{ animationDelay: "240ms" }} />
              </div>
              <p className="text-[10px] text-dim mt-1.5">Job está pensando… puede tardar hasta un minuto</p>
            </div>
          </div>
        )}
      </div>

      <div className="border-t border-line bg-[var(--bg)] px-3 pt-2.5 pb-[max(env(safe-area-inset-bottom),12px)]">
        <div className="max-w-[560px] w-full mx-auto">
          {adjunto && (
            <div className="flex items-center gap-2 mb-2 px-1">
              {adjunto.tipo === "imagen" ? (
                <img src={adjunto.dataUrl} alt="Vista previa del adjunto" className="w-11 h-11 rounded-xl object-cover border border-line" />
              ) : (
                <span className="w-11 h-11 rounded-xl bg-white/10 border border-line grid place-items-center shrink-0"><Icon name="file" size={18} /></span>
              )}
              <div className="flex-1 min-w-0">
                <p className="text-[11px] font-bold truncate">{adjunto.tipo === "imagen" ? (adjunto.nombre || "Foto o imagen") : adjunto.nombre}</p>
                <p className="text-[9px] text-dim">{adjunto.tipo === "imagen" ? "Job verá esta imagen al enviar" : "Job leerá este archivo al enviar"}</p>
              </div>
              <button onClick={() => setAdjunto(null)} className="p-1.5 rounded-full bg-white/10 hover:bg-white/15 transition" aria-label="Quitar adjunto">
                <Icon name="x" size={14} />
              </button>
            </div>
          )}
          <div className="flex items-center gap-1.5 bg-surface border border-line rounded-full pl-2 pr-1.5 py-1.5">
            {/* Clip: adjuntar fotos, imágenes y archivos */}
            <button onClick={() => clipRef.current?.click()} disabled={thinking || procesandoAdj}
              className="w-10 h-10 rounded-full grid place-items-center text-dim hover:text-ink hover:bg-white/10 transition shrink-0 disabled:opacity-40"
              aria-label="Adjuntar foto, imagen o archivo" title="Adjuntar foto, imagen o archivo">
              <Icon name="clip" size={18} />
            </button>
            <input ref={clipRef} type="file" className="hidden"
              accept="image/*,.txt,.md,.csv,.json,.srt,.vtt,.log,.html,.css,.js,.ts"
              onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; void elegirAdjunto(f); }} />
            <input ref={inputRef} value={input} onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void send(); } }}
              placeholder={adjunto?.tipo === "imagen" ? "¿Qué quieres que haga con la imagen?" : "Habla con Job: micrófono, texto o adjuntos…"}
              maxLength={500}
              className="flex-1 bg-transparent outline-none text-sm py-2 min-w-0 placeholder:text-dim" />
            <BotonDictado onTexto={(t) => setInput(t)} vivo={escuchando} alTocar={toggleDictado} />
            <button onClick={() => void send()} disabled={thinking || (!input.trim() && !adjunto)}
              className="w-10 h-10 rounded-full grad grid place-items-center text-white shrink-0 disabled:opacity-40 active:scale-90 transition"
              aria-label="Enviar"><Icon name="send" size={17} /></button>
          </div>
          <p className="text-[9px] text-dim text-center mt-1.5 mb-1">
            Job puede equivocarse: revisa la información importante. · © 2026 Grupo Gold Life Int. by J. Alberto Campos G.
          </p>
        </div>
      </div>
    </div>
  );
}
