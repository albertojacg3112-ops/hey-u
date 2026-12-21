// ============================================================
// API · STUDIO IA · generar imágenes con inteligencia artificial
//
// Recibe un texto (prompt) y devuelve la URL de una imagen generada
// por IA (servicio gratuito Pollinations, sin llave ni costo).
// La imagen se muestra en la app y se puede publicar al Feed o Historia.
// ============================================================
import { NextResponse } from "next/server";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    const body: any = await req.json().catch(() => ({}));
    const raw = String(body?.prompt || "").trim().slice(0, 300);
    if (!raw) {
      return NextResponse.json({ error: "sin_prompt" }, { status: 400 });
    }
    const seed = Math.floor(Math.random() * 1_000_000);
    const prompt = `${raw}, colorful, high quality, digital art`;
    const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?width=1024&height=1024&seed=${seed}&nologo=true`;
    return NextResponse.json({ url });
  } catch {
    return NextResponse.json({ error: "error_interno" }, { status: 500 });
  }
}
