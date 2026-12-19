# Hey U! — v2.0 (producción)

Red social para móviles (PWA) con **todo funcionando de verdad**:
chats reales con tus contactos, historias, feed con fotos y videos, canales,
**directos con venta de productos** (banner estilo TikTok Shop), **catálogo**
por canal, **llamadas y videollamadas**, notas de voz, archivos, ubicación en
vivo, invitaciones y **Hey U! Shop** con comisiones por nivel (5%–40%).

Hecha con **Next.js 16 + React 19 + TypeScript + Firebase**
(Auth correo/contraseña y Firestore en tiempo real — **100 % en el plan GRATUITO Spark**, sin Storage: fotos, videos y archivos se guardan dentro de Firestore como base64).

## Verla en línea

- Producción: https://hey-u-wine.vercel.app

## Ejecutar en tu computadora

```bash
npm install     # instalar dependencias (una sola vez)
npm run dev     # abrir http://localhost:3000
```

## Conectar la nube (obligatorio para producción)

1. Pega tus claves de Firebase en `components/firebase-config.ts`.
2. Activa **Authentication (Correo/contraseña)** y **Firestore**. **No necesitas Storage** — el multimedia vive dentro de Firestore (plan Spark gratis).
3. Copia `firestore.rules` a Firebase Console.
4. Completa `PLATFORM_PAYMENT` (cuenta oficial de cobro de Hey U!).
5. Marca tu usuario como operador: en Firestore, tu doc `users/{tu-uid}` con `role: "admin"`.

La guía paso a paso (índices, admin, cobros, directos y prueba end-to-end)
está en **[CONFIGURACION.md](./CONFIGURACION.md)**.

## Funciones de la v2.0

| Área | Qué incluye |
|---|---|
| Chats | DM y grupos en tiempo real, fotos/videos/archivos en Firestore, notas de voz, **24 stickers**, emojis, ubicación, links con preview, reacciones, temporales |
| Canales | Publicaciones con foto/video/archivo/link, catálogo de productos con foto, botón **Catálogo** |
| Directos | Transmisión real por WebRTC (cámara+micro), espectadores en vivo, **banner de producto azul** con imagen, precio y compra |
| Hey U! Shop | Pedidos con folio, pago a la cuenta oficial de la plataforma, mensaje con detalles de pago, estados (pendiente → pagado → enviado → entregado → liquidado), comisión 5%–40% según nivel del vendedor |
| Ventas | Niveles Nuevo/Bronce/Plata/Oro/Diamante, panel "Ventas y comisiones" en Ajustes, Mis pedidos |
| Registro | Correo + contraseña, 18+, Términos, Privacidad y consentimiento opcional de ofertas; permisos **reales** del dispositivo (contactos con Contact Picker, galería, cámara, micro, ubicación, notificaciones) |
| Legal | 6 documentos completos dentro de la app + registro de consentimientos con fecha y versión |

## Estructura

```
app/                  páginas, estilos y API (/api/link-preview)
components/           pantallas: chats, feed, canales, directos, shop, ajustes...
firestore.rules       reglas de seguridad de la base de datos (incluye media)
CONFIGURACION.md      guía de producción completa
```

## Publicar (Vercel)

1. Sube esta carpeta a GitHub.
2. Importa el repo en Vercel → Deploy (detecta Next.js; las API Routes ya funcionan).

## Instalarla en tu celular (PWA)

- **Android (Chrome):** abre https://hey-u-wine.vercel.app → menú ⋮ → **Instalar aplicación** (o "Añadir a pantalla de inicio").
- **iPhone/iPad (Safari):** abre el enlace → botón **Compartir** (cuadrito con flecha) → **Añadir a pantalla de inicio** → Añadir.
- El ícono queda en tu pantalla y la app abre a pantalla completa, como cualquier app.
