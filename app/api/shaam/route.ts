// ============================================================
// API · SHAAMVIEW · el estudio de animes e historias de Hey U!
//
// Recibe la idea del usuario (texto o dictado por voz) y devuelve
// la "biblia" de la historia en JSON estricto: título, género,
// mundo, personajes (con apariencia detallada y poderes) y el
// guion del capítulo en viñetas. En modo "continue" recibe la
// memoria de la historia y crea el SIGUIENTE capítulo siguiendo
// el mismo hilo.
// Usa un servicio gratuito sin llave ni costo, el mismo proveedor
// confiable que ya usan Job y Flux Studio. Jamás menciona
// aplicaciones o marcas externas; siempre crea historias ORIGINALES.
// ============================================================
import { NextResponse } from "next/server";

export const runtime = "nodejs";

const SYSTEM = `Eres el guionista y director de anime de SHAAMVIEW, el estudio de animes, historias y mangas dentro de la red social Hey U!.
Tu trabajo: crear la "biblia" de una historia ORIGINAL y sus capítulos, respondiendo SOLO con un objeto JSON válido.

Reglas obligatorias:
- Historias SIEMPRE originales: NUNCA copies ni menciones franquicias reales (nada de Naruto, Dragon Ball, Pokémon, One Piece ni parecidos evidentes). Inspírate en los géneros que pida el usuario.
- Todo el texto en ESPAÑOL, claro y emocionante. Si kids es true: cero violencia, cero miedo fuerte; tono tierno, divertido y positivo (apto para niños pequeños).
- No incluyas marcas, logos, nombres reales de personas ni texto dentro de las imágenes.
- Devuelve ÚNICAMENTE el JSON, sin texto antes ni después, sin bloques de código markdown.

Formato exacto del JSON:
{
 "title": "nombre original de la historia",
 "genre": "género en 2 a 4 palabras",
 "world": "descripción del mundo en 1 a 2 frases",
 "styleNote": "estilo visual en pocas palabras, ej: anime 2D japonés, colores vivos, luz cinematográfica",
 "characters": [
   {"name":"Nombre","role":"protagonista o aliado o rival o mentor","appearance":"descripción MUY detallada y repetible del look: color y largo de pelo, ojos, ropa, rasgo único","powers":"su poder o habilidad especial"}
 ],
 "chapter": {
   "number": 1,
   "title": "título del capítulo",
   "hook": "frase corta de gancho del capítulo",
   "scenes": [
     {"imagePrompt":"prompt EN INGLÉS para dibujar la viñeta: composición + cada personaje con SU apariencia completa + acción + fondo + ambiente de luz","narration":"narración en español del momento, máximo 220 caracteres, con emoción y estilo anime"}
   ]
 }
}

Condiciones:
- Entre 2 y 3 personajes, máximo 4.
- Entre 4 y 6 escenas (viñetas) por capítulo.
- En CADA imagePrompt repite SIEMPRE la apariencia completa de los personajes que salen (así se ven iguales en todas las viñetas) y termina con: anime style, detailed, vibrant colors.
- Los imagePrompt no deben pedir texto, letras ni carteles dentro de la imagen.`;

function clampStr(v: any, n: number): string {
  return typeof v === "string" ? v.trim().slice(0, n) : "";
}

function normalize(bible: any, fallbackNumber: number) {
  if (!bible || typeof bible !== "object") return null;
  const title = clampStr(bible.title, 90);
  const chapter = bible.chapter && typeof bible.chapter === "object" ? bible.chapter : {};
  const rawScenes = Array.isArray(chapter.scenes) ? chapter.scenes : [];
  const scenes = rawScenes
    .map((s: any) => ({
      imagePrompt: clampStr(s?.imagePrompt, 600),
      narration: clampStr(s?.narration, 260),
    }))
    .filter((s: { imagePrompt: string; narration: string }) => s.imagePrompt.length > 8 && s.narration.length > 2)
    .slice(0, 6);
  const rawChars = Array.isArray(bible.characters) ? bible.characters : [];
  const characters = rawChars
    .map((c: any) => ({
      name: clampStr(c?.name, 40) || "Personaje",
      role: clampStr(c?.role, 40),
      appearance: clampStr(c?.appearance, 300),
      powers: clampStr(c?.powers, 160),
    }))
    .filter((c: { name: string }) => c.name)
    .slice(0, 4);
  const number = Math.max(1, Math.min(200, Math.round(Number(chapter.number) || fallbackNumber)));
  if (!title || !scenes.length || !characters.length) return null;
  return {
    title,
    genre: clampStr(bible.genre, 60) || "Aventura",
    world: clampStr(bible.world, 400),
    styleNote: clampStr(bible.styleNote, 160) || "anime 2D, colores vivos",
    characters,
    chapter: {
      number,
      title: clampStr(chapter.title, 90) || `Capítulo ${number}`,
      hook: clampStr(chapter.hook, 160),
      scenes,
    },
  };
}

