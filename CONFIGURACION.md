# CONFIGURACIÓN DE PRODUCCIÓN — Hey U!

Guía completa para dejar la app **100 % en producción** con todas las funciones
de la versión 2.0: catálogo y ventas en directos (Hey U! Shop), comisiones por
nivel, subida real de fotos/videos/archivos, previsualización de enlaces con
imagen, directos WebRTC y marco legal con consentimientos.

---

## 1. Firebase (consola: console.firebase.google.com)

### 1.1 Authentication
1. Crea el proyecto (o usa el existente) → **Authentication → Sign-in method**.
2. Activa **Correo/contraseña** (Email/Password). Así se registran todos los usuarios.
3. *(Opcional, requiere plan Blaze)* Activa **Teléfono** para SMS y pon
   `PHONE_ENABLED = true` en `components/firebase-config.ts`.

### 1.2 Firestore Database
1. Crea la base en **modo producción**.
2. Pega el contenido de `firestore.rules` (este repositorio) en **Firestore → Reglas** y publica.
   Incluye las reglas de la colección `media` (multimedia dentro de Firestore).
3. **Índices necesarios** (Firestore te los pedirá al abrir la app; crea también estos):
   - `orders`: campo `sellerUid` ASC + `createdAt` DESC (colección)
   - `orders`: campo `buyerUid` ASC + `createdAt` DESC (colección)
   - `chats`: campo `members` ARRAYS + `lastAt` DESC
   - `channels/{id}/viewers` y `audience`: sin índice especial.
   Consejo: entra a cada sección de la app; si Firestore lanza un error de índice,
   el enlace de la consola aparece en el mensaje del navegador. Ábrelo y dale *Crear índice*.

### 1.3 Multimedia SIN Storage (plan gratuito)
No actives ni necesitas Firebase Storage. Las fotos, videos, notas de voz,
archivos y fotos de productos se guardan **dentro de Firestore**:
- Pequeños (≤ 550 KB, la mayoría de fotos comprimidas): documento único `media/{id}` con la imagen en base64.
- Grandes (videos hasta 50 MB, archivos hasta 25 MB): documento padre `media/{id}` + subcolección `chunks` con partes de ~700 KB.
- El navegador los vuelve a unir automáticamente (componentes `MImg`/`MVideo`/`MAudio`/`MFileLink`).
- Cuotas del plan Spark gratis: 1 GiB almacenado, 50 000 lecturas/día, 20 000 escrituras/día. Un video de 30 MB usa ~44 escrituras al subirse y ~44 lecturas por quien lo ve. Si tu comunidad crece mucho, migra a Storage (plan Blaze) más adelante.

### 1.4 Usuario operador (marca pagos y liquidaciones)
1. Regístrate en la app con tu correo oficial.
2. En **Firestore → users → TU_UID**, agrega el campo `role` = `"admin"` (string).
3. Con ese rol puedes confirmar pagos (`pagado`) y liquidar (`liquidado`) los
   pedidos desde la colección `orders` (o más adelante desde un panel interno).

### 1.5 Claves de la app
En **Configuración del proyecto → Tus apps → Configuración SDK**, copia los valores
a `components/firebase-config.ts` (apiKey, authDomain, projectId, storageBucket,
messagingSenderId, appId). Son públicos; la seguridad la dan las reglas.

---

## 2. Datos de cobro de Hey U! Shop

En `components/firebase-config.ts`, completa `PLATFORM_PAYMENT` con la cuenta
oficial de tu empresa:

```ts
export const PLATFORM_PAYMENT = {
  url: "",                     // checkout de pasarela (Mercado Pago, Stripe…) si lo tienes
  bank: "Transferencia SPEI — TU EMPRESA",
  account: "0000 0000 0000",
  clabe: "000000000000000000",
  oxxoRef: "HEYU-SHOP",
};
```

Flujo de dinero: el comprador paga a **Hey U!** → la plataforma confirma el pago
(marca `pagado`) → el vendedor envía (`enviado`) → el comprador confirma
(`entregado`) → la plataforma liquida al vendedor menos su comisión (`liquidado`)
y el contador `salesCount` del vendedor sube un punto (sube de nivel y paga menos
comisión en la siguiente venta).

Niveles y comisión (archivo `components/commerce.ts`, ajústalos ahí):
| Nivel | Nombre | Ventas liquidadas | Comisión |
|---|---|---|---|
| 1 | Nuevo | 0 | 40 % |
| 2 | Bronce | 5 | 30 % |
| 3 | Plata | 15 | 20 % |
| 4 | Oro | 40 | 12 % |
| 5 | Diamante | 100 | 5 % |

