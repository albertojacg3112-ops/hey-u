// Documentos legales de Hey U!: Términos y Condiciones, Política de Privacidad y Permisos.
// Se abren desde el registro, los ajustes o el pie de cualquier pantalla.
"use client";
import React, { useEffect, useState } from "react";
import { Icon } from "./icons";
import { useEscape } from "./ui";

export type LegalDoc = "terminos" | "privacidad" | "permisos" | null;

// Bus global para abrir documentos legales desde cualquier componente
const listeners = new Set<(d: LegalDoc) => void>();
export function openLegal(doc: Exclude<LegalDoc, null>) {
  listeners.forEach((l) => l(doc));
}
export function LegalViewer() {
  const [doc, setDoc] = useState<LegalDoc>(null);
  useEffect(() => {
    listeners.add(setDoc);
    return () => { listeners.delete(setDoc); };
  }, []);
  useEscape(() => setDoc(null), doc !== null);
  if (!doc) return null;
  return <LegalScreen doc={doc} onClose={() => setDoc(null)} />;
}

function LegalScreen({ doc, onClose }: { doc: Exclude<LegalDoc, null>; onClose: () => void }) {
  const title = doc === "terminos" ? "Términos y Condiciones" : doc === "privacidad" ? "Política de Privacidad y Datos" : "Permisos del dispositivo";
  return (
    <div className="fixed inset-0 z-[110] bg-[var(--bg)] flex flex-col">
      <div className="glass border-b border-line flex items-center gap-2 px-2 py-3 z-10" style={{ paddingTop: "max(env(safe-area-inset-top), 12px)" }}>
        <button onClick={onClose} className="grid place-items-center rounded-full p-2 text-dim hover:text-ink" aria-label="Cerrar"><Icon name="left" size={20} /></button>
        <h2 className="font-bold text-base truncate">{title}</h2>
        <div className="flex-1" />
        <span className="text-[10px] text-dim pr-2">v1.0 · dic 2025</span>
      </div>
      <div className="flex-1 overflow-y-auto px-5 pb-16 pt-4 max-w-2xl mx-auto w-full">
        {doc === "terminos" && <Terminos />}
        {doc === "privacidad" && <Privacidad />}
        {doc === "permisos" && <PermisosDoc />}
        <p className="text-[11px] text-dim mt-10 text-center">Hey U! · Última actualización: diciembre de 2025 · contacto legal: legal@heyu.app</p>
      </div>
    </div>
  );
}

function H({ n, children }: { n: string; children: React.ReactNode }) {
  return <h3 className="font-bold text-[15px] mt-6 mb-2 flex gap-2"><span style={{ color: "var(--accent)" }}>{n}.</span>{children}</h3>;
}
function P({ children }: { children: React.ReactNode }) {
  return <p className="text-[13.5px] leading-relaxed text-ink/85 mb-2.5">{children}</p>;
}
function LI({ children }: { children: React.ReactNode }) {
  return <li className="text-[13.5px] leading-relaxed text-ink/85 ml-4 list-disc mb-1">{children}</li>;
}

