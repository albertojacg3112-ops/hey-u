// Cámara real: toma fotos y graba video con getUserMedia + MediaRecorder
"use client";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { useStore } from "./store";
import { Icon } from "./icons";
import { fmtClock } from "./data";
import { useEscape } from "./ui";

export default function CameraCapture() {
  const { camera, closeCamera, toast } = useStore();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const [mode, setMode] = useState<"photo" | "video">(camera?.mode ?? "photo");
  const [facing, setFacing] = useState<"user" | "environment">("user");
  const [error, setError] = useState<string | null>(null);
  const [recording, setRecording] = useState(false);
  const [recSec, setRecSec] = useState(0);
  const [flash, setFlash] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const stopStream = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }, []);

  const startStream = useCallback(async (f: "user" | "environment") => {
    stopStream();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: f, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: mode === "video",
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }
      setError(null);
    } catch {
      setError("No se pudo acceder a la cámara. Puedes subir un archivo desde tu galería.");
    }
  }, [mode, stopStream]);

  useEffect(() => {
    if (camera) {
      setMode(camera.mode);
      startStream(facing);
    }
    return () => { stopStream(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [camera, facing]);

  useEscape(closeCamera, !!camera);

  const capturePhoto = useCallback(() => {
    const v = videoRef.current;
    if (!v || !v.videoWidth) return;
    const canvas = document.createElement("canvas");
    const maxW = 1024;
    const scale = Math.min(1, maxW / v.videoWidth);
    canvas.width = Math.round(v.videoWidth * scale);
    canvas.height = Math.round(v.videoHeight * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    if (facing === "user") { ctx.translate(canvas.width, 0); ctx.scale(-1, 1); }
    ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
    setFlash(true);
    window.setTimeout(() => setFlash(false), 180);
    const src = canvas.toDataURL("image/jpeg", 0.86);
    camera?.onCapture({ kind: "image", src, mime: "image/jpeg" });
    stopStream();
    closeCamera();
  }, [camera, closeCamera, facing, stopStream]);

  const startRecording = useCallback(() => {
    const stream = streamRef.current;
    if (!stream) return;
    try {
      chunksRef.current = [];
      const rec = new MediaRecorder(stream, { mimeType: MediaRecorder.isTypeSupported("video/webm;codecs=vp9") ? "video/webm;codecs=vp9" : "video/webm" });
      rec.ondataavailable = (e) => { if (e.data.size > 0) chunksRef.current.push(e.data); };
      rec.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: "video/webm" });
        const reader = new FileReader();
        reader.onload = () => {
          camera?.onCapture({ kind: "video", src: String(reader.result), durationSec: recSec, mime: "video/webm" });
          stopStream();
          closeCamera();
        };
        reader.readAsDataURL(blob);
      };
      rec.start(250);
      recorderRef.current = rec;
      setRecording(true);
      setRecSec(0);
    } catch {
      toast("La grabación de video no está disponible en este navegador");
    }
  }, [camera, closeCamera, recSec, stopStream, toast]);

  const stopRecording = useCallback(() => {
    recorderRef.current?.stop();
    setRecording(false);
  }, []);

  useEffect(() => {
    if (!recording) return;
    const iv = window.setInterval(() => setRecSec((x) => x + 1), 1000);
    return () => window.clearInterval(iv);
  }, [recording]);

  // Límite por clip: 30s normal, 5s para estados (novedades)
  const maxSec = camera?.maxDurationSec ?? 30;
  useEffect(() => {
    if (recording && recSec >= maxSec) stopRecording();
  }, [recording, recSec, maxSec, stopRecording]);

  const onPickFile = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !camera) return;
    const reader = new FileReader();
    const isVideo = file.type.startsWith("video");
    reader.onload = () => {
      camera.onCapture({ kind: isVideo ? "video" : "image", src: String(reader.result), mime: file.type });
      stopStream();
      closeCamera();
    };
    reader.readAsDataURL(file);
  }, [camera, closeCamera, stopStream]);

  if (!camera) return null;

  return (
    <div className="fixed inset-0 z-[80] bg-black flex flex-col">
      <input ref={fileInputRef} type="file" accept="image/*,video/*" className="hidden" onChange={onPickFile} />

      <div className="flex items-center justify-between px-4 pt-[max(env(safe-area-inset-top),12px)] pb-2">
        <button onClick={closeCamera} className="p-2 rounded-full bg-white/10 text-white" aria-label="Cerrar cámara">
          <Icon name="x" size={20} />
        </button>
        <div className="flex items-center gap-1 bg-white/10 rounded-full p-1 text-sm font-semibold">
          <button onClick={() => !recording && setMode("photo")} className={`px-3 py-1.5 rounded-full transition ${mode === "photo" ? "bg-white text-black" : "text-white/80"}`}>Foto</button>
          <button onClick={() => !recording && setMode("video")} className={`px-3 py-1.5 rounded-full transition ${mode === "video" ? "bg-white text-black" : "text-white/80"}`}>Video</button>
        </div>
        <button
          onClick={() => { const f = facing === "user" ? "environment" : "user"; setFacing(f); startStream(f); }}
          className="p-2 rounded-full bg-white/10 text-white"
          aria-label="Cambiar cámara"
        >
          <Icon name="switch" size={20} />
        </button>
      </div>

      <div className="relative flex-1 overflow-hidden">
        <video ref={videoRef} className="absolute inset-0 w-full h-full object-cover" playsInline muted autoPlay
          style={{ transform: facing === "user" ? "scaleX(-1)" : undefined }} />
        {flash && <div className="absolute inset-0 bg-white/80" />}
        {error && (
          <div className="absolute inset-0 grid place-items-center p-8 text-center bg-black/80">
            <div>
              <div className="w-16 h-16 mx-auto rounded-full bg-white/10 grid place-items-center mb-4 text-white/60">
                <Icon name="camera" size={28} />
              </div>
              <p className="text-white/80 text-sm max-w-[280px] mx-auto">{error}</p>
              <button onClick={() => fileInputRef.current?.click()} className="mt-4 grad text-white font-semibold px-5 py-2.5 rounded-2xl text-sm">
                Subir desde galería
              </button>
            </div>
          </div>
        )}
        {recording && (
          <div className="absolute top-4 left-1/2 -translate-x-1/2 flex items-center gap-2 bg-black/60 rounded-full px-3 py-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse" />
            <span className="text-white text-sm font-semibold tabular-nums">{fmtClock(recSec)}</span>
          </div>
        )}
        <div className="absolute bottom-3 left-3 text-white/60 text-xs bg-black/40 rounded-full px-3 py-1">
          {mode === "video" ? `Máximo ${maxSec} segundos por clip` : "Hey U! Cámara"}
        </div>
      </div>

      <div className="flex items-center justify-around px-8 pb-[max(env(safe-area-inset-bottom),20px)] pt-4 bg-black">
        <button onClick={() => fileInputRef.current?.click()} className="p-3 rounded-full bg-white/10 text-white" aria-label="Galería">
          <Icon name="image" size={22} />
        </button>
        {mode === "photo" ? (
          <button onClick={capturePhoto} disabled={!!error}
            className="w-[74px] h-[74px] rounded-full border-4 border-white p-1.5 active:scale-90 transition disabled:opacity-30" aria-label="Tomar foto">
            <span className="block w-full h-full rounded-full grad" />
          </button>
        ) : recording ? (
          <button onClick={stopRecording} className="w-[74px] h-[74px] rounded-full border-4 border-red-500 p-1.5 active:scale-90 transition" aria-label="Detener grabación">
            <span className="block w-full h-full rounded-lg bg-red-500" />
          </button>
        ) : (
          <button onClick={startRecording} disabled={!!error}
            className="w-[74px] h-[74px] rounded-full border-4 border-white p-1.5 active:scale-90 transition disabled:opacity-30" aria-label="Grabar video">
            <span className="block w-full h-full rounded-full bg-red-500" />
          </button>
        )}
        <div className="p-3 rounded-full bg-white/5 text-transparent" aria-hidden="true">
          <Icon name="image" size={22} />
        </div>
      </div>
    </div>
  );
}
