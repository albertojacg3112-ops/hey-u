// ============================================================
// CONFIGURACIÓN DE FIREBASE — HEY U!
// Este es el ÚNICO archivo que tocas para conectar la app real.
// Pega aquí los valores que te da Firebase Console
// (Configuración del proyecto > Tus apps > Configuración SDK).
// Todos son públicos (la seguridad la dan las reglas de Firestore).
// ============================================================

export const FIREBASE_CONFIG = {
  apiKey: "AIzaSyBXrYtp-9wIyXe5oJ9dJmCBffEvEznLdf8",
  authDomain: "hey-u-91cf3.firebaseapp.com",
  projectId: "hey-u-91cf3",
  storageBucket: "hey-u-91cf3.firebasestorage.app",
  messagingSenderId: "81984992272",
  appId: "1:81984992272:web:8ef23ff939f548e2e1c695",
};

// ¿Activar registro por teléfono con SMS real?
// Requiere plan Blaze (pagas centavos por SMS; los primeros 10 al día son gratis).
// Mientras esté en false, la gente entra con correo y contraseña (gratis).
export const PHONE_ENABLED = false;

// Sal para proteger los números de teléfono en la nube (no la cambies después).
export const PHONE_HASH_SALT = "heyu-mx-2026-v1";

// ¿Todo listo? (apiKey y projectId llenos)
export const fbConfigured = Boolean(FIREBASE_CONFIG.apiKey && FIREBASE_CONFIG.projectId);

// MODO LABORATORIO: déjalo SIEMPRE en false.
// Solo se usa para probar con los emuladores locales de Firebase.
export const USE_EMULATOR = false;

// ============================================================
// DIRECTOS (WebRTC)
// Servidores ICE. Google STUN viene incluido y funciona en la
// mayoría de redes. Si tus usuarios están detrás de redes
// corporativas/simétricas, agrega un TURN de pago (Twilio,
// Cloudflare Calls, metered.ca) así:
// { urls: "turn:turn.ejemplo.com:3478", username: "...", credential: "..." }
// ============================================================
export const RTC_ICE_SERVERS: RTCIceServer[] = [
  { urls: ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302"] },
];

// Límite de espectadores simultáneos por directo (P2P estrella).
// Cada espectador consume ~1.5 Mbps de subida del anfitrión.
export const MAX_LIVE_VIEWERS = 30;

// ============================================================
// COBROS DE HEY U! SHOP (cuenta oficial donde el comprador paga)
// La plataforma recibe el pago, protege el dinero y liquida al
// vendedor menos su comisión (5%–40% según nivel).
// Completa los datos de la cuenta de Hey U! (tu empresa):
// ============================================================
export const PLATFORM_PAYMENT = {
  // Enlace de checkout si ya integras pasarela (Mercado Pago, Stripe, etc.)
  url: "",                       // ej. "https://mpago.la/heyu-checkout"
  bank: "Transferencia SPEI — Hey U! S.A.P.I. de C.V.",   // banco y titular
  account: "0000 0000 0000",     // número de cuenta
  clabe: "000000000000000000",   // CLABE interbancaria (18 dígitos)
  oxxoRef: "HEYU-SHOP",          // referencia para pagos en tienda
};

// Umbral mínimo para liquidar al vendedor (MXN)
export const PAYOUT_MIN = 100;

// ============================================================
// ADMINISTRADOR DE LA RED
// Esta cuenta entra como dueño de toda Hey U!: ve el panel de
// administración (usuarios, stickers, música, publicidad, retiros).
// IMPORTANTE: registra este correo en la app y VERIFÍCALO
// (te llegará un correo de Firebase a tu Gmail) para que solo tú
// tengas acceso al panel. La verificación se pide desde Perfil.
// ============================================================
export const ADMIN_EMAILS = ["heyu.redsocial@gmail.com"];

