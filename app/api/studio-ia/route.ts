// ============================================================
// API · STUDIO IA · generar imágenes con inteligencia artificial
//
// Recibe un texto (prompt) y devuelve la URL de una imagen generada
// por IA (servicio gratuito Pollinations, sin llave ni costo).
// La imagen se muestra en la app y se puede publicar al Feed o Historia.
//
// Opcional (lo usa ShaamView para mantener los personajes iguales
// entre viñetas): seed (misma semilla = mismo estilo base) y
// width/height (tamaño de la viñeta).
// ============================================================
import { NextResponse } from "next/server";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    const body: any = await req.json().catch(() => ({}));
    const raw = String(body?.prompt || "").trim().slice(0, 600);
    if (!raw) {
      return NextResponse.json({ error: "sin_prompt" }, { status: 400 });
    }
    const seed = Number.isFinite(Number(body?.seed)) && Number(body.seed) > 0
      ? Math.floor(Number(body.seed)) % 1_000_000
      : Math.floor(Math.random() * 1_000_000);
    const width = Math.min(1280, Math.max(512, Math.round(Number(body?.width) || 1024)));
    const height = Math.min(1280, Math.max(512, Math.round(Number(body?.height) || 1024)));
    const prompt = `${raw}, colorful, high quality, digital art`;
    const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?width=${width}&height=${height}&seed=${seed}&nologo=true`;
    return NextResponse.json({ url, seed });
  } catch {
    return NextResponse.json({ error: "error_interno" }, { status: 500 });
  }
}
