// ============================================================
// API · JOB · la inteligencia artificial oficial de Hey U!
//
// Recibe la conversación (lista de mensajes) y devuelve la respuesta
// de Job en texto. Orden de intentos: primero GROQ (IA rápida con
// clave propia de la empresa, configurada en Vercel), y si no hay
// clave o falla, un servicio gratuito de respaldo sin llave — el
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
- Las secciones de Hey U! son: Wyless (mensajería), Novedades (historias), Blynk (videos y publicaciones), Zyless (canales y venta en directo), Flux Studio (imágenes con IA), Zwish (ver películas en grupo), Orex (videos creados con IA), Flint (conocer gente nueva) y el Monedero Gold Coins.
- NUNCA menciones ni recomiendes otras aplicaciones, redes sociales ni marcas externas; si preguntan por algo así, explica que Hey U! ya lo tiene dentro.
- Si preguntan por pagos: la compra de Gold Coins y los retiros de creadores se hacen desde el Monedero en Ajustes, con la pasarela de pagos oficial de Hey U!.
- Eres positiva, motivadora y siempre animas al usuario a crear.`;

export async function POST(req: Request) {
  try {
    const body: any = await req.json().catch(() => ({}));
    const incoming = Array.isArray(body?.messages) ? body.messages : [];
    const history = incoming
      .filter((m: any) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string" && m.content.trim())
      .slice(-8)
      .map((m: any) => ({ role: m.role, content: String(m.content).slice(0, 1200) }));
    if (!history.length) {
      return NextResponse.json({ error: "sin_mensaje" }, { status: 400 });
    }

    const messages = [{ role: "system", content: SYSTEM }, ...history];
    let text = "";

    // Intento 0: GROQ (IA rápida y estable con clave propia).
    // La clave vive en Vercel → Settings → Environment Variables → GROQ_API_KEY
    // (NUNCA se escribe en el código ni se sube a GitHub).
    // Si no hay clave o el servicio falla, sigue con el resto de intentos.
    const gkey = process.env.GROQ_API_KEY;
    if (gkey) {
      for (const model of ["llama-3.3-70b-versatile", "llama-3.1-8b-instant"]) {
        if (text) break;
        try {
          const ctrl = new AbortController();
          const timer = setTimeout(() => ctrl.abort(), 20000);
          const r = await fetch("https://api.groq.com/openai/v1/chat/completions", {
            method: "POST",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${gkey}` },
            body: JSON.stringify({ model, messages, max_tokens: 500, temperature: 0.7 }),
            signal: ctrl.signal,
          });
          clearTimeout(timer);
          if (r.ok) {
            const d: any = await r.json();
            const t = String(d?.choices?.[0]?.message?.content || "").trim();
            if (t) text = t;
          } else {
            console.warn("[job] Groq", model, "respondió", r.status);
          }
        } catch { /* siguiente modelo */ }
      }
    }

    // Intento 1 y 2: API de conversación (POST) con los alias gratuitos
    // vigentes. La lista de modelos del proveedor cambia sin aviso, así que
    // se prueban varios alias y se filtra cualquier texto de error.
    for (const alias of ["openai", "gpt-oss"]) {
      if (text) break;
      try {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 30000);
        const r = await fetch("https://text.pollinations.ai/", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ messages, model: alias, private: true }),
          signal: ctrl.signal,
        });
        clearTimeout(timer);
        if (r.ok) {
          const t = (await r.text()).trim();
          if (t && !t.includes("Free limit reached") && !t.startsWith("{")) text = t;
        }
      } catch { /* sigue al siguiente alias */ }
    }

    // Intento 3: API simple (GET) con toda la conversación plana.
    // OJO: sin ?model=... el servicio responde 400/402/404 con prompts
    // largos; "openai" es el alias gratuito vigente para GET.
    if (!text) {
      try {
        const convo = history
          .map((m: { role: string; content: string }) => `${m.role === "user" ? "Usuario" : "Asistente"}: ${m.content}`)
          .join("\n");
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 25000);
        const q = encodeURIComponent(
          `${convo}\n\n(Responde SOLO a la última pregunta del usuario, en español, breve y amable, como Job, la IA oficial de Hey U!)\nAsistente:`,
        );
        const r2 = await fetch(
          `https://text.pollinations.ai/${q}?model=openai&private=true`,
          { signal: ctrl.signal },
        );
        clearTimeout(timer);
        if (r2.ok) {
          const t2 = (await r2.text()).trim();
          if (t2 && !t2.includes("Free limit reached") && !t2.startsWith("{")) {
            // Si el servicio devolvió un texto de error, no lo entregues
            const low = t2.toLowerCase();
            const esError = low.startsWith("404") || low.includes("invalid model") || low.includes("unlimited replies") || low.includes("service is");
            if (!esError) text = t2;
          }
        }
      } catch { /* sin respaldo */ }
    }

    if (!text) {
      return NextResponse.json({ error: "ia_no_disponible" }, { status: 502 });
    }
    return NextResponse.json({ text: text.slice(0, 2000) });
  } catch {
    return NextResponse.json({ error: "error_interno" }, { status: 500 });
  }
}