function extractJson(text: string): any | null {
  const t = text.replace(/```json/gi, "```").trim();
  const fenced = t.split("```");
  const candidates = fenced.length > 1 ? fenced.filter((b) => b.trim().startsWith("{") || b.trim().includes('"title"')) : [t];
  for (const c of candidates) {
    const s = c.indexOf("{");
    const e = c.lastIndexOf("}");
    if (s === -1 || e <= s) continue;
    try {
      return JSON.parse(c.slice(s, e + 1));
    } catch { /* siguiente candidato */ }
  }
  return null;
}

export async function POST(req: Request) {
  try {
    const body: any = await req.json().catch(() => ({}));
    const mode = body?.mode === "continue" ? "continue" : "create";
    // Aceptamos prompts largos (más de 8000 letras) porque los creadores
    // pegan guiones completos; tope de 12000 por seguridad.
    const prompt = String(body?.prompt || "").trim().slice(0, 12000);
    const kids = !!body?.kids;
    const story = body?.story && typeof body.story === "object" ? body.story : null;

    if (mode === "create" && !prompt) {
      return NextResponse.json({ error: "sin_prompt" }, { status: 400 });
    }
    if (mode === "continue" && (!story || !story.title)) {
      return NextResponse.json({ error: "sin_historia" }, { status: 400 });
    }

    // Mensaje del usuario según el modo
    let task: string;
    if (mode === "create") {
      task = `Crea la biblia de una historia nueva con este pedido del usuario: "${prompt}". El capítulo debe ser el número 1.`
        + (kids ? " El modo infantil está ACTIVADO: historia tierna, divertida y 100% apta para niños pequeños." : "");
    } else {
      const nextNumber = Math.max(1, Math.min(200, Math.round(Number(story.nextNumber) || 2)));
      const chars = Array.isArray(story.characters) ? story.characters : [];
      const chapters = Array.isArray(story.chapters) ? story.chapters : [];
      const lastPanels = chapters.length && Array.isArray(chapters[chapters.length - 1]?.scenes)
        ? chapters[chapters.length - 1].scenes.slice(-2) : [];
      task = [
        `CONTINUAMOS la historia "${String(story.title).slice(0, 90)}" con el capítulo número ${nextNumber}.`,
        story.world ? `Mundo: ${String(story.world).slice(0, 300)}.` : "",
        story.genre ? `Género: ${String(story.genre).slice(0, 60)}.` : "",
        chars.length ? `Personajes fijos (conserva sus nombres y apariencias EXACTAS): ${JSON.stringify(chars.slice(0, 4).map((c: any) => ({ name: c.name, appearance: String(c.appearance || "").slice(0, 220), powers: String(c.powers || "").slice(0, 120) })))}` : "",
        chapters.length ? `Resumen de capítulos anteriores: ${chapters.slice(-3).map((ch: any) => `Cap ${ch.number}: ${String(ch.title || "").slice(0, 80)} - ${String(ch.hook || "").slice(0, 140)}`).join(" | ")}` : "",
        lastPanels.length ? `Última escena previa (continúa desde ahí): ${JSON.stringify(lastPanels.map((p: any) => String(p.narration || "").slice(0, 160)))}` : "",
        prompt && prompt.toLowerCase() !== "continuar" ? `Indicación extra del usuario: "${prompt}".` : "",
        kids ? "El modo infantil está ACTIVADO: tono tierno y 100% apto para niños pequeños." : "",
        "Mantén el mismo mundo, los mismos personajes y el estilo de la historia; avanza la trama con giros emocionantes.",
      ].filter(Boolean).join("\n");
    }

    const messages = [
      { role: "system", content: SYSTEM },
      { role: "user", content: task },
    ];

    let bible: any = null;

    // Intento 1: API de conversación (POST). Si el servicio pide esperar
    // (cuota gratuita por red), esperamos lo que pida y reintentamos una vez.
    for (let pass = 0; pass < 2 && !bible; pass++) {
      try {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 40000);
        const r = await fetch("https://text.pollinations.ai/", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ messages, model: "openai", private: true }),
          signal: ctrl.signal,
        });
        clearTimeout(timer);
        if (r.ok) {
          bible = extractJson(await r.text());
        } else if (r.status === 402 || r.status === 429) {
          const retry = Number(r.headers.get("retry-after") || 0);
          if (pass === 0 && retry > 0 && retry <= 20) {
            await new Promise((res) => setTimeout(res, (retry + 1) * 1000));
          }
        }
      } catch { /* sigue */ }
    }

    // Intento 2: API simple (GET)
    if (!bible) {
      try {
        const q = encodeURIComponent(`${SYSTEM}\n\nPEDIDO:\n${task}\n\nRecuerda: responde SOLO el JSON.`.slice(0, 6000));
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 30000);
        const r2 = await fetch(`https://text.pollinations.ai/${q}`, { signal: ctrl.signal });
        clearTimeout(timer);
        if (r2.ok) {
          bible = extractJson(await r2.text());
        }
      } catch { /* */ }
    }

    const norm = normalize(bible, mode === "continue" ? Math.round(Number(story?.nextNumber) || 2) : 1);
    if (!norm) {
      return NextResponse.json({ error: "ia_no_disponible" }, { status: 502 });
    }
    return NextResponse.json({ bible: norm });
  } catch {
    return NextResponse.json({ error: "error_interno" }, { status: 500 });
  }
}
