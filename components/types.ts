// Tipos de datos de Hey U!
export type ID = string;

export type MessageKind =
  | "text" | "image" | "video" | "audio" | "file"
  | "contact" | "location" | "link" | "product" | "system";

export interface LiveLoc { minutes: number; startedAt: number }

export interface LocData { label: string; lat: number; lng: number; live?: LiveLoc }

export interface LinkData { url: string; title: string; desc?: string; image?: string }

export interface FileData { name: string; size: string; mime: string }

export interface ProductSnap { id: string; title: string; price: number; image: string }

export interface Message {
  id: ID;
  from: ID | "me";
  kind: MessageKind;
  text?: string;
  media?: string;          // data URI comprimida
  durationSec?: number;    // notas de voz / videos
  file?: FileData;
  contactRef?: ID;
  loc?: LocData;
  link?: LinkData;
  product?: ProductSnap;
  time: number;
  expiresAt?: number;      // mensajes temporales
  status?: "sent" | "delivered" | "read";
  reaction?: string;
}

export interface Chat {
  id: ID;
  type: "dm" | "group";
  name?: string;           // solo grupos
  members: ID[];
  messages: Message[];
  unread: number;
  pinned?: boolean;
  muted?: boolean;
  lastTime?: number;       // sincronizado con la nube
  lastText?: string;
  lastFrom?: ID;
}

export interface StoryItem {
  id: ID;
  kind: "text" | "image" | "video";
  src?: string;
  text?: string;
  bg?: string;
  time: number;
  seen?: boolean;
}

// Publicidad del feed (monetización de la app)
export interface AdItem {
  id: ID;
  brand: string;
  title: string;
  body: string;
  cta: string;
  image: string;
  color: string;
}

export interface Story { userId: ID; userName?: string; userGrad?: [string, string]; items: StoryItem[] }

export interface Comment { id: ID; userId: ID; userName?: string; userGrad?: [string, string]; text: string; time: number }

export interface Post {
  id: ID;
  userId: ID;
  userName?: string;
  userGrad?: [string, string];
  text: string;
  media?: string;
  mediaKind?: "image" | "video";
  likes: number;
  likedByMe: boolean;
  comments: Comment[];
  commentsCount?: number;
  time: number;
}

export interface Product {
  id: ID;
  title: string;
  price: number;
  image: string;
  desc: string;
  stock: number;
}

export interface VideoItem {
  id: ID;
  title: string;
  thumb?: string;
  src?: string;            // video real grabado por el usuario
  views: string;
  time: number;
  duration?: string;
}

export interface Channel {
  id: ID;
  name: string;
  kind: "general";
  grad: [string, string];
  members: number;
  memberUids?: ID[];
  verified?: boolean;
  description: string;
  joined: boolean;
  ownerId?: ID;
  ownerName?: string;
  posts?: { id: ID; uid: ID; name?: string; grad?: [string, string]; text: string; time: number }[];
}

export interface CallRecord {
  id: ID;
  peerId: ID;
  peerKind: "contact" | "group";
  kind: "audio" | "video";
  direction: "in" | "out";
  missed: boolean;
  time: number;
  durationSec: number;
}

export interface Contact {
  id: ID;
  name: string;
  handle: string;
  phone?: string;
  photo?: string;
  grad: [string, string];
  bio?: string;
  online?: boolean;
  lastSeenMin?: number;    // hace cuántos minutos se vio (aprox.)
  onHeyU?: boolean;        // ya tiene la app instalada
}

export interface Me { name: string; handle: string; status: string; photo?: string; grad: [string, string]; inviteCode?: string }

// Permisos del dispositivo solicitados en el registro
export interface Permissions {
  notifications: boolean;  // alertas de mensajes y llamadas
  contacts: boolean;       // sincronizar contactos del móvil
  camera: boolean;         // fotos y videollamadas
  microphone: boolean;     // notas de voz y llamadas
  photos: boolean;         // guardar en el móvil / galería
  location: boolean;       // opcional: gente cerca, ubicación en vivo
}

export interface Prefs {
  theme: string;                  // combinación de colores de la app
  bubble: string;                 // color de globos de chat ("default" = degradado)
  textColor: string;              // color del texto en globos propios
  chatStyle: "moderno" | "clasico" | "compacto";
  wallpaper: "puntos" | "ninguno" | "diagonal" | "corazones";
  appIcon: string;                // ícono de la app
  language: "es" | "en" | "pt";
  // Notificaciones
  toneMessages: string; toneGroups: string; toneCalls: string;
  sounds: boolean; vibrate: boolean;
  // Almacenamiento y datos
  dataSaver: boolean;
  autoDownloadPhotos: boolean; autoDownloadVideos: boolean; autoDownloadDocs: boolean;
  saveMedia: boolean;
  // Privacidad
  readReceipts: boolean;
  lastSeen: "todos" | "contactos" | "nadie";
  photoPrivacy: "todos" | "contactos" | "nadie";
  statusPrivacy: "todos" | "contactos" | "nadie";
  whoAddsGroups: "todos" | "contactos" | "nadie";
  silenceUnknownCalls: boolean;
  cameraEffects: boolean;
  temporaryMsgs: "off" | "24h" | "7d" | "90d";
  restrictChats: boolean;
  ghostMode: boolean;             // modo fantasma (ubicación)
  closeFriends: ID[];
}

export interface EventItem {
  id: ID;
  title: string;
  date: string;            // ISO yyyy-mm-dd
  time: string;            // hh:mm
  place: string;
  invited: ID[];
  going: ID[];
  createdBy: ID | "me";
}

export interface DeviceItem {
  id: ID;
  name: string;
  platform: string;
  location: string;
  lastActive: string;
  current?: boolean;
}

export interface ConnectedApp {
  id: ID;
  name: string;
  category: string;
  color: string;
  enabled: boolean;
  perms: string;
}

export interface ParentalControls {
  enabled: boolean;
  pin: string;
  contentFilter: boolean;
  restrictedMode: boolean;
  screenLimitMin: number;          // 0 = sin límite
  blockUnknown: boolean;
}

export interface StarredMsg { chatId: ID; msgId: ID; text: string; time: number }

export interface State {
  version: number;
  onboarded: boolean;
  accent: string;
  me: Me;
  email: string;                   // cuenta real (Firebase Auth)
  phone: string;
  verified: boolean;
  acceptedTerms: boolean;
  acceptedPrivacy: boolean;
  ageConfirmed: boolean;
  registeredAt: number;
  tourDone: boolean;               // tutorial visto
  permissions: Permissions;
  prefs: Prefs;
  contacts: Contact[];
  chats: Chat[];
  stories: Story[];
  seenStories: ID[];
  posts: Post[];
  channels: Channel[];
  calls: CallRecord[];
  events: EventItem[];
  blocked: ID[];
  starred: StarredMsg[];
  parental: ParentalControls;
}

export type Tab = "chats" | "stories" | "feed" | "channels" | "calls";

export interface CaptureResult {
  kind: "image" | "video";
  src: string;
  durationSec?: number;
  mime?: string;
}

export interface ActiveCall {
  id?: ID;
  peerId: ID;
  peerKind: "contact" | "group";
  kind: "audio" | "video";
  direction: "in" | "out";
  phase: "incoming" | "outgoing" | "active" | "ended";
  startedAt: number;
  participants?: ID[];
}
