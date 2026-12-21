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
    title: "Wyless: tus chats",
    text: "Mensajes en tiempo real, uno a uno o en grupos.",
    bullets: ["Nuevo chat: elige a un amigo conectado", "Crea grupos con varios amigos", "Reacciones, destacados y mensajes temporales"],
  },
  {
    icon: "status",
    title: "Historias y Blynk",
    text: "Publica lo que te pase y reacciona al de los demás.",
    bullets: ["Historias de 24 h: texto o foto", "Blynk: publicaciones y videos verticales", "Me gusta y comentarios en tiempo real"],
  },
  {
    icon: "radio",
    title: "Zyless: tus canales",
    text: "Tu propio espacio para tu banda, tu negocio o tu banda sonora.",
    bullets: ["Crea tu canal en dos toques", "Publica y que te sigan tus amigos", "Únete a canales de otros y comenta"],
  },
  {
    icon: "users",
    title: "Invita a tu banda",
    text: "La magia está en invitar: todos los que entren con tu enlace quedan conectados contigo.",
    bullets: ["Nuevo chat › Invitar amigos", "Envía el enlace por SMS o mensajería", "Si usan Android, elige de tu agenda"],
  },
  {
    icon: "video",
    title: "Directos que dan dinero",
    text: "Transmite en vivo, recibe regalos Gold Coins y gana dinero real con tus fans.",
    bullets: ["Toca la pantalla para mandar corazones", "Stickers con animaciones espectaculares", "50% del dinero de regalos es tuyo"],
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
      "Ve a Wyless › botón Nuevo chat › Invitar amigos.",
      "En Android puedes tocar «Elegir de mis contactos» y marcar a quien quieras.",
      "Mándale el enlace por SMS o por mensajería: la app abre el mensaje ya escrito.",
      "El enlace lleva tu código personal: cuando tu amigo cree su cuenta, quedarán conectados automáticamente.",
      "También puedes copiar el enlace o compartirlo en cualquier otra app con «Compartir invitación».",
      "Cuando alguien de tu agenda ya esté en Hey U!, aparecerá como contacto y podrán chatear.",
    ],
  },
  {
    title: "3. Arma tu Blynk", icon: "home",
    steps: [
      "En la pestaña Blynk toca el recuadro «¿Qué estás pensando?».",
      "Escribe tu publicación y agrega una foto desde tu galería o la cámara si quieres.",
      "Toca Publicar: aparecerá en el Blynk de todos tus amigos al instante.",
      "Pulsa «Me gusta» en las publicaciones de otros o entra a Comentar para escribir.",
      "Mientras más amigos invites y publique, más vivo estará tu Blynk.",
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
    title: "5. Wyless: chats y grupos", icon: "chat",
    steps: [
      "Nuevo chat abre una conversación 1 a 1 con cualquier amigo conectado.",
      "Para un grupo: Nuevo chat › Crear un grupo, elige un nombre y marca a los miembros.",
      "Mantén presionado un mensaje para reaccionar, destacar o eliminarlo.",
      "En Privacidad puedes activar mensajes temporales (24 h, 7 días o 90 días).",
      "El check gris/violeta indica que tu mensaje ya se entregó y leído.",
    ],
  },
  {
    title: "6. Crea tu canal en Zyless", icon: "radio",
    steps: [
      "Ve a la pestaña Zyless y toca «Crear mi canal».",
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
    title: "8. Directos con estilo (regalos, fans y ventanitas)", icon: "video",
    steps: [
      "Botón «+» › Live para transmitir, o entra al banner EN VIVO de un canal para ver.",
      "Toca la pantalla en cualquier momento: mandas corazones flotantes y subes el contador de likes.",
      "Comenta en vivo con la caja «Di algo bonito…»; todos los espectadores lo ven al instante.",
      "Toca «+ Seguir» para seguir al creador y no perderte sus directos.",
      "Abre 🎁 Regalos y envía stickers: verás su animación en pantalla y subirás de nivel de FAN.",
      "Como creador, el botón de usuarios abre Ventanitas: invita a un espectador y su cámara aparece en tu directo.",
      "De cada regalo recibes el 50% (el otro 50% sostiene Hey U!): revisa tus ganancias en el Monedero.",
      "Las monedas que Hey U! te REGALA no se pueden retirar como dinero: úsalas para regalos y mejoras dentro de la app.",
    ],
  },
  {
    title: "9. Gold Coins: cómpralos y úsalos", icon: "star",
    steps: [
      "En Ajustes › Monedero Gold Coins ves tu saldo: compradas y regaladas por separado.",
      "Con «Comprar Gold Coins con tarjeta» eliges un paquete: desde $10 hasta $500 USD (cada moneda vale $0.01).",
      "El pago es seguro con tarjeta de débito o crédito por la pasarela de pagos; las monedas llegan solas a tu monedero.",
      "Las monedas compradas pueden convertirse en ganancias reales para los creadores cuando les regalas en sus directos.",
      "Las monedas regaladas por la app son de uso interno: sirven para regalos, stickers y Flux Studio, pero no se pueden retirar.",
    ],
  },
  {
    title: "10. Flux Studio: crea imágenes con IA", icon: "sparkle",
    steps: [
      "Toca el botón + y elige Flux Studio.",
      "Escribe lo que imaginas (o toca una idea) y la IA pinta la imagen en segundos.",
      "Tus primeras 3 imágenes son gratis; después cuestan 50 Gold Coins cada una.",
      "Publica tu creación en Blynk o en tu Historia con un toque.",
    ],
  },
  {
    title: "11. Flint: descubre personas", icon: "users",
    steps: [
      "Ve a Chats › botón burbuja › «Flint».",
      "Activa «Aparecer en Flint» para que tu tarjeta se muestre a otras personas.",
      "Toca ❤ si te gusta alguien o ✕ para pasar a la siguiente tarjeta.",
      "Si ustedes dos se dan like, ¡es recíproco!: quedan conectados como contactos y pueden chatear al instante.",
      "En «Les gustas» ves quién te dio like y puedes responder; en «Coincidencias» están sus chats.",
      "Con el Modo fantasma activo (Ajustes › Privacidad) tu tarjeta no aparece: privacidad total.",
    ],
  },
  {
    title: "12. Monetiza tus publicaciones", icon: "star",
    steps: [
      "Tus amigos pueden tocar «🎁 Regalar» en tus publicaciones de Blynk y enviarte Gold Coins.",
      "De cada regalo recibes el 50%: reclámalo en tu Monedero (Ajustes › Monedero Gold Coins).",
      "En los directos también: regalos con animación, nivel de FAN y venta de productos con tu catálogo.",
      "Las monedas compradas con tarjeta se convierten en ganancias reales para los creadores.",
    ],
  },
  {
    title: "13. Zwish: ve películas en grupo", icon: "play",
    steps: [
      "Toca el botón + y elige «Zwish · Ver en grupo».",
      "Crea una sala con el video que quieras compartir: te dará un código de 5 letras.",
      "Tus amigos se unen con el código y ven la película sincronizada contigo.",
      "Chatean, mandan reacciones y quien creó la sala controla el video.",
    ],
  },
  {
    title: "14. Orex: videos creados con IA", icon: "film",
    steps: [
      "Toca el botón + y elige «Orex · Video con IA».",
      "Escribe una idea (ej. un amanecer en la playa) y elige cuántas escenas quieres: 3, 4 o 5.",
      "La IA pinta cada escena; si una no te gusta, tócala para rehacerla.",
      "Toca «Montar el video»: Orex lo arma en vertical con movimiento de cámara y fundidos.",
      "Elige música de la biblioteca libre (opcional) y publícalo en Blynk o descárgalo.",
    ],
  },
  {
    title: "15. Job: tu IA personal", icon: "sparkle",
    steps: [
      "Toca el botón + y elige «Job · Tu IA personal».",
      "Pídele ideas para publicar, textos, guiones para tus videos o consejos para crecer.",
      "También responde preguntas generales; habla español y siempre te contesta amable.",
      "Tu conversación se guarda solo en tu teléfono: puedes borrarla con «Limpiar».",
    ],
  },
  {
    title: "16. Llamadas (muy pronto)", icon: "phone",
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
        <p className="text-center text-[10px] text-dim mt-1 pb-2">© 2026 Grupo Gold Life Int. by J. Alberto Campos G. · Todos los derechos reservados</p>
      </div>
    </div>
  );
}