---

## 3. Vercel (hey-u-wine.vercel.app)

1. Sube este proyecto a GitHub y en Vercel pulsa **Redeploy** (detecta Next.js solo).
2. La versión 2.0 usa **servidor** (API Routes) para las previsualizaciones de
   enlaces (`/api/link-preview`). No requiere variables de entorno; si quieres
   caché más agresiva, Vercel ya cachea cada URL por 24 h.
3. El `manifest.json` y el service worker (`public/sw.js`) ya están listos para
   instalar la PWA en Android/iOS.

### 3.0 Variables de entorno en Vercel (claves de la empresa)

Todas las claves se ponen en **Vercel → tu proyecto → Settings →
Environment Variables** y luego **Redeploy**. NUNCA se escriben en el código
ni se suben a GitHub (el archivo `.env.local` es solo para pruebas en tu
computadora y está bloqueado por `.gitignore`).

| Variable | Para qué sirve | Obligatoria? |
|---|---|---|
| `GROQ_API_KEY` | Job, la IA oficial (respuestas reales, rápidas y estables) | Recomendada |
| `STRIPE_SECRET_KEY` | Pagos con tarjeta de Gold Coins (Monedero) | Cuando actives pagos |

**Activar la IA de Job (Groq):**
1. Entra a console.groq.com → API Keys → crea tu clave (empieza con `gsk_`).
2. En Vercel: Settings → Environment Variables → agrega `GROQ_API_KEY` con el
   valor de la clave → Save → **Redeploy**.
3. Listo: Job responde con IA real. Si algún día falla o no hay clave, Job
   usa el servicio gratuito de respaldo y sus consejos internos: nunca se cae.

### 3.1 Instalar la app en tu celular

- **Android (Chrome):** abre https://hey-u-wine.vercel.app → menú ⋮ (arriba a la derecha) → **Instalar aplicación** / **Añadir a pantalla de inicio** → confirma. El ícono de Hey U! queda en tu pantalla.
- **iPhone/iPad (Safari obligatorio):** abre el enlace → botón **Compartir** (el cuadrito con la flecha ↑) → **Añadir a pantalla de inicio** → **Añadir**.
- Abre la app desde el ícono: corre a pantalla completa, sin barra del navegador, con notificaciones y permisos del dispositivo.
- Para probar con 2 cuentas: instala también en otro teléfono, o abre el enlace en una ventana de incógnito de tu navegador.

> Nota: con API Routes, el despliegue estático a Firebase Hosting (`out/`) ya no
> aplica. Usa Vercel como dominio principal (o migra las funciones a Cloud
> Functions en el plan Blaze).

---

## 4. Directos (WebRTC)

- Señalización: Firestore (`channels/{id}/live`, `viewers`, `audience`), ya incluida
  en las reglas.
- ICE: STUN de Google incluido (`RTC_ICE_SERVERS`). Para redes complicadas añade
  un TURN (Twilio/Cloudflare/metered.ca) en `components/firebase-config.ts`.
- Escala: hasta ~30 espectadores simultáneos por directo (P2P estrella; el
  anfitrión sube ~1.5 Mbps por espectador). Para audiencias mayores integra un
  SFU (LiveKit Cloud, Agora o 100ms) reemplazando `components/live.tsx` — la UI
  y el banner de venta no cambian.

---

## 5. Marco legal incluido

La app incluye (en Ajustes → Guía y ayuda, y en el registro):
1. Términos y Condiciones v2.0
2. Política de Privacidad y Datos v2.0
3. Política de Ventas, Pagos y Comisiones v1.0
4. Política de Cookies v1.0
5. Permisos del Dispositivo y Consentimientos v1.0
6. Reglas de la Comunidad v1.0

Cada aceptación se guarda en Firestore `consents/{uid}` con versión y fecha
(prueba de consentimiento exigida por la LFPDPPP y las tiendas de apps).
Antes de publicar en Google Play/App Store:
- Completa los datos de tu empresa (razón social, dirección) en los documentos.
- Crea cuentas de correo reales: legal@heyu.app, privacidad@heyu.app, soporte@heyu.app,
  apelaciones@heyu.app (pueden ser alias de tu dominio).
- Publica la Política de Privacidad en una URL pública (Google Play la exige).

---

## 6. Prueba rápida end-to-end

