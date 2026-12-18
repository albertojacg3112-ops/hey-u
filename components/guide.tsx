// Tutorial de Hey U!: recorrido inicial de 5 pantallas (primera vez) y
// sección "Guía" siempre disponible desde el perfil y los ajustes.
"use client";
import React, { useState } from "react";
import { useStore } from "./store";
import { HeyULogo, Icon } from "./icons";
import { PrimaryButton } from "./ui";

const SLIDES: { icon: string; title: string; text: string; bullets: string[] }[] = [
  {
    icon: "sparkle",
    title: "Tu red social real",
    text: "Esta versión está 100% conectada: lo que publiques y mandes llega de verdad a tus amigos.",
    bullets: ["Cuenta real con tu correo o teléfono", "Todo se sincroniza al instante", "Empieza del cero: aquí mandas tú"],
  },
  {
    icon: "chat",
    title: "Chats que llegan",
    text: "Mensajes en tiempo real, uno a uno o en grupos.",
    bullets: ["Nuevo chat: elige a un amigo conectado", "Crea grupos con varios amigos", "Reacciones, destacados y mensajes temporales"],
  },
  {
    icon: "status",
    title: "Historias y Feed",
    text: "Publica lo que te pase y reacciona al de los demás.",
    bullets: ["Historias de 24 h: texto o foto", "Feed: publicaciones con foto y texto", "Me gusta y comentarios en tiempo real"],
  },
  {
    icon: "radio",
    title: "Canales",
    text: "Tu propio espacio para tu banda, tu negocio o tu banda sonora.",
    bullets: ["Crea tu canal en dos toques", "Publica y que te sigan tus amigos", "Únete a canales de otros y comenta"],
  },
  {
    icon: "users",
    title: "Invita a tu banda",
    text: "La magia está en invitar: todos los que entren con tu enlace quedan conectados contigo.",
    bullets: ["Nuevo chat › Invitar amigos", "Envía el enlace por SMS o WhatsApp", "Si usan Android, elige de tu agenda"],
  },
];

