// Documentos legales de Hey U! (producción):
// 1. Términos y Condiciones (v2.0, incluye Hey U! Shop y directos)
// 2. Política de Privacidad y Protección de Datos (v2.0)
// 3. Política de Ventas, Pagos y Comisiones (v1.0)
// 4. Política de Cookies y Almacenamiento Local (v1.0)
// 5. Permisos del Dispositivo y Consentimientos (v1.0)
// 6. Reglas de la Comunidad y Contenido Prohibido (v1.0)
// Se abren desde el registro, los ajustes o el pie de cualquier pantalla.
"use client";
import React, { useEffect, useState } from "react";
import { Icon } from "./icons";
import { useEscape } from "./ui";
import { SELLER_LEVELS } from "./commerce";
import { money } from "./data";

export type LegalDoc = "terminos" | "privacidad" | "ventas" | "cookies" | "permisos" | "comunidad" | null;

export const LEGAL_VERSIONS: Record<Exclude<LegalDoc, null>, string> = {
  terminos: "v2.0",
  privacidad: "v2.0",
  ventas: "v1.0",
  cookies: "v1.0",
  permisos: "v1.0",
  comunidad: "v1.0",
};

const TITLES: Record<Exclude<LegalDoc, null>, string> = {
  terminos: "Términos y Condiciones",
  privacidad: "Política de Privacidad y Datos",
  ventas: "Ventas, Pagos y Comisiones",
  cookies: "Política de Cookies",
  permisos: "Permisos del dispositivo",
  comunidad: "Reglas de la Comunidad",
};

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
  return (
    <div className="fixed inset-0 z-[110] bg-[var(--bg)] flex flex-col">
      <div className="glass border-b border-line flex items-center gap-2 px-2 py-3 z-10" style={{ paddingTop: "max(env(safe-area-inset-top), 12px)" }}>
        <button onClick={onClose} className="grid place-items-center rounded-full p-2 text-dim hover:text-ink" aria-label="Cerrar"><Icon name="left" size={20} /></button>
        <h2 className="font-bold text-base truncate">{TITLES[doc]}</h2>
        <div className="flex-1" />
        <span className="text-[10px] text-dim pr-2">{LEGAL_VERSIONS[doc]} · dic 2025</span>
      </div>
      <div className="flex-1 overflow-y-auto px-5 pb-16 pt-4 max-w-2xl mx-auto w-full">
        {doc === "terminos" && <Terminos />}
        {doc === "privacidad" && <Privacidad />}
        {doc === "ventas" && <Ventas />}
        {doc === "cookies" && <Cookies />}
        {doc === "permisos" && <PermisosDoc />}
        {doc === "comunidad" && <Comunidad />}
        <p className="text-[11px] text-dim mt-10 text-center">Hey U! · Última actualización: diciembre de 2025 · contacto legal: legal@heyu.app</p>
        <p className="text-[10px] text-dim mt-1 text-center pb-2">© 2026 Grupo Gold Life Int. by J. Alberto Campos G. · Todos los derechos reservados</p>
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

// ============ 1. TÉRMINOS Y CONDICIONES ============
function Terminos() {
  return (
    <div>
      <P>Bienvenido a <b>Hey U!</b>, la red social que lo tiene todo: mensajería Wyless, estados, Blynk, canales Zyless, directos con venta de productos (Hey U! Shop), llamadas y eventos. Al crear una cuenta aceptas estos Términos y Condiciones (v2.0). Si no estás de acuerdo, no uses la app.</P>
      <P><b>Titularidad.</b> Hey U! es un producto y marca propiedad exclusiva de <b>Grupo Gold Life Int. by J. Alberto Campos G.</b> Todos los derechos reservados. Queda prohibida la reproducción total o parcial de la aplicación, su nombre comercial, su diseño, su código fuente y sus funciones —incluidas las secciones Wyless, Blynk, Zyless, Flux Studio, Zwish, Orex, Job y Flint— sin autorización previa y por escrito del titular.</P>
      <H n="1">Cuenta y registro</H>
      <LI>La cuenta se crea con un <b>correo electrónico válido y una contraseña</b> (o teléfono con SMS si el administrador activa ese método).</LI>
      <LI>Eres responsable de la seguridad de tu contraseña y de tus sesiones. No compartas tu cuenta con otras personas.</LI>
      <LI>La app requiere internet o datos móviles; sin conexión no hay mensajería, llamadas ni directos.</LI>
      <LI>Una sola persona por cuenta. Está prohibido crear cuentas para suplantar a terceros.</LI>
      <H n="2">Mayores de 18 años</H>
      <P>Hey U! está dirigida exclusivamente a personas mayores de 18 años. Las cuentas de menores detectadas serán suspendidas y sus datos eliminados según la Política de Privacidad. Los padres pueden activar Controles Parentales desde Ajustes.</P>
      <H n="3">Consentimientos y permisos</H>
      <P>Durante el registro aceptas (obligatorio): estos Términos, la Política de Privacidad y la confirmación de mayoría de edad; y de forma opcional: recibir ofertas y promociones, y conceder permisos del dispositivo (notificaciones, contactos, cámara, micrófono, galería y ubicación). Cada aceptación queda registrada con fecha y versión del documento. Puedes revocar los consentimientos opcionales en Ajustes en cualquier momento.</P>
      <H n="4">Uso aceptable</H>
      <LI>No publicar ni enviar contenido ilegal, violento, sexual que involucre menores, de odio o que viole derechos de terceros.</LI>
      <LI>No suplantar identidades, no hacer spam, no usar bots ni automatizaciones no autorizadas.</LI>
      <LI>No intentar extraer datos de otros usuarios ni vulnerar la plataforma.</LI>
      <LI>No vender productos prohibidos por la ley (ver Reglas de la Comunidad y Política de Ventas).</LI>
      <P>El incumplimiento puede provocar suspensión temporal o definitiva de la cuenta, y la retención de pagos pendientes hasta resolver una reclamación.</P>
      <H n="5">Contenido del usuario</H>
      <P>El contenido que publicas (estados, publicaciones, canales, productos y directos) es tuyo. Al compartirlo en Hey U! nos das una licencia limitada y mundial para alojarlo, mostrarlo y distribuirlo dentro de la app mientras tu cuenta esté activa. Nos declaras que tienes los derechos sobre lo que publicas y que tus productos son legales, existentes y tal como los describes.</P>
      <H n="6">Zyless: canales y directos</H>
      <P>Puedes crear canales, transmitir en vivo con cámara y micrófono, y vender con tu catálogo durante los directos. El contenido de un directo es público para los miembros del canal. Está prohibido transmitir contenido prohibido por las Reglas de la Comunidad; los directos que incumplan pueden detenerse y la cuenta suspenderse.</P>
      <H n="7">Hey U! Shop (ventas por la plataforma)</H>
      <P>Los compradores pagan a la cuenta oficial de la plataforma (no al vendedor directamente). Hey U! retiene el dinero hasta confirmar la entrega y luego liquida al vendedor aplicando su <b>comisión del 5% al 40% según su nivel</b>. Las reglas completas están en la Política de Ventas, Pagos y Comisiones, que forma parte de estos términos.</P>
      <H n="8">Compras y pedidos</H>
      <P>Los precios se muestran en pesos mexicanos (MXN). Cada vendedor define su política de envío dentro de la app; Hey U! exige entrega confirmada antes de liquidar. Hay mediación de disputas: si un pedido no llega o no es como se describió, escribe a soporte@heyu.app dentro de 7 días y la plataforma puede reembolsar al comprador desde el dinero retenido.</P>
      <H n="9">Invitaciones por SMS</H>
      <P>Cuando invitas a un contacto que no tiene Hey U!, enviamos un único SMS con tu nombre y el enlace de descarga. No enviamos SMS repetidos ni publicidad a tu agenda.</P>
      <H n="10">Terminación</H>
      <P>Puedes eliminar tu cuenta en Ajustes &gt; Cuenta &gt; Eliminar cuenta. Eliminaremos tu perfil, mensajes del servidor y copias en un plazo de 30 días, salvo datos que la ley obligue a conservar o pedidos en curso, que se liquidan antes de borrar.</P>
      <H n="11">Limitación de responsabilidad</H>
      <P>Hey U! se ofrece "tal cual" y trabajamos para mantenerla disponible, pero no garantizamos operación sin interrupciones. Hey U! actúa como intermediario tecnológico y de cobro entre compradores y vendedores: no es fabricante ni distribuidor de los productos vendidos en los canales.</P>
      <H n="12">Cambios</H>
      <P>Notificaremos cambios importantes a estos términos con al menos 7 días de anticipación dentro de la app. Seguir usando la app después del aviso implica aceptar la nueva versión.</P>
      <H n="13">Ley aplicable</H>
      <P>Estos términos se rigen por las leyes de los Estados Unidos Mexicanos, incluida la Ley Federal de Protección de Datos Personales en Posesión de los Particulares (LFPDPPP) y la Ley de Protección al Consumidor para operaciones de Hey U! Shop. Jurisdicción: Ciudad de México, México.</P>
    </div>
  );
}

// ============ 2. PRIVACIDAD ============
function Privacidad() {
  return (
    <div>
      <P>Tu privacidad importa. Esta política explica qué datos recoge <b>Hey U!</b>, cómo se usan, con quién se comparten y cómo los controlas (v2.0).</P>
      <H n="1">Datos que recopilamos</H>
      <LI><b>Cuenta:</b> correo electrónico (o teléfono si activa SMS), nombre, foto de perfil y estado.</LI>
      <LI><b>Contactos:</b> solo si otorgas el permiso, para mostrarte quién ya usa Hey U! y permitir invitar a los que no. Los números se procesan en tu dispositivo y en la nube solo como <b>hash SHA-256</b>; nunca almacenamos ni publicamos tu agenda en claro.</LI>
      <LI><b>Contenido:</b> mensajes, fotos, videos, archivos, estados, publicaciones, productos de catálogo y transmisiones en directo que tú creas. Los archivos grandes se guardan en Firebase Storage del proyecto.</LI>
      <LI><b>Ubicación:</b> opcional y temporal. Se usa para Flint y ubicación en vivo. El Modo fantasma la desactiva por completo.</LI>
      <LI><b>Datos de compra:</b> pedidos (producto, precio, comisión, estado), referencias de pago y datos que escribas al pagar.</LI>
      <LI><b>Técnicos:</b> identifier de dispositivo, datos de red, diagnósticos de errores, configuración de la app (tema, tonos) y registro de consentimientos (qué aceptaste, cuándo y en qué versión).</LI>
      <H n="2">Cómo usamos tus datos</H>
      <LI>Funcionar: entregar mensajes, llamadas, estados, eventos, canales y directos.</LI>
      <LI>Vender: procesar pedidos de Hey U! Shop, calcular comisiones y liquidar a vendedores.</LI>
      <LI>Seguridad: detectar spam, fraude, cuentas duplicadas y cuentas de menores.</LI>
      <LI>Mejorar: estadísticas agregadas y anónimas de uso.</LI>
      <LI>Marketing: solo si aceptaste recibir ofertas y promociones; puedes revocarlo en Ajustes.</LI>
      <H n="3">Qué NO hacemos</H>
      <LI>No vendemos tus datos personales a terceros.</LI>
      <LI>No leemos tus chats privados para publicidad.</LI>
      <LI>No publicamos tu número de teléfono ni tu correo en tu perfil.</LI>
      <LI>No compartimos tu agenda con nadie: solo hashes para el emparejamiento.</LI>
      <H n="4">Quién puede ver tu información</H>
      <LI>Tus contactos ven nombre, foto, estado y hora de última conexión (puedes ocultarla en Privacidad).</LI>
      <LI>Los miembros de un canal ven tus publicaciones y, durante un directo, tu video y audio en vivo.</LI>
      <LI>En un pedido, el vendedor ve tu nombre de usuario y lo necesario para enviar el producto; nunca tu datos de pago.</LI>
      <LI>Proveedores de infraestructura: Google (Firebase Auth, Firestore, Storage) procesa datos por encargo de Hey U!.</LI>
      <H n="5">Mensajes temporales</H>
      <P>Puedes activar mensajes temporales (24 horas, 7 días o 90 días) por chat o por defecto en Privacidad. Tras vencer, se eliminan del dispositivo y del servidor.</P>
      <H n="6">Bloqueos y restricciones</H>
      <P>Puedes bloquear contactos, grupos y llamadas de desconocidos desde Privacidad. Las personas bloqueadas no pueden verte ni escribirte.</P>
      <H n="7">Tus derechos (ARCO)</H>
      <P>Puedes acceder, rectificar, cancelar y oponerte al tratamiento de tus datos desde Ajustes &gt; Cuenta, o escribiendo a privacidad@heyu.app. Respondemos en un máximo de 20 días hábiles. También puedes descargar la información de tu cuenta y eliminarla por completo.</P>
      <H n="8">Consentimientos registrados</H>
      <P>Por ley y por transparencia guardamos un registro de tus consentimientos (términos, privacidad, edad, marketing y permisos) con fecha, versión del documento y dispositivo. Puedes solicitar una copia escribiendo a privacidad@heyu.app.</P>
      <H n="9">Conservación</H>
      <P>Conservamos tus datos mientras tu cuenta esté activa. Al eliminar la cuenta, borramos todo en un plazo de 30 días, salvo datos que la ley obligue a conservar (por ejemplo, comprobantes fiscales de transacciones).</P>
      <H n="10">Contacto</H>
      <P>Oficial de privacidad: privacidad@heyu.app · Hey U! S.A.P.I. de C.V., Ciudad de México, México.</P>
    </div>
  );
}

// ============ 3. VENTAS, PAGOS Y COMISIONES ============
function Ventas() {
  return (
    <div>
      <P>Esta política regula <b>Hey U! Shop</b>: la venta de productos en canales y directos, los cobros de la plataforma y las comisiones del 5% al 40% según el nivel del vendedor (v1.0). Es parte de los Términos y Condiciones.</P>
      <H n="1">Cómo funciona una venta</H>
      <LI>El vendedor crea su catálogo en su canal (productos con foto, precio y descripción).</LI>
      <LI>En un directo, los productos marcados con «Promocionar en directo» aparecen como un banner pequeño con carrito azul, imagen, precio y botón de compra.</LI>
      <LI>Al comprar, la plataforma crea el pedido y <b>envía por mensaje al comprador los detalles de pago de la cuenta oficial de Hey U!</b> (transferencia, tienda de conveniencia o enlace de pago si hay pasarela).</LI>
      <LI>El comprador paga a Hey U! — nunca al vendedor directamente — y la plataforma retiene el dinero hasta confirmar la entrega.</LI>
      <LI>Tras la entrega, Hey U! liquida al vendedor el total menos su comisión.</LI>
      <H n="2">Niveles de vendedor y comisión</H>
      <P>La comisión se aplica sobre el total de cada pedido. Sube de nivel con tus <b>ventas liquidadas</b> (entregadas y pagadas al vendedor):</P>
      <div className="bg-surface2 border border-line rounded-2xl overflow-hidden mt-2 mb-2">
        <table className="w-full text-[12.5px]">
          <thead>
            <tr className="text-left text-dim">
              <th className="px-3 py-2 font-bold">Nivel</th>
              <th className="px-3 py-2 font-bold">Nombre</th>
              <th className="px-3 py-2 font-bold">Ventas requeridas</th>
              <th className="px-3 py-2 font-bold">Comisión</th>
            </tr>
          </thead>
          <tbody>
            {SELLER_LEVELS.map((l) => (
              <tr key={l.level} className="border-t border-line">
                <td className="px-3 py-2 font-bold">{l.level}</td>
                <td className="px-3 py-2">{l.name}</td>
                <td className="px-3 py-2 text-dim">{l.minSales === 0 ? "Desde el registro" : `${l.minSales}+ ventas`}</td>
                <td className="px-3 py-2 font-bold" style={{ color: "#60a5fa" }}>{l.commissionPct}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <P><b>Ejemplo:</b> venta de {money(500)} MXN. Nivel 1 (Nuevo, 40%): comisión {money(200)}, el vendedor recibe {money(300)}. Nivel 5 (Diamante, 5%): comisión {money(25)}, el vendedor recibe {money(475)}.</P>
      <H n="3">Estados de un pedido</H>
      <LI><b>Pendiente de pago:</b> el pedido quedó registrado; espera tu transferencia o pago.</LI>
      <LI><b>Pagado:</b> Hey U! confirmó el cobro; el vendedor prepara el envío.</LI>
      <LI><b>Enviado:</b> el vendedor marcó el envío.</LI>
      <LI><b>Entregado:</b> el comprador confirmó la recepción.</LI>
      <LI><b>Liquidado:</b> la plataforma pagó al vendedor (total menos comisión). Cada venta liquidada suma para subir de nivel.</LI>
      <LI><b>Cancelado:</b> se canceló antes del pago; no genera comisión.</LI>
      <H n="4">Liquidaciones al vendedor</H>
      <P>Los saldos disponibles se liquidan por transferencia bancaria en un plazo máximo de 7 días hábiles tras confirmar la entrega, con un mínimo de {money(100)} MXN acumulados. El vendedor debe registrar sus datos de cobro con Hey U!. Ventas menores al mínimo se acumulan para la siguiente liquidación.</P>
      <H n="5">Prohibiciones del catálogo</H>
      <LI>Productos ilegales o regulados sin permiso: armas, drogas, medicamentos, animales, cuentas hackeadas, contenido sexual, piratería, pirámides o esquemas fraudulentos.</LI>
      <LI>Productos que no existan o descritos con engaño.</LI>
      <LI>Precios que no coincidan con lo cobrado al comprador.</LI>
      <P>Hey U! puede retirar productos, cancelar pedidos, retener liquidaciones y suspender cuentas que incumplan.</P>
      <H n="6">Reembolsos y disputas</H>
      <LI>Si tu pedido no llega o es distinto a lo descrito, escribe a soporte@heyu.app dentro de 7 días después de la fecha estimada de entrega.</LI>
      <LI>Si la reclamación procede, Hey U! reembolsa al comprador desde el dinero retenido; el vendedor no recibe la liquidación de ese pedido.</LI>
      <LI>Las disputas se resuelven primero por mediación de la plataforma con evidencias (fotos, guía de envío, comprobantes).</LI>
      <H n="7">Impuestos</H>
      <P>Cada vendedor es responsable de sus obligaciones fiscales por sus ventas. Hey U! entrega comprobantes de sus comisiones cuando se soliciten.</P>
      <H n="8">Cambios en comisiones</H>
      <P>Los porcentajes por nivel pueden ajustarse avisando con 30 días de anticipación dentro de la app. Los pedidos ya pagados se liquidan con la comisión vigente al momento de su creación.</P>
    </div>
  );
}

// ============ 4. COOKIES ============
function Cookies() {
  return (
    <div>
      <P>Hey U! es una aplicación (PWA) y usa <b>almacenamiento local del navegador</b> y tecnologías equivalentes para funcionar. Esta política explica qué usamos y para qué (v1.0).</P>
      <H n="1">Qué usamos</H>
      <LI><b>localStorage (esencial):</b> guarda tus preferencias (tema, tonos, privacidad) y el caché de tu perfil para que la app abra rápido. Sin esto la app no recuerda tus ajustes.</LI>
      <LI><b>Service Worker + caché (esencial):</b> permite instalar Hey U! como app y que abra sin recargar todo de internet.</LI>
      <LI><b>Autenticación de Firebase (esencial):</b> mantiene tu sesión iniciada de forma segura (tokens del proveedor Google).</LI>
      <H n="2">Qué NO usamos</H>
      <LI>No usamos cookies de publicidad ni rastreadores de terceros para anuncios personalizados.</LI>
      <LI>No vendemos datos de navegación.</LI>
      <H n="3">Cómo controlarlos</H>
      <P>Puedes borrar el almacenamiento local desde tu navegador o desde Ajustes &gt; Almacenamiento &gt; Restablecer la app. Al borrarlo se eliminan preferencias guardadas; tus mensajes y contenido siguen en la nube de tu cuenta.</P>
    </div>
  );
}

// ============ 5. PERMISOS ============
function PermisosDoc() {
  const rows: { icon: string; name: string; what: string; req: string }[] = [
    { icon: "bell", name: "Notificaciones", what: "Alertas de mensajes nuevos, grupos, llamadas, pedidos y eventos.", req: "Opcional, pero recomendada para no perderte nada. Se pide al registrarte y puedes activarla después." },
    { icon: "users", name: "Contactos", what: "Encuentra a tus amigos que ya usan Hey U! (comparando números como hash) y envía invitaciones por SMS a los que no. Hey U! nunca publica tu agenda.", req: "Opcional. Se pide al registrarte con el selector de contactos del sistema; sin este permiso puedes agregar contactos manualmente." },
    { icon: "camera", name: "Cámara", what: "Tomar fotos y videos para estados, publicaciones, canales, directos y videollamadas.", req: "Se pide al usar la cámara por primera vez. Sin ella no puedes transmitir en vivo." },
    { icon: "mic", name: "Micrófono", what: "Notas de voz, llamadas de voz o video y transmitir en directo con audio.", req: "Se pide al grabar, llamar o transmitir por primera vez." },
    { icon: "image", name: "Fotos / Galería", what: "Enviar fotos y videos de tu galería y guardar en tu móvil los archivos que descargues.", req: "Opcional. Se pide al elegir un archivo por primera vez; puedes desactivar el guardado automático en Almacenamiento y datos." },
    { icon: "pin", name: "Ubicación", what: "Flint, ubicación en vivo en chats y eventos.", req: "Opcional y temporal. Puedes desactivarla después del registro; no es necesaria para chatear ni comprar." },
    { icon: "database", name: "Almacenamiento", what: "Guardar la app, su caché y tus descargas automáticas en el teléfono.", req: "Necesario para el funcionamiento de la app." },
  ];
  return (
    <div>
      <P>Hey U! solicita estos permisos del sistema. Todos son administrables desde Ajustes &gt; Permisos y desde la configuración de tu teléfono. Cada permiso concedido queda registrado en tu historial de consentimientos (fecha y dispositivo).</P>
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
      <H n="Consentimientos opcionales">Ofertas y promociones</H>
      <P>Además de los permisos, durante el registro puedes aceptar (opcionalmente) recibir <b>ofertas y promociones</b> de Hey U!: novedades de la app, campañas y anuncios de la plataforma. Si no aceptas, solo recibirás mensajes operativos de tu cuenta (pedidos, seguridad). Puedes activarlo o desactivarlo en Ajustes &gt; Cuenta en cualquier momento.</P>
    </div>
  );
}

// ============ 6. COMUNIDAD ============
function Comunidad() {
  return (
    <div>
      <P>Estas reglas mantienen Hey U! segura para todos. Se aplican a Wyless, estados, Blynk, Zyless, directos, catálogos y eventos (v1.0).</P>
      <H n="1">Contenido prohibido</H>
      <LI>Contenido sexual que involucre menores (reportamos a las autoridades; cero tolerancia).</LI>
      <LI>Discursos de odio, acoso, amenazas o violencia gráfica.</LI>
      <LI>Desinformación que ponga en riesgo la salud o la seguridad.</LI>
      <LI>Nudismo o contenido sexual explícito en perfiles, Blynk, Zyless o directos.</LI>
      <LI>Suplantación de identidad o cuentas falsas.</LI>
      <H n="2">Ventas prohibidas (resumen)</H>
      <LI>Armas, explosivos, drogas, tabaco, alcohol a menores, medicamentos sin recerto legal.</LI>
      <LI>Animales vivos en riesgo, partes de animales protegidos.</LI>
      <LI>Datos personales, cuentas hackeadas, documentos falsos, servicios fraudulentos.</LI>
      <LI>Esquemas piramidales, "inversiones" falsas o cripto sin registro cuando la ley lo exija.</LI>
      <P>Lista completa en la Política de Ventas, Pagos y Comisiones.</P>
      <H n="3">Directos</H>
      <LI>No transmitas lo prohibido arriba; los directos tienen audiencia en vivo y pueden detenerse al instante.</LI>
      <LI>No uses el directo para acosar, revelar datos de terceros ni transmitir desde eventos privados sin permiso.</LI>
      <H n="4">Reportes y sanciones</H>
      <LI>Reporta contenido o usuarios desde el menú de cada publicación o perfil, o escribe a soporte@heyu.app.</LI>
      <LI>Sanciones progresivas: advertencia, suspensión temporal, suspensión definitiva. Las ventas en curso pueden retenerse hasta resolver.</LI>
      <LI>Los casos de explotación de menores se reportan de inmediato a las autoridades.</LI>
      <H n="5">Apelaciones</H>
      <P>Si crees que una sanción fue un error, escribe a apelaciones@heyu.app con tu usuario y los detalles. Respondemos en un máximo de 10 días hábiles.</P>
    </div>
  );
}