function Terminos() {
  return (
    <div>
      <P>Bienvenido a <b>Hey U!</b>, la red social que reúne chats, estados, llamadas, canales de venta y video, eventos y ubicación en vivo. Al crear una cuenta aceptas estos Términos y Condiciones.</P>
      <H n="1">Cuenta y registro</H>
      <LI>El registro se realiza únicamente con un número de teléfono celular válido, verificado por SMS.</LI>
      <LI>La app solo puede usarse con internet o datos móviles; sin conexión no hay mensajería ni llamadas.</LI>
      <LI>Eres responsable de la seguridad de tu dispositivo y de tus sesiones en dispositivos vinculados.</LI>
      <H n="2">Mayores de 18 años</H>
      <P>Hey U! está dirigida exclusivamente a personas mayores de 18 años. Las cuentas de menores detectadas serán suspendidas. Los padres pueden activar Controles Parentales desde Ajustes para administrar los perfiles de su familia.</P>
      <H n="3">Ubicación</H>
      <P>La ubicación se solicita una sola vez durante el registro para sugerir personas cercanas; después de la primera sesión no es necesaria para usar la app. Puedes desactivarla en cualquier momento en Ajustes &gt; Permisos, y activar el Modo fantasma para no compartir tu posición.</P>
      <H n="4">Uso aceptable</H>
      <LI>No publicar ni enviar contenido ilegal, violento, sexual que involucre menores, hateful o que viole derechos de terceros.</LI>
      <LI>No suplantar identidades, no hacer spam, no usar bots ni automatizaciones no autorizadas.</LI>
      <LI>No intentar extraer datos de otros usuarios ni vulnerar la plataforma.</LI>
      <P>El incumplimiento puede provocar suspensión temporal o definitiva de la cuenta.</P>
      <H n="5">Invitaciones por SMS</H>
      <P>Cuando invitas a un contacto que no tiene Hey U!, enviamos un único SMS con tu nombre y el enlace de descarga. No enviamos SMS repetidos ni publicidad a tu agenda.</P>
      <H n="6">Contenido del usuario</H>
      <P>El contenido que publicas (estados, publicaciones, canales, eventos) es tuyo. Al compartirlo en Hey U! nos das una licencia limitada para mostrarlo a las personas con quienes decides compartirlo. Los mensajes privados y llamadas viajan cifrados de extremo a extremo en la versión productiva.</P>
      <H n="7">Marketplace y apps conectadas</H>
      <P>Puedes conectar Hey U! con marketplaces y apps externas (Mercado Libre, Shopify, TikTok Shop, etc.) desde Ajustes &gt; Hey U! Connect. Cada integración declara qué permisos necesita y puede desactivarse en cualquier momento. Las compras dentro de canales se procesan por proveedores de pago externos; Hey U! no es vendedor de los productos de terceros.</P>
      <H n="8">Compras y pedidos</H>
      <P>Los precios se muestran en pesos mexicanos (MXN). Cada canal vendedor define sus políticas de envío y devolución. Hey U! ofrece mediación básica de disputas.</P>
      <H n="9">Terminación</H>
      <P>Puedes eliminar tu cuenta en Ajustes &gt; Cuenta &gt; Eliminar cuenta. Eliminaremos tu perfil, mensajes del servidor y copias de seguridad en un plazo de 30 días.</P>
      <H n="10">Cambios</H>
      <P>Notificaremos cambios importantes a estos términos con al menos 7 días de anticipación dentro de la app.</P>
      <H n="11">Ley aplicable</H>
      <P>Estos términos se rigen por las leyes de los Estados Unidos Mexicanos, incluida la Ley Federal de Protección de Datos Personales en Posesión de los Particulares (LFPDPPP).</P>
    </div>
  );
}

