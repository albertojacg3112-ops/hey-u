// Último recurso anti-caídas de Hey U!: si todo el árbol de React
// falla, esta pantalla amable se repara sola (recarga automática).
// Con guarda anti-bucle: solo auto-reintenta una vez por sesión.
"use client";
import { useEffect, useState } from "react";

const RETRY_FLAG = "heyu_gerr_autoretry";

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const [sec, setSec] = useState(6);
  const [auto, setAuto] = useState(() => {
    try { return !sessionStorage.getItem(RETRY_FLAG); } catch { return true; }
  });

  useEffect(() => {
    try { console.warn("[Hey U!] error global:", error?.message); } catch { /* */ }
    try { sessionStorage.setItem(RETRY_FLAG, "1"); } catch { /* */ }
    if (!auto) return;
    const iv = window.setInterval(() => setSec((s) => s - 1), 1000);
    return () => window.clearInterval(iv);
  }, [error, auto]);

  useEffect(() => {
    if (auto && sec <= 0) reset();
  }, [auto, sec, reset]);

  return (
    <html lang="es">
      <body style={{ margin: 0, background: "#0b0b16", fontFamily: "system-ui, -apple-system, sans-serif" }}>
        <div style={{ minHeight: "100dvh", display: "grid", placeItems: "center", padding: 24 }}>
          <div style={{ maxWidth: 380, width: "100%", textAlign: "center" }}>
            <div style={{
              width: 64, height: 64, margin: "0 auto 16px", borderRadius: 22, background: "rgba(255,255,255,0.06)",
              display: "grid", placeItems: "center", fontSize: 28,
            }}>⚠️</div>
            <h1 style={{ color: "#fff", fontSize: 20, fontWeight: 800, margin: 0 }}>La página no pudo cargar</h1>
            <p style={{ color: "rgba(255,255,255,0.55)", fontSize: 14, lineHeight: 1.5, marginTop: 8 }}>
              Tus datos están a salvo en la nube.{" "}
              {auto ? <>Reintentamos automáticamente en {Math.max(0, sec)} s.</> : "Reintento automático detenido."}
            </p>
            <div style={{ display: "grid", gap: 8, marginTop: 24 }}>
              <button
                onClick={() => { try { sessionStorage.removeItem(RETRY_FLAG); } catch { /* */ } reset(); }}
                style={{
                  width: "100%", padding: 14, borderRadius: 16, border: "none", cursor: "pointer",
                  background: "linear-gradient(135deg,#f97316,#ec4899)", color: "#fff", fontWeight: 700, fontSize: 15,
                }}
              >
                Reintentar ahora
              </button>
              <button onClick={() => window.location.reload()} style={{
                width: "100%", padding: 14, borderRadius: 16, cursor: "pointer",
                background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.15)", color: "#fff", fontWeight: 600, fontSize: 14,
              }}>
                Recargar la app
              </button>
              <button onClick={() => { try { window.history.back(); } catch { window.location.reload(); } }} style={{
                width: "100%", padding: 14, borderRadius: 16, cursor: "pointer",
                background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.15)", color: "#fff", fontWeight: 600, fontSize: 14,
              }}>
                Volver
              </button>
              {auto && (
                <button onClick={() => setAuto(false)} style={{
                  width: "100%", padding: 8, background: "transparent", border: "none",
                  color: "rgba(255,255,255,0.4)", fontSize: 12, textDecoration: "underline", cursor: "pointer",
                }}>
                  Detener reintento automático
                </button>
              )}
            </div>
          </div>
        </div>
      </body>
    </html>
  );
}
