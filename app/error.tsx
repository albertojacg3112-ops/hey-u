// Pantalla de error de la ruta (Next.js App Router).
// El agente autorreparador de Hey U!: reintenta solo, con cuenta regresiva.
// Si el fallo se repite, detiene el automático para no entrar en bucle.
"use client";
import { useEffect, useState } from "react";
import { logError } from "@/components/autorepair";

const RETRY_FLAG = "heyu_err_autoretry";

export default function RouteError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const [sec, setSec] = useState(6);
  // Solo reintenta automático la PRIMERA vez de esta sesión de pestaña
  const [auto, setAuto] = useState(() => {
    try { return !sessionStorage.getItem(RETRY_FLAG); } catch { return true; }
  });

  useEffect(() => {
    logError("route", error?.message ?? "error de página", error?.digest);
    try { sessionStorage.setItem(RETRY_FLAG, "1"); } catch { /* */ }
  }, [error]);

  useEffect(() => {
    if (!auto) return;
    const iv = window.setInterval(() => setSec((s) => s - 1), 1000);
    return () => window.clearInterval(iv);
  }, [auto]);

  useEffect(() => {
    if (auto && sec <= 0) reset();
  }, [auto, sec, reset]);

  return (
    <div className="fixed inset-0 grid place-items-center bg-[#0b0b16] px-6">
      <div className="w-full max-w-sm text-center">
        <div className="mx-auto w-16 h-16 rounded-3xl bg-white/5 grid place-items-center mb-4">
          <span className="w-8 h-8 rounded-full border-[3px] border-white/15 border-t-[#f97316] animate-spin" />
        </div>
        <h1 className="text-white text-xl font-extrabold">La página no pudo cargar</h1>
        <p className="text-white/55 text-sm mt-2 leading-relaxed">
          Tus datos están a salvo. {auto ? <>Reintentamos automáticamente en <b className="text-white">{Math.max(0, sec)} s</b>.</> : "Reintento automático detenido; usa los botones."}
        </p>
        <div className="grid gap-2 mt-6">
          <button
            onClick={() => { try { sessionStorage.removeItem(RETRY_FLAG); } catch { /* */ } reset(); }}
            className="grad w-full text-white font-bold rounded-2xl py-3.5"
          >
            Reintentar ahora
          </button>
          <button onClick={() => window.location.reload()} className="bg-white/5 border border-white/15 text-white font-semibold rounded-2xl py-3.5 text-sm">
            Recargar la app
          </button>
          <button onClick={() => { try { window.history.back(); } catch { window.location.reload(); } }}
            className="bg-white/5 border border-white/15 text-white font-semibold rounded-2xl py-3.5 text-sm">
            Volver
          </button>
          {auto && (
            <button onClick={() => setAuto(false)} className="text-white/40 text-xs underline py-1">
              Detener reintento automático
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