function Privacidad() {
  return (
    <div>
      <P>Tu privacidad importa. Esta política explica qué datos recoge <b>Hey U!</b>, cómo se usan y cómo los controlas.</P>
      <H n="1">Datos que recopilamos</H>
      <LI><b>Cuenta:</b> número de teléfono, nombre, foto de perfil y estado.</LI>
      <LI><b>Contactos:</b> solo si otorgas el permiso, para mostrarte quién ya usa Hey U! y permitir invitar a los que no. Los números se procesan de forma cifrada y no se publican.</LI>
      <LI><b>Ubicación:</b> opcional y temporal. Se usa para gente cerca y ubicación en vivo. El Modo fantasma la desactiva por completo.</LI>
      <LI><b>Mensajes y llamadas:</b> viajan cifrados; en la versión productiva no se almacenan en texto legible en servidores.</LI>
      <LI><b>Uso técnico:</b> datos de red, diagnóstico de errores y configuración de la app (tema, tonos, etc.).</LI>
      <H n="2">Cómo usamos tus datos</H>
      <LI>Funcionar: entregar mensajes, llamadas, estados, eventos y canales.</LI>
      <LI>Seguridad: detectar spam, fraude y cuentas de menores.</LI>
      <LI>Mejorar: estadísticas agregadas y anónimas de uso.</LI>
      <H n="3">Qué NO hacemos</H>
      <LI>No vendemos tus datos personales a terceros.</LI>
      <LI>No leemos tus chats privados para publicidad.</LI>
      <LI>No publicamos tu número de teléfono en tu perfil.</LI>
      <H n="4">Quién puede ver tu información</H>
      <LI>Tus contactos ven nombre, foto, estado y hora de última conexión (puedes ocultarla en Privacidad).</LI>
      <LI>Las apps conectadas solo reciben los datos mínimos que autorices por integración.</LI>
      <H n="5">Mensajes temporales</H>
      <P>Puedes activar mensajes temporales (24 horas, 7 días o 90 días) por chat o por defecto en Privacidad. Tras ser leídos, se eliminan del dispositivo y del servidor.</P>
      <H n="6">Bloqueos y restricciones</H>
      <P>Puedes bloquear contactos, grupos y llamadas de desconocidos desde Privacidad. Las personas bloqueadas no pueden verte ni escribirte.</P>
      <H n="7">Tus derechos (ARCO)</H>
      <P>Puedes acceder, rectificar, cancelar y oponerte al tratamiento de tus datos desde Ajustes &gt; Cuenta &gt; Solicitar información de la cuenta, o escribiendo a privacidad@heyu.app. Respondemos en un máximo de 20 días hábiles.</P>
      <H n="8">Controles parentales</H>
      <P>Con PIN parental puedes activar filtro de contenido, modo restringido, límites de tiempo de pantalla y bloquear llamadas de números desconocidos para los perfiles de tu familia.</P>
      <H n="9">Conservación</H>
      <P>Conservamos tus datos mientras tu cuenta esté activa. Al eliminar la cuenta, borramos todo en un plazo de 30 días, salvo datos que la ley obligue a conservar.</P>
      <H n="10">Contacto</H>
      <P>Oficial de privacidad: privacidad@heyu.app · Hey U! S.A.P.I. de C.V., Ciudad de México, México.</P>
    </div>
  );
}

function PermisosDoc() {
  const rows: { icon: string; name: string; what: string; req: string }[] = [
    { icon: "bell", name: "Notificaciones", what: "Alertas de mensajes nuevos, grupos, llamadas y eventos.", req: "Opcional, pero recomendada para no perderte nada." },
    { icon: "users", name: "Contactos", what: "Encuentra a tus amigos que ya usan Hey U! y envía invitaciones por SMS a los que no.", req: "Opcional. Sin este permiso puedes agregar contactos manualmente." },
    { icon: "camera", name: "Cámara", what: "Tomar fotos y videos para estados, publicaciones, videollamadas y fotos de perfil. Incluye efectos de cámara si los activas.", req: "Se pide al usar la cámara por primera vez." },
    { icon: "mic", name: "Micrófono", what: "Notas de voz y llamadas de voz o video.", req: "Se pide al grabar o llamar por primera vez." },
    { icon: "image", name: "Fotos / Galería", what: "Enviar fotos y videos de tu galería y guardar en tu móvil los archivos que descargues.", req: "Opcional. Puedes desactivar el guardado automático en Almacenamiento y datos." },
    { icon: "pin", name: "Ubicación", what: "Gente cerca, ubicación en vivo en chats y eventos.", req: "Opcional y temporal. Puedes desactivarla después del registro; no es necesaria para chatear." },
    { icon: "database", name: "Almacenamiento", what: "Guardar la app, sus datos y tus descargas automáticas en el teléfono.", req: "Necesario para el funcionamiento de la app." },
  ];
  return (
    <div>
      <P>Hey U! solicita estos permisos del sistema. Todos son administrables desde Ajustes &gt; Permisos y desde la configuración de tu teléfono.</P>
      {rows.map((r) => (
        <div key={r.name} className="bg-surface2 border border-line rounded-2xl p-4 mt-3">
          <div className="flex items-center gap-2.5 mb-1.5">
            <span className="w-9 h-9 rounded-xl grad grid place-items-center text-white shrink-0"><Icon name={r.icon} size={17} /></span>
            <p className="font-bold text-sm">{r.name}</p>
          </div>
          <p className="text-[13px] text-ink/85 leading-relaxed">{r.what}</p>
          <p className="text-[12px] text-dim mt-1.5"><b>¿Cuándo se pide?</b> {r.req}</p>
        </div>
      ))}
      <p className="text-[12px] text-dim mt-5">En esta demo los permisos de contactos y galería se simulan; en la app de tienda se usan las APIs reales del sistema operativo.</p>
    </div>
  );
}
