// ============================================================
// CONFIGURACIÓN DE FIREBASE — HEY U!
// Este es el ÚNICO archivo que tocas para conectar la app real.
// Pega aquí los valores que te da Firebase Console
// (Configuración del proyecto > Tus apps > Configuración SDK).
// Todos son públicos (la seguridad la dan las reglas de Firestore).
// ============================================================

export const FIREBASE_CONFIG = {
  apiKey: "",            // ej. "AIzaSyBXrYtp-9wIyXe5oJ9dJmCBffEvEznLdf8"
  authDomain: "",        // ej. "hey-u-91cf3.firebaseapp.com"
  projectId: "",         // ej. "hey-u-91cf3"
  storageBucket: "",     // ej. "hey-u-91cf3.firebasestorage.app"
  messagingSenderId: "", // ej. "81984992272"
  appId: "",             // ej. "1:81984992272:web:8ef23ff939f548e2e1c695"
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
