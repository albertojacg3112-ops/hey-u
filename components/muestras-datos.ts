// ============================================================
// MUESTRAS DE LA COMUNIDAD · datos · Hey U!
// Contenido de ejemplo para que cada persona que entre a Hey U!
// vea lo que puede hacer en la app: animes de ShaamView, publicaciones
// de Blynk, canales de Zyless y novedades (historias de 24 h).
// Las muestras viven DENTRO de la app (no usan la nube): se ven
// siempre, cargan rápido y nadie las puede borrar por accidente.
// Sus autores son creadores de la comunidad (ficticios pero con
// nombre y estilo propios, nunca "usuario de prueba").
// ============================================================
import type { ShamStory } from "./cloud";
import type { Post } from "./types";

const HORA = 3_600_000;

// ============ SHAAMVIEW · 4 animes de muestra ============
// Lobos · Dragones y caballeros · Magos y brujas · Elfos y magia
// Viñetas en /public/shaam-muestras/ (cargan siempre, sin depender de IA externa)
export const MUESTRAS_SHAAM: ShamStory[] = [
  {
    id: "muestra-lobos",
    uid: "muestra",
    name: "Luna Márquez",
    grad: ["#8b5cf6", "#22d3ee"],
    title: "Alba de la Luna",
    genre: "Fantasía · Aventura",
    world: "Cada luna llena, la manada de la nieve despierta poderes antiguos. Kaya, la última guardiana, aprende a escuchar el aullido de la luna antes de que la noche eterna alcance el bosque.",
    styleNote: "anime 2D, paleta azul noche y plateado, atmósfera mística",
    characters: [
      { name: "Kaya", role: "protagonista", appearance: "Chica joven de cabello largo blanco plateado, ojos dorados, capa azul noche con emblema de luna plateada", powers: "Escucha y llama a los lobos de la luna; su aullido calma tormentas" },
      { name: "Okami", role: "alfa de la manada", appearance: "Lobo plateado enorme, ojos turquesa y una cicatriz en forma de rayo", powers: "Fuerza de la luna llena; guía a la manada entre la niebla" },
    ],
    chapters: [
      {
        number: 1,
        title: "El aullido que despertó",
        hook: "La luna llamó su nombre… y los lobos respondieron.",
        createdAt: Date.now() - 26 * HORA,
        panels: [
          { img: "/shaam-muestras/lobos/p1.png", narration: "Cada luna llena, Kaya sube al risco a esperar el aullido. Esta noche, por primera vez, los lobos de la nieve aparecieron… como si la hubieran estado buscando." },
          { img: "/shaam-muestras/lobos/p2.png", narration: "La manada corrió entre la nieve y Kaya los siguió sin miedo. A cada paso sentía que algo dormido dentro de ella comenzaba a despertar." },
          { img: "/shaam-muestras/lobos/p3.png", narration: "Entonces la luna tocó sus ojos: dorados, brillantes. El poder de la guardiana despertó y la nieve brilló como un cielo de estrellas." },
          { img: "/shaam-muestras/lobos/p4.png", narration: "Juntos, Kaya y Okami aullaron hacia la aurora. La manada tenía de nuevo a su guardiana… y la luna, por fin, tenía a quién escuchar." },
        ],
      },
    ],
    cover: "/shaam-muestras/lobos/p1.png",
    chaptersCount: 1,
    seed: 101,
    createdAt: Date.now() - 26 * HORA,
    updatedAt: Date.now() - 26 * HORA,
  },
  {
    id: "muestra-dragones",
    uid: "muestra",
    name: "Andrés Villalobos",
    grad: ["#f97316", "#ef4444"],
    title: "La Última Orden del Dragón",
    genre: "Acción · Fantasía épica",
    world: "El reino de Eldhra cayó en una sola noche. Solo quedó un caballero de la Orden del Dragón, Teo, y un dragoncito al que todos creían pequeño. Juntos van a recuperar el castillo… y la promesa que les rompieron.",
    styleNote: "anime 2D épico, tonos rojo fuego y acero, luz dorada",
    characters: [
      { name: "Teo", role: "caballero", appearance: "Joven de cabello castaño corto, armadura plateada con emblema de dragón rojo y capa azul", powers: "La Espada de la Orden se enciende cuando su portador defiende a alguien más" },
      { name: "Escama", role: "dragón compañero", appearance: "Dragoncito carmesí de panza naranja y ojos ámbar enormes; duerme en los hombros de Teo", powers: "Crece con el valor de Teo; su fuego es azul cuando ambos pelean juntos" },
    ],
    chapters: [
      {
        number: 1,
        title: "El caballero sin orden",
        hook: "Un dragoncito de bolsillo y una espada rota: así empieza la leyenda.",
        createdAt: Date.now() - 49 * HORA,
        panels: [
          { img: "/shaam-muestras/dragones/p1.png", narration: "Al atardecer, Teo llegó a las ruinas del castillo con su espada empañada y a Escama, el dragoncito que se negó a dejarlo solo. De la Orden del Dragón solo quedaba uno." },
          { img: "/shaam-muestras/dragones/p2.png", narration: "Al alba, Escama creció del tamaño de una casa y se alzó al cielo con Teo en el lomo. Desde las nubes vio, por fin, todo lo que había que recuperar." },
          { img: "/shaam-muestras/dragones/p3.png", narration: "Los soldados de sombra esperaban en el campo ardiente. Pero cuando Teo levantó la espada para proteger a la aldea, la hoja se encendió: la Orden no estaba muerta." },
          { img: "/shaam-muestras/dragones/p4.png", narration: "Bajo las estrellas, el castillo volvió a brillar. Teo se arrodilló con Escama a su lado: la Última Orden del Dragón renacía, con su primer juramento cumplido." },
        ],
      },
    ],
    cover: "/shaam-muestras/dragones/p1.png",
    chaptersCount: 1,
    seed: 202,
    createdAt: Date.now() - 49 * HORA,
    updatedAt: Date.now() - 49 * HORA,
  },
  {
    id: "muestra-magos",
    uid: "muestra",
    name: "Renata Solís",
    grad: ["#a855f7", "#f59e0b"],
    title: "El Círculo de Medianoche",
    genre: "Magia · Misterio",
    world: "En la Academia Lumen nadie puede usar magia después de medianoche. Vera y Oren descubren por qué cada noche las constelaciones responden… a alguien.",
    styleNote: "anime 2D, paleta púrpura y dorada, academia mágica nocturna",
    characters: [
      { name: "Vera", role: "bruja novata", appearance: "Chica de cabello morado rizado, lentes redondos y túnica azul con estrellas; guarda la varita detrás de la oreja", powers: "Sus runas flotan y obedecen; da vida a cualquier hechizo que dibuje" },
      { name: "Oren", role: "aprendiz", appearance: "Chico de cabello negro despeinado, pecas y bufanda verde; llega tarde a todo menos a las aventuras", powers: "Memoria perfecta de libros y mapas; nunca se pierde en la biblioteca" },
    ],
    chapters: [
      {
        number: 1,
        title: "Las reglas de medianoche",
        hook: "Después de las 12, la magia del mundo cambia de dueño.",
        createdAt: Date.now() - 70 * HORA,
        panels: [
          { img: "/shaam-muestras/magos/p1.png", narration: "La Academia Lumen brillaba bajo las estrellas. En sus torres, cien velas flotantes apagaban su llama exactamente a las doce… y nadie sabía por qué." },
          { img: "/shaam-muestras/magos/p2.png", narration: "En clase, Vera lanzó su primer hechizo real: las runas doradas flotaron y bailaron. Oren estuvo a punto de aplaudir de pie." },
          { img: "/shaam-muestras/magos/p3.png", narration: "Esa noche ambos se colaron a la biblioteca prohibida. Los libros volaban solos entre estantes infinitos, como si alguien los buscara… o los escondiera." },
          { img: "/shaam-muestras/magos/p4.png", narration: "En la azotea dibujaron el círculo que hallaron en un libro mudo. A las doce en punto, el cielo entero respondió. Alguien más también lo hacía… siempre." },
        ],
      },
    ],
    cover: "/shaam-muestras/magos/p1.png",
    chaptersCount: 1,
    seed: 303,
    createdAt: Date.now() - 70 * HORA,
    updatedAt: Date.now() - 70 * HORA,
  },
  {
    id: "muestra-elfos",
    uid: "muestra",
    name: "Diego Estrada",
    grad: ["#22c55e", "#22d3ee"],
    title: "El Bosque de Cristal",
    genre: "Fantasía · Naturaleza",
    world: "En el corazón del bosque crecen cristales que guardan la magia del mundo. Iri, la guardiana del arco de luz, protege el Árbol Sagrado de las sombras que roban colores.",
    styleNote: "anime 2D, verdes esmeralda y luz turquesa, bosque encantado",
    characters: [
      { name: "Iri", role: "guardiana elfa", appearance: "Elfa joven de cabello verde hoja, orejas puntiagudas y ojos turquesa; traje de guardiana blanco y verde, con su arco de luz", powers: "Su arco crea flechas de luz pura; entiende el idioma de los espíritus" },
      { name: "Pim", role: "espíritu guía", appearance: "Espíritu del bosque: una bolita luminosa con cara traviesa; le tienen miedo los hongos", powers: "Se vuelve invisible y enciende caminos cuando el bosque se oscurece" },
    ],
    chapters: [
      {
        number: 1,
        title: "La flecha de luz",
        hook: "Alguien está robando los colores del bosque.",
        createdAt: Date.now() - 95 * HORA,
        panels: [
          { img: "/shaam-muestras/elfos/p1.png", narration: "Iri entró al bosque de cristal, donde los árboles guardan la luz del mundo. Pero hoy, entre los cristales turquesa, se movía algo que no debía existir: una mancha de sombra." },
          { img: "/shaam-muestras/elfos/p2.png", narration: "La sombra saltaba entre los árboles robando los colores a su paso. Iri tensó su arco: la flecha de luz nunca falla si el corazón no tiembla." },
          { img: "/shaam-muestras/elfos/p3.png", narration: "Al pie del Árbol Sagrado, Iri tocó su corteza luminosa. El bosque entero respondió: la magia le enseñó dónde anidaba la sombra." },
          { img: "/shaam-muestras/elfos/p4.png", narration: "Con los espíritus brillando alrededor, la mancha se disolvió en mariposas de luz. Los colores regresaron al bosque… y Pim dejó de esconderse de los hongos." },
        ],
      },
    ],
    cover: "/shaam-muestras/elfos/p1.png",
    chaptersCount: 1,
    seed: 404,
    createdAt: Date.now() - 95 * HORA,
    updatedAt: Date.now() - 95 * HORA,
  },
];

