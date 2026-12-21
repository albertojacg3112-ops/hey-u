# Hey U! — v2.1 (producción)

**© 2026 Grupo Gold Life Int. by J. Alberto Campos G. · Todos los derechos reservados.**

Hey U! es un producto y marca propiedad exclusiva de Grupo Gold Life Int. by J. Alberto Campos G.
Queda prohibida la reproducción total o parcial de la app, su diseño, su código y sus funciones
—incluidas las secciones **Wyless, Blynk, Zyless, Flux Studio, Zwish, Orex, Job y Flint**—
sin autorización escrita del titular.

Red social para móviles (PWA) con **todo funcionando de verdad**:
mensajería **Wyless**, historias, **Blynk** (publicaciones y videos), canales **Zyless**,
**directos con venta de productos** (banner de venta en directo), **catálogo**
por canal, notas de voz, archivos, ubicación en
vivo, invitaciones, **Hey U! Shop** con comisiones por nivel (5%–40%),
**Flux Studio** (imágenes con IA), **Orex** (videos con IA), **Job** (IA personal)
y **Flint** (conocer gente).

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

## Funciones de la v2.1

| Sección | Qué incluye |
|---|---|
| Wyless | DM y grupos en tiempo real, fotos/videos/archivos en Firestore, notas de voz, **24 stickers**, emojis, ubicación, links con preview, reacciones, temporales |
| Zyless | Publicaciones con foto/video/archivo/link, catálogo de productos con foto, botón **Catálogo** |
| Blynk | Publicaciones y videos verticales con me gusta, comentarios, regalos y anuncios del administrador |
| Flux Studio | Imágenes con IA (3 gratis, luego 50 Gold Coins) con publicación a Blynk o Historia |
| Orex | Videos verticales creados con IA: escenas generadas, montaje con movimiento de cámara, música libre, publicación a Blynk |
| Job | IA personal: ideas, textos, guiones y consejos en español |
| Flint | Tarjetas de personas, likes recíprocos, coincidencias y chat inmediato (con Modo fantasma) |
| Zwish | Salas para ver películas/videos sincronizados con código de sala, chat y reacciones |
| Directos | Transmisión real por WebRTC (cámara+micro), espectadores en vivo, **banner de producto azul** con imagen, precio y compra |
| Hey U! Shop | Pedidos con folio, pago a la cuenta oficial de la plataforma, mensaje con detalles de pago, estados (pendiente → pagado → enviado → entregado → liquidado), comisión 5%–40% según nivel del vendedor |
| Ventas | Niveles Nuevo/Bronce/Plata/Oro/Diamante, panel "Ventas y comisiones" en Ajustes, Mis pedidos |
| Registro | Correo + contraseña, 18+, Términos, Privacidad y consentimiento opcional de ofertas; permisos **reales** del dispositivo (contactos con Contact Picker, galería, cámara, micro, ubicación, notificaciones) |
| Legal | 6 documentos completos dentro de la app + registro de consentimientos con fecha y versión |

## Estructura

```
app/                  páginas, estilos y API (/api/link-preview, /api/studio-ia, /api/job)
components/           pantallas: Wyless, Blynk, Zyless, directos, shop, ajustes...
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