// ============ Recorrido inicial ============
export function Tour() {
  const { s, setTourDone } = useStore();
  const [idx, setIdx] = useState(0);
  if (!s.onboarded || s.tourDone) return null;
  const slide = SLIDES[idx];
  const done = () => setTourDone();
  return (
    <div className="fixed inset-0 z-[98] bg-[#0b0b16]/97 backdrop-blur-sm flex flex-col">
      <div className="flex-1 flex flex-col items-center justify-center px-8 text-center max-w-md mx-auto w-full">
        <div className="fadeup" key={idx}>
          <span className="w-16 h-16 rounded-3xl grad grid place-items-center text-white mx-auto"><Icon name={slide.icon} size={30} /></span>
          <h2 className="text-3xl font-extrabold mt-6 tracking-tight">{slide.title}</h2>
          <p className="text-dim mt-3 leading-relaxed">{slide.text}</p>
          <ul className="mt-5 space-y-2 text-left mx-auto w-fit">
            {slide.bullets.map((b) => (
              <li key={b} className="flex items-start gap-2 text-sm text-ink/90">
                <span className="mt-0.5 w-4.5 h-4.5 rounded-full grid place-items-center shrink-0" style={{ background: "var(--accent)", width: 18, height: 18 }}>
                  <Icon name="check" size={10} stroke={3} />
                </span>
                {b}
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="pb-[max(env(safe-area-inset-bottom),28px)] pt-2 flex flex-col items-center gap-5">
        <div className="flex gap-2">
          {SLIDES.map((_, i) => (
            <button key={i} onClick={() => setIdx(i)} aria-label={`Paso ${i + 1}`}
              className={`h-2 rounded-full transition-all ${i === idx ? "w-7" : "w-2 bg-white/20"}`}
              style={i === idx ? { background: "var(--accent)" } : undefined} />
          ))}
        </div>
        <div className="flex flex-col items-center gap-2 w-72">
          {idx < SLIDES.length - 1 ? (
            <PrimaryButton className="w-full" onClick={() => setIdx((i) => i + 1)}>Siguiente</PrimaryButton>
          ) : (
            <PrimaryButton className="w-full" onClick={done}>¡Empezar a usar Hey U!</PrimaryButton>
          )}
          <button onClick={done} className="text-sm text-dim underline underline-offset-4">Saltar el tutorial</button>
        </div>
      </div>
    </div>
  );
}

// ============ Guía completa (desde Perfil o Ajustes) ============
const SECTIONS: { title: string; icon: string; steps: string[] }[] = [
  {
    title: "1. Crea tu cuenta y entra", icon: "shield",
    steps: [
      "Toca Crear mi cuenta y elige correo o teléfono.",
      "Con correo: escribe tu correo y una contraseña de 6+ letras. Te llega un correo de bienvenida.",
      "Con teléfono (si está activado): te llega un SMS con un código de 6 dígitos.",
      "Acepta los términos, da los permisos y elige tu nombre. ¡Listo!",
      "La próxima vez usa «Ya tengo cuenta» para entrar con el mismo correo y contraseña.",
    ],
  },
  {
    title: "2. Invita a tus amigos", icon: "users",
    steps: [
      "Ve a Chats › botón Nuevo chat › Invitar amigos.",
      "En Android puedes tocar «Elegir de mis contactos» y marcar a quien quieras.",
      "Mándale el enlace por SMS o WhatsApp: la app abre el mensaje ya escrito.",
      "El enlace lleva tu código personal: cuando tu amigo cree su cuenta, quedarán conectados automáticamente.",
      "También puedes copiar el enlace o compartirlo en cualquier otra app con «Compartir invitación».",
      "Cuando alguien de tu agenda ya esté en Hey U!, aparecerá como contacto y podrán chatear.",
    ],
  },
  {
    title: "3. Arma tu feed", icon: "home",
    steps: [
      "En la pestaña Feed toca el recuadro «¿Qué estás pensando?».",
      "Escribe tu publicación y agrega una foto desde tu galería o la cámara si quieres.",
      "Toca Publicar: aparecerá en el feed de todos tus amigos al instante.",
      "Pulsa «Me gusta» en las publicaciones de otros o entra a Comentar para escribir.",
      "Mientras más amigos invites y publique, más vivo estará tu feed.",
    ],
  },
  {
    title: "4. Publica historias (24 h)", icon: "status",
    steps: [
      "En Novedades toca «Tu estado» con el botón +.",
      "Elige Estado de texto (con fondos de colores) o Foto con la cámara.",
      "Tu historia desaparece sola a las 24 horas.",
      "Tus amigos pueden responderte desde el visor y la respuesta llega a tu chat.",
    ],
  },
  {
    title: "5. Chats y grupos", icon: "chat",
    steps: [
      "Nuevo chat abre una conversación 1 a 1 con cualquier amigo conectado.",
      "Para un grupo: Nuevo chat › Crear un grupo, elige un nombre y marca a los miembros.",
      "Mantén presionado un mensaje para reaccionar, destacar o eliminarlo.",
      "En Privacidad puedes activar mensajes temporales (24 h, 7 días o 90 días).",
      "El check gris/violeta indica que tu mensaje ya se entregó y leído.",
    ],
  },
  {
    title: "6. Crea tu canal", icon: "radio",
    steps: [
      "Ve a la pestaña Canales y toca «Crear mi canal».",
      "Ponle nombre y descripción: tu banda, tus ventas, tus memes…",
      "Publica mensajes: los verán todos tus seguidores.",
      "Comparte tu canal pidiendo a tus amigos que lo busquen en la lista y toquen «Unirme».",
    ],
  },
  {
    title: "7. Tu perfil y privacidad", icon: "user",
    steps: [
      "Toca tu foto (arriba a la derecha) para editar nombre, estado y foto de perfil.",
      "Con la cámara puedes tomar una foto nueva para tu perfil.",
      "En Ajustes › Privacidad controlas última conexión, bloqueos y mensajes temporales.",
      "En Ajustes › Apariencia cambia colores, fondo del chat y hasta el ícono de la app.",
      "Al final de Ajustes puedes cerrar sesión o eliminar tu cuenta.",
    ],
  },
  {
    title: "8. Llamadas (muy pronto)", icon: "phone",
    steps: [
      "Las llamadas y videollamadas entre usuarios están en construcción.",
      "En la fase 2 podrás llamar con voz y video desde cualquier chat.",
      "Los permisos de cámara y micrófono ya quedan listos para cuando llegue.",
    ],
  },
];

export function GuideScreen({ open, onClose }: { open: boolean; onClose: () => void }) {
  if (!open) return null;
  const [openSec, setOpenSec] = useState<number>(0);
  return (
    <div className="fixed inset-0 z-[110] bg-[var(--bg)] flex flex-col">
      <div className="glass border-b border-line flex items-center gap-2 px-3 py-3 z-10" style={{ paddingTop: "max(env(safe-area-inset-top), 12px)" }}>
        <button onClick={onClose} className="p-2 rounded-full hover:bg-white/10" aria-label="Cerrar"><Icon name="left" size={20} /></button>
        <h2 className="font-bold text-base">Guía de Hey U!</h2>
      </div>
      <div className="flex-1 overflow-y-auto px-4 pb-24">
        <div className="flex items-center gap-4 mt-4 mb-1 bg-surface border border-line rounded-3xl p-4">
          <HeyULogo size={40} />
          <div>
            <p className="font-bold text-sm">Todo lo que puedes hacer</p>
            <p className="text-[11px] text-dim">Toca cada sección para ver los pasos</p>
          </div>
        </div>
        {SECTIONS.map((sec, i) => (
          <div key={sec.title} className="bg-surface border border-line rounded-3xl mt-3 overflow-hidden">
            <button onClick={() => setOpenSec(openSec === i ? -1 : i)} className="w-full flex items-center gap-3 p-3.5 text-left hover:bg-white/5">
              <span className="w-9 h-9 rounded-xl grad grid place-items-center text-white shrink-0"><Icon name={sec.icon} size={17} /></span>
              <span className="flex-1 text-sm font-semibold">{sec.title}</span>
              <span className="text-dim transition-transform shrink-0" style={{ transform: openSec === i ? "rotate(90deg)" : undefined }}><Icon name="right" size={16} /></span>
            </button>
            {openSec === i && (
              <ol className="px-5 pb-4 space-y-2 list-decimal list-inside">
                {sec.steps.map((st) => (
                  <li key={st} className="text-[13px] text-dim leading-relaxed">{st}</li>
                ))}
              </ol>
            )}
          </div>
        ))}
        <p className="text-center text-[11px] text-dim mt-5">¿Dudas? soporte@heyu.app · Hecho en México</p>
      </div>
    </div>
  );
}