// ============ BLYNK · publicaciones de muestra ============
export const MUESTRAS_POSTS: Post[] = [
  {
    id: "muestra-post-atardecer",
    userId: "muestra",
    userName: "María Fernanda",
    userGrad: ["#ec4899", "#f59e0b"],
    text: "Los mejores atardeceres se disfrutan en buena compañía… ¿quién se apunta a la próxima reunión de la banda? 🌇",
    media: "/seed/feed-rooftop.png",
    mediaKind: "image",
    likes: 214,
    likedByMe: false,
    comments: [],
    commentsCount: 18,
    time: Date.now() - 2 * HORA,
  },
  {
    id: "muestra-post-tacos",
    userId: "muestra",
    userName: "Taco Loco CDMX",
    userGrad: ["#f97316", "#ef4444"],
    text: "Nuevo menú de martes: 3×2 en tacos al pastor y una salsa de la casa que ustedes nos ayudaron a crear. Solo esta semana, ¡traigan a sus amigos! 🔥",
    media: "/seed/feed-tacos.png",
    mediaKind: "image",
    likes: 342,
    likedByMe: false,
    comments: [],
    commentsCount: 24,
    time: Date.now() - 5 * HORA,
  },
  {
    id: "muestra-post-festival",
    userId: "muestra",
    userName: "DJ Alan",
    userGrad: ["#8b5cf6", "#22d3ee"],
    text: "Anoche el festival se sintió como una familia. Gracias por tanta energía 💜 Próxima fecha: 15 de este mes; los boletos salen primero en mi canal de Zyless.",
    media: "/seed/feed-concert.png",
    mediaKind: "image",
    likes: 528,
    likedByMe: false,
    comments: [],
    commentsCount: 41,
    time: Date.now() - 9 * HORA,
  },
];