1. Registra dos cuentas (navegador normal + ventana incógnito).
2. Crea un canal con la cuenta A → botón **Catálogo** → agrega un producto con foto.
3. Marca el producto con **Promocionar en directo**.
4. Pulsa el botón rojo de **Directo** en el canal → concede cámara y micrófono.
5. Con la cuenta B, entra al canal: verás el badge **EN VIVO** → ábrelo → verás el
   video en vivo y el **banner azul de producto** (carrito, imagen, precio).
6. Pulsa **Comprar** con B → se crea el pedido y llega el **mensaje de Hey U! Oficial**
   con los detalles de pago; el pedido aparece en Ajustes → Ventas (A) y
   Mis pedidos (B).
7. Con tu cuenta admin, marca el pedido `pagado` → `enviado` (vendedor) →
   `entregado` (comprador) → `liquidado` (admin). El nivel del vendedor sube.

---

## 7. AGENTE AUTORREPARADOR y nuevas funciones (v4)

### 7.1 Anti-caídas (no más "This page couldn't load")
La app ahora incluye una capa autorreparadora en 4 niveles:

1. **Límite de errores de render** (`components/autorepair.tsx`): si un
   componente falla, la app se remonta sola hasta 2 veces y, si persiste,
   muestra una pantalla amable "La página no pudo cargar" con
   **recarga automática en 6 s** y botones Reintentar / Recargar / Volver.
2. **`app/error.tsx` y `app/global-error.tsx`**: las pantallas de error de
   Next.js fueron sustituidas por las autorreparadoras (con guarda
   anti-bucle: el reintento automático solo corre una vez por sesión).
3. **Suscripciones resilientes** (`cloud.ts`): si una consulta a Firestore
   falla (red, índice, permisos), se **reintenta sola hasta 5 veces** con
   espera exponencial; los errores quedan en un registro local
   (localStorage: `heyu_errlog_v1`).
4. **Cola de envíos**: si un mensaje no sale por falta de red NO se pierde:
   queda en cola y se reenvía **automáticamente** al volver la conexión,
   con el banner "Sin conexión · la app se reconectará sola".

No hay que configurar nada: funciona solo.

### 7.2 Borrar con press largo (en TODA la app)
Deja presionado (o doble clic en PC, o clic derecho) sobre:
- mensajes del chat, publicaciones del feed, comentarios, tus estados,
- publicaciones de canales, productos del catálogo, packs de stickers.

Aparece el menú con **Eliminar** (y **Editar** cuando aplica) y luego la
confirmación obligatoria: **"¿Esta acción borra este dato?"** con los botones
**Cancelar** / **Eliminar**. Al borrar un mensaje con foto/video/nota/archivo
también se libera su espacio en Firestore (colección `media`).

### 7.3 Editar cualquier dato enviado/subido
- **Mensajes de texto** (chat): menú → Editar. Todos ven " · editado".
- **Publicaciones del feed** y **comentarios**: menú → Editar.
- **Estados de texto**: botón de lápiz en el visor (24 h).
- **Publicaciones de canales**: press largo → Editar.
- **Productos del catálogo**: botón de lápiz en el gestor del canal.
- **Perfil**: como antes, desde la hoja de perfil.

Reglas nuevas: el autor solo puede editar los campos `text` + `edited`
(las reglas lo obligan con `affectedKeys().hasOnly(["text","edited"])`).

### 7.4 Stickers y emojis propios + tienda ($1.50–$2.50 MXN)
- **Creador**: Ajustes → Personaliza tu app → **Mis stickers y emojis**
  (también desde el chat: pestaña **Mis packs** → "Crear mis stickers").
  Cada sticker puede ser: **emoji** (pega o elige), **imagen** de tu
  galería, o **texto** con fondo de colores (genera PNG automático).
- **Tienda**: en el chat, pestaña **Tienda** (o crea packs gratis).
  Precio libre entre **$1.50 y $2.50 MXN**, o gratis. La compra crea la
  solicitud, manda los **datos de pago al chat de Hey U! Oficial** y el
  creador confirma con "Pago recibido" → el pack se desbloquea al comprador.
  Las ventas suben tu nivel de vendedor.

**Colecciones nuevas en Firestore** (se crean solas):
- `stickerPacks/{packId}` — packs: ownerId, name, items[≤30], price, published, sales
- `stickerPurchases/{uid_packId}` — compras: uid, packId, price, status

**Recuerda volver a publicar** el archivo `firestore.rules` en
Firebase Console → Firestore → Reglas (incluye permisos para las dos
colecciones nuevas y para la edición con "edited").
