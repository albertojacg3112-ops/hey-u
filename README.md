# Hey U!

Red social para móviles (PWA) inspirada en WhatsApp, Instagram, Snapchat y Telegram:
chat con tus contactos, novedades (estados), feed, canales, llamadas y más.

Hecha con **Next.js + React + TypeScript**, 100 % en el navegador (sin servidor),
instalable en Android/iOS desde el navegador y lista para publicarse en
**Vercel** y **Firebase Hosting**.

## Verla en línea

- Preview de desarrollo: https://heyu-x0pb.zai-ai.site

## Ejecutar en tu computadora

```bash
npm install     # instalar dependencias (una sola vez)
npm run dev     # abrir http://localhost:3000
```

## Publicar

1. **GitHub** — sube esta carpeta a un repositorio nuevo.
2. **Vercel** — importa el repositorio de GitHub y presiona "Deploy"
   (detecta Next.js automáticamente; no requiere configuración extra).
3. **Firebase Hosting** — el sitio compilado vive en la carpeta `out/`:

```bash
npm install                       # instalar dependencias
npm run build                     # genera la carpeta out/
npm install -g firebase-tools     # instalar CLI de Firebase (una sola vez)
firebase login                    # abre el navegador para iniciar sesión
firebase use --add                # elige tu proyecto y alias "default"
firebase deploy --only hosting    # publica en https://TU-ID.web.app
```

`firebase.json` ya está configurado para servir la carpeta `out/`.

## Siguiente etapa (backend real)

Cuando se conecte Firebase para producción:
- **Authentication** (login con número de teléfono por SMS)
- **Firestore** (mensajes, contactos, novedades)
- **Storage** (fotos y videos)
- **Hosting** (esta app)

## Estructura

```
app/          páginas y estilos globales
components/   pantallas: chats, novedades, feed, canales, llamadas, ajustes...
public/       íconos, manifest.json y service worker (PWA instalable)
```