// ============ ZYLESS · canales de muestra ============
export interface SampleProduct { id: string; title: string; price: number; image: string; desc?: string; stock: number }
export interface SampleChannelMsg { id: string; name: string; grad: [string, string]; text: string; time: number; kind?: "text" | "image"; media?: string }
export interface SampleChannel {
  id: string; name: string; grad: [string, string]; ownerName: string;
  members: number; description: string; hasCatalog?: boolean;
  products?: SampleProduct[]; posts: SampleChannelMsg[];
}

export const MUESTRAS_CANALES: SampleChannel[] = [
  {
    id: "muestra-canal-aurelia",
    name: "Tienda Aurelia",
    grad: ["#f97316", "#ec4899"],
    ownerName: "Aurelia",
    members: 1248,
    description: "Artesanías, accesorios y tecnología con envío a toda la República. Directos de venta cada jueves a las 6 pm.",
    hasCatalog: true,
    products: [
      { id: "mp1", title: "Audífonos Aurora BT", price: 899, image: "/seed/prod-headphones.png", desc: "Cancelación de ruido y 30 h de batería", stock: 12 },
      { id: "mp2", title: "Tenis Edición Neón", price: 1450, image: "/seed/prod-sneakers.png", desc: "Edición limitada: 50 pares numerados", stock: 6 },
    ],
    posts: [
      { id: "mc1", name: "Aurelia", grad: ["#f97316", "#ec4899"], text: "¡Bienvenidos al canal! Recuerden: envío gratis en pedidos mayores a $999 📦", time: Date.now() - 30 * HORA },
      { id: "mc2", name: "Aurelia", grad: ["#f97316", "#ec4899"], text: "Llegaron los tenis edición neón. Quedan pocas tallas; este jueves los muestro en el directo 💜", kind: "image", media: "/seed/prod-sneakers.png", time: Date.now() - 6 * HORA },
      { id: "mc3", name: "Aurelia", grad: ["#f97316", "#ec4899"], text: "Mañana 6 pm: directo de apertura con dos productos sorpresa. ¿Cuál quieren ver primero?", time: Date.now() - 1 * HORA },
    ],
  },
  {
    id: "muestra-canal-cocina",
    name: "Cocina fácil con Remy",
    grad: ["#22c55e", "#22d3ee"],
    ownerName: "Remy",
    members: 3521,
    description: "Recetas sencillas para gente ocupada: 15 minutos o menos. Sin ingredientes raros, sin drama.",
    posts: [
      { id: "mr1", name: "Remy", grad: ["#22c55e", "#22d3ee"], text: "Receta de la semana: tacos al pastor para principiantes. La clave: marinar desde la noche anterior 🌮", time: Date.now() - 28 * HORA },
      { id: "mr2", name: "Remy", grad: ["#22c55e", "#22d3ee"], text: "Así quedaron los tacos de ayer. El queso dorado es obligatorio; lo escribió mi abuela.", kind: "image", media: "/seed/feed-tacos.png", time: Date.now() - 20 * HORA },
      { id: "mr3", name: "Remy", grad: ["#22c55e", "#22d3ee"], text: "¿Qué receta quieren para la próxima semana? Déjenla en los comentarios 👇", time: Date.now() - 3 * HORA },
    ],
  },
  {
    id: "muestra-canal-musica",
    name: "Música en Vivo",
    grad: ["#8b5cf6", "#22d3ee"],
    ownerName: "DJ Alan",
    members: 7842,
    description: "Sesiones en directo, listas de la comunidad y descubrimientos musicales de la semana.",
    posts: [
      { id: "mm1", name: "DJ Alan", grad: ["#8b5cf6", "#22d3ee"], text: "Directo mañana 8 pm: traigan sus canciones favoritas y las pinchamos en vivo 🎶", time: Date.now() - 26 * HORA },
      { id: "mm2", name: "DJ Alan", grad: ["#8b5cf6", "#22d3ee"], text: "La energía de anoche no la olvido. Esa es la magia de una comunidad buena onda.", kind: "image", media: "/seed/feed-concert.png", time: Date.now() - 10 * HORA },
    ],
  },
];

// ============ NOVEDADES · historias de muestra ============
export interface SampleHistoria {
  id: string; name: string; grad: [string, string];
  src: string; texto: string; time: number;
}

export const MUESTRAS_HISTORIAS: SampleHistoria[] = [
  { id: "mh1", name: "Sofía Ríos", grad: ["#ec4899", "#f59e0b"], src: "/seed/story-hike.png", texto: "Amanecer en la montaña ☀️", time: Date.now() - 4 * HORA },
  { id: "mh2", name: "Mateo Torres", grad: ["#0ea5e9", "#6366f1"], src: "/seed/story-puppy.png", texto: "El mejor paseo del mundo 🐶", time: Date.now() - 8 * HORA },
];
