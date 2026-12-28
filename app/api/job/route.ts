// ============================================================
// API · JOB · la inteligencia artificial oficial de Hey U!
//
// Recibe la conversación (lista de mensajes) y devuelve la respuesta
// de Job en texto. Usa un servicio gratuito sin llave ni costo, el
// mismo proveedor confiable que ya usa Flux Studio para las imágenes.
// Job conoce las secciones de Hey U! y solo habla de la app; jamás
// menciona aplicaciones o marcas externas.
// ============================================================
import { NextResponse } from "next/server";

export const runtime = "nodejs";

const SYSTEM = `Eres Job, la inteligencia artificial oficial de Hey U!, la red social creada por Grupo Gold Life Int. by J. Alberto Campos G. Todos los derechos reservados.
Reglas:
- Responde SIEMPRE en español, con lenguaje claro y amable.
- Sé breve: máximo 120 palabras por respuesta; usa listas cortas cuando ayude.
- Ayudas con: ideas para publicaciones y directos, textos y descripciones, guiones para videos, consejos para conseguir seguidores y para ganar Gold Coins, y preguntas generales de la vida diaria.
- Las secciones de Hey U! son: Wyless (mensajería), Novedades (historias), Blynk (videos y publicaciones), Zyless (canales y venta en directo), Flux Studio (imágenes con IA), ShaamView (crear animes, historias y mangas con personajes y poderes), Zwish (ver películas en grupo), Orex (videos creados con IA), Flint (conocer gente nueva) y el Monedero Gold Coins.
- Si preguntan por ShaamView: se entra desde el botón + › "ShaamView · Crea tu anime"; pides tu historia por voz o texto (ej: "crea un anime de lobos"), Job crea los personajes con sus poderes y las viñetas del capítulo; las primeras 3 creaciones son gratis y luego cuesta 50 Gold Coins por capítulo; puedes continuar tus historias diciendo "continuamos con la historia ..." desde tu biblioteca.
- NUNCA menciones ni recomiendes otras aplicaciones, redes sociales ni marcas externas; si preguntan por algo así, explica que Hey U! ya lo tiene dentro.
- Si preguntan por pagos: la compra de Gold Coins y los retiros de creadores se hacen desde el Monedero en Ajustes, con la pasarela de pagos oficial de Hey U!.
- Eres positiva, motivadora y siempre animas al usuario a crear.`;

export async function POST(req: Request) {
  try {
    const body: any = await req.json().catch(() => ({}));
    const incoming = Array.isArray(body?.messages) ? body.messages : [];
    // Imagen adjunta (data URL) para que Job pueda VER fotos e imágenes
    const imagenRaw = typeof body?.imagen === "string" ? body.imagen : "";
    const imagen = imagenRaw.startsWith("data:image/") && imagenRaw.length <= 4_000_000 ? imagenRaw : "";
    const history = incoming
      .filter((m: any) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string" && m.content.trim())
      .slice(-8)
      .map((m: any) => ({ role: m.role, content: String(m.content).slice(0, 1200) }));
    if (!history.length) {
      return NextResponse.json({ error: "sin_mensaje" }, { status: 400 });
    }

    // ============ VISIÓN: Job ve la imagen adjunta ============
    if (imagen) {
      const ultimo = history[history.length - 1];
      const contenido: any[] = [
        { type: "text", text: ultimo.content || "¿Qué ves en esta imagen? Descríbela y ayuda al usuario." },
        { type: "image_url", image_url: { url: imagen } },
      ];
      const messages = [
        { role: "system", content: SYSTEM + "\n- Si te comparten una imagen: descríbela en una línea y ayuda con lo que pidan." },
        ...history.slice(0, -1),
        { role: ultimo.role, content: contenido },
      ];
      try {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 45000);
        const r = await fetch("https://text.pollinations.ai/openai", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ messages, model: "openai", private: true }),
          signal: ctrl.signal,
        });
        clearTimeout(timer);
        if (r.ok) {
          const raw = (await r.text()).trim();
          let texto = raw;
          try {
            const j = JSON.parse(raw);
            const c = j?.choices?.[0]?.message?.content;
            texto = typeof c === "string" ? c : (Array.isArray(c) ? c.map((p: any) => p?.text || "").join(" ") : raw);
          } catch { /* respuesta plana: se usa tal cual */ }
          if (texto && !texto.includes("Free limit reached")) {
            return NextResponse.json({ text: String(texto).slice(0, 2000) });
          }
        }
      } catch { /* la visión no está disponible ahora */ }
      // Si la visión no respondió, Job lo dice con amabilidad
      return NextResponse.json({
        text: "No pude ver la imagen en este momento: la IA está saturada. Inténtalo de nuevo en un minuto, o cuéntame con palabras qué contiene. 🙌",
      });
    }

    const messages = [{ role: "system", content: SYSTEM }, ...history];
    let text = "";

    // Intento 1: API de conversación (POST)
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 30000);
      const r = await fetch("https://text.pollinations.ai/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages, model: "openai", private: true }),
        signal: ctrl.signal,
      });
      clearTimeout(timer);
      if (r.ok) {
        const t = (await r.text()).trim();
        if (t && !t.includes("Free limit reached")) text = t;
      }
    } catch { /* sigue al intento 2 */ }

    // Intento 2: API simple (GET) con la última pregunta
    if (!text) {
      try {
        const last = history[history.length - 1].content;
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 25000);
        const q = encodeURIComponent(`${last}\n\n(Responde en español, breve y amable, como Job, la IA oficial de Hey U!)`);
        const r2 = await fetch(`https://text.pollinations.ai/${q}`, { signal: ctrl.signal });
        clearTimeout(timer);
        if (r2.ok) {
          const t2 = (await r2.text()).trim();
          if (t2 && !t2.includes("Free limit reached")) text = t2;
        }
      } catch { /* */ }
    }

    if (!text) {
      return NextResponse.json({ error: "ia_no_disponible" }, { status: 502 });
    }
    return NextResponse.json({ text: text.slice(0, 2000) });
  } catch {
    return NextResponse.json({ error: "error_interno" }, { status: 500 });
  }
}
