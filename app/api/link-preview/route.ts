// API de Hey U!: previsualización de enlaces con imagen (OpenGraph).
// El navegador no puede leer HTML de otros sitios por CORS; este
// endpoint del servidor lo hace por la app y devuelve metadatos.
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

const UA = "Mozilla/5.0 (compatible; HeyULinkPreview/2.0; +https://hey-u-wine.vercel.app)";
const TIMEOUT_MS = 6500;
const MAX_HTML_BYTES = 900_000;

// Bloquea direcciones internas (SSRF)
function isPublicUrl(raw: string): boolean {
  try {
    const u = new URL(raw);
    if (u.protocol !== "http:" && u.protocol !== "https:") return false;
    const host = u.hostname.toLowerCase();
    if (host === "localhost" || host.endsWith(".local") || host.endsWith(".internal")) return false;
    if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) {
      const parts = host.split(".").map(Number);
      if (parts[0] === 10 || parts[0] === 127 || parts[0] === 0) return false;
      if (parts[0] === 192 && parts[1] === 168) return false;
      if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return false;
      if (parts[0] === 169 && parts[1] === 254) return false;
      if (parts[0] >= 224) return false;
    }
    return true;
  } catch { return false; }
}

function pick(html: string, re: RegExp): string {
  return html.match(re)?.[1]?.trim() ?? "";
}

function decode(s: string): string {
  return s.replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ");
}

function meta(html: string, url: string): { title: string; desc: string; image: string; siteName: string } {
  const title =
    decode(pick(html, /<meta[^>]+property=["']og:title["'][^>]*content=["']([^"']+)["']/i)) ||
    decode(pick(html, /<meta[^>]+content=["']([^"']+)["'][^>]*property=["']og:title["']/i)) ||
    decode(pick(html, /<meta[^>]+name=["']twitter:title["'][^>]*content=["']([^"']+)["']/i)) ||
    decode(pick(html, /<title[^>]*>([^<]+)<\/title>/i));
  const desc =
    decode(pick(html, /<meta[^>]+property=["']og:description["'][^>]*content=["']([^"']+)["']/i)) ||
    decode(pick(html, /<meta[^>]+content=["']([^"']+)["'][^>]*property=["']og:description["']/i)) ||
    decode(pick(html, /<meta[^>]+name=["']description["'][^>]*content=["']([^"']+)["']/i)) ||
    decode(pick(html, /<meta[^>]+name=["']twitter:description["'][^>]*content=["']([^"']+)["']/i));
  let image =
    decode(pick(html, /<meta[^>]+property=["']og:image(?::secure_url)?["'][^>]*content=["']([^"']+)["']/i)) ||
    decode(pick(html, /<meta[^>]+content=["']([^"']+)["'][^>]*property=["']og:image["']/i)) ||
    decode(pick(html, /<meta[^>]+name=["']twitter:image(?::src)?["'][^>]*content=["']([^"']+)["']/i));
  const siteName = decode(pick(html, /<meta[^>]+property=["']og:site_name["'][^>]*content=["']([^"']+)["']/i)) ||
    (() => { try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return ""; } })();

  if (image && !/^https?:\/\//i.test(image)) {
    try { image = new URL(image, url).toString(); } catch { image = ""; }
  }
  return {
    title: (title || siteName || url).slice(0, 140),
    desc: desc.slice(0, 240),
    image: image.slice(0, 1200),
    siteName,
  };
}

export async function GET(req: NextRequest) {
  const raw = req.nextUrl.searchParams.get("url") ?? "";
  if (!raw || !isPublicUrl(raw)) {
    return NextResponse.json({ ok: false, error: "URL no válida" }, { status: 400 });
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(raw, {
      signal: controller.signal,
      redirect: "follow",
      headers: { "User-Agent": UA, Accept: "text/html,application/xhtml+xml" },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const ct = res.headers.get("content-type") ?? "";
    if (!ct.includes("html")) throw new Error("no-html");
    const buf = await res.arrayBuffer();
    const html = new TextDecoder().decode(buf.slice(0, MAX_HTML_BYTES));
    const data = meta(html, res.url || raw);
    return NextResponse.json({ ok: true, url: res.url || raw, ...data }, {
      headers: { "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800" },
    });
  } catch {
    // Sin metadatos: devolvemos lo mínimo para renderizar una tarjeta simple
    let host = raw;
    try { host = new URL(raw).hostname.replace(/^www\./, ""); } catch { /* */ }
    return NextResponse.json({ ok: true, url: raw, title: host, desc: "", image: "", siteName: host }, {
      headers: { "Cache-Control": "public, s-maxage=3600" },
    });
  } finally {
    clearTimeout(timer);
  }
}
