import fs from 'node:fs';

function loadFirebaseWebApiKey(): string {
  const fromEnv = (
    process.env.FIREBASE_WEB_API_KEY ||
    process.env.VITE_FIREBASE_API_KEY ||
    ''
  ).trim();
  if (fromEnv) return fromEnv;
  try {
    const raw = fs.readFileSync(new URL('../firebase-applet-config.json', import.meta.url), 'utf8');
    const parsed = JSON.parse(raw) as { apiKey?: string };
    return typeof parsed.apiKey === 'string' ? parsed.apiKey.trim() : '';
  } catch {
    return '';
  }
}

const FIREBASE_WEB_API_KEY = loadFirebaseWebApiKey();

async function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;
  const { GoogleGenAI } = await import('@google/genai');
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

// Strict Estado Falcón municipality reference for server-side geolocation
const FALCON_MUNICIPALITIES: Array<{
  id: string;
  nombre: string;
  capital: string;
  eje: string;
  lat: number;
  lng: number;
  aliases: string[];
}> = [
  { id: 'miranda', nombre: 'Miranda', capital: 'Santa Ana de Coro', eje: 'Eje Central', lat: 11.4045, lng: -69.6734, aliases: ['santa ana de coro', 'ciudad de coro', 'coro', 'medanos', 'caujarao', 'sabaneta', 'mitare', 'la velita', 'las velitas', 'avenida manaure', 'av manaure', 'van grieken', 'wilfredo medina', 'san jose de coro', 'cruz verde', 'la negrita', 'guzman guillermo', 'el jebe', 'pantano', 'bobare', 'capital falconiana'] },
  { id: 'colina', nombre: 'Colina', capital: 'La Vela de Coro', eje: 'Eje Central', lat: 11.4567, lng: -69.5667, aliases: ['la vela', 'vela de coro', 'colina', 'muaco', 'guaibacoa'] },
  { id: 'zamora', nombre: 'Zamora', capital: 'Puerto Cumarebo', eje: 'Eje Central', lat: 11.4875, lng: -69.3519, aliases: ['cumarebo', 'puerto cumarebo', 'zamora', 'la cienaga', 'tucupido'] },
  { id: 'tocopero', nombre: 'Tocópero', capital: 'Tocópero', eje: 'Eje Central', lat: 11.5015, lng: -69.2542, aliases: ['tocopero'] },
  { id: 'carirubana', nombre: 'Carirubana', capital: 'Punto Fijo', eje: 'Eje Península', lat: 11.6919, lng: -70.1995, aliases: ['punto fijo', 'carirubana', 'paraguana', 'cardon', 'punta cardon', 'las piedras', 'crp', 'refineria cardon', 'zona franca', 'puerta maraven', 'maraven', 'antiguo aeropuerto', 'caja de agua'] },
  { id: 'los-taques', nombre: 'Los Taques', capital: 'Santa Cruz de Los Taques', eje: 'Eje Península', lat: 11.8256, lng: -70.2533, aliases: ['los taques', 'amuay', 'judibana', 'villa marina', 'el pico'] },
  { id: 'falcon', nombre: 'Falcón', capital: 'Pueblo Nuevo', eje: 'Eje Península', lat: 11.9583, lng: -69.9089, aliases: ['pueblo nuevo', 'adicora', 'jadacaquiva', 'buena vista', 'el vinculo', 'cabo san roman', 'municipio falcon'] },
  { id: 'silva', nombre: 'Silva', capital: 'Tucacas', eje: 'Eje Oriental', lat: 10.7908, lng: -68.3256, aliases: ['tucacas', 'morrocoy', 'boca de aroa', 'municipio silva', 'parque nacional morrocoy'] },
  { id: 'monsenor-iturriza', nombre: 'Monseñor Iturriza', capital: 'Chichiriviche', eje: 'Eje Oriental', lat: 10.9278, lng: -68.2739, aliases: ['chichiriviche', 'iturriza', 'tocuyo de la costa', 'boca de tocuyo'] },
  { id: 'palmasola', nombre: 'Palmasola', capital: 'Palmasola', eje: 'Eje Oriental', lat: 10.6056, lng: -68.5542, aliases: ['palmasola'] },
  { id: 'acosta', nombre: 'Acosta', capital: 'San Juan de los Cayos', eje: 'Eje Oriental', lat: 11.1756, lng: -68.4142, aliases: ['san juan de los cayos', 'capadare', 'municipio acosta'] },
  { id: 'cacique-manaure', nombre: 'Cacique Manaure', capital: 'Yaracal', eje: 'Eje Oriental', lat: 10.9767, lng: -68.5819, aliases: ['yaracal', 'cacique manaure'] },
  { id: 'san-francisco', nombre: 'San Francisco', capital: 'Mirimire', eje: 'Eje Oriental', lat: 11.1636, lng: -68.7267, aliases: ['mirimire', 'san francisco'] },
  { id: 'jacura', nombre: 'Jacura', capital: 'Jacura', eje: 'Eje Oriental', lat: 11.0736, lng: -68.8439, aliases: ['jacura'] },
  { id: 'piritu', nombre: 'Píritu', capital: 'Píritu', eje: 'Eje Oriental', lat: 11.3711, lng: -69.1333, aliases: ['piritu', 'san jose de la costa'] },
  { id: 'dabajuro', nombre: 'Dabajuro', capital: 'Dabajuro', eje: 'Eje Occidental', lat: 11.0233, lng: -70.6789, aliases: ['dabajuro'] },
  { id: 'buchivacoa', nombre: 'Buchivacoa', capital: 'Capatárida', eje: 'Eje Occidental', lat: 11.1742, lng: -70.6186, aliases: ['capatarida', 'buchivacoa', 'borojó', 'borojo', 'zazarida'] },
  { id: 'mauroa', nombre: 'Mauroa', capital: 'Mene de Mauroa', eje: 'Eje Occidental', lat: 10.7883, lng: -71.0264, aliases: ['mene de mauroa', 'mauroa', 'casigua'] },
  { id: 'democracia', nombre: 'Democracia', capital: 'Pedregal', eje: 'Eje Occidental', lat: 11.0158, lng: -70.1194, aliases: ['pedregal', 'municipio democracia'] },
  { id: 'urumaco', nombre: 'Urumaco', capital: 'Urumaco', eje: 'Eje Occidental', lat: 11.2017, lng: -70.2528, aliases: ['urumaco'] },
  { id: 'federacion', nombre: 'Federación', capital: 'Churuguara', eje: 'Eje La Sierra', lat: 10.8167, lng: -69.5381, aliases: ['churuguara', 'federacion', 'maparari', 'sierra de falcon', 'sierra falconiana'] },
  { id: 'petit', nombre: 'Petit', capital: 'Cabure', eje: 'Eje La Sierra', lat: 11.1453, lng: -69.6108, aliases: ['cabure', 'curimagua', 'municipio petit'] },
  { id: 'bolivar', nombre: 'Bolívar', capital: 'San Luis', eje: 'Eje La Sierra', lat: 11.1136, lng: -69.7014, aliases: ['san luis', 'aracua', 'municipio bolivar falcon'] },
  { id: 'sucre', nombre: 'Sucre', capital: 'La Cruz de Taratara', eje: 'Eje La Sierra', lat: 11.0592, lng: -69.7361, aliases: ['la cruz de taratara', 'taratara', 'pecaya'] },
  { id: 'union', nombre: 'Unión', capital: 'Santa Cruz de Bucaral', eje: 'Eje La Sierra', lat: 10.8317, lng: -69.2775, aliases: ['santa cruz de bucaral', 'bucaral', 'el charal', 'municipio union'] },
];

const ALLOWED_AXES = new Set([
  'Todos',
  'Eje Central',
  'Eje Península',
  'Eje Oriental',
  'Eje Occidental',
  'Eje La Sierra',
]);

export type OsintSourceChannel =
  | 'prensa'
  | 'instagram'
  | 'facebook'
  | 'x'
  | 'tiktok'
  | 'youtube'
  | 'telegram';

const SOCIAL_CHANNELS: ReadonlyArray<{
  channel: Exclude<OsintSourceChannel, 'prensa'>;
  site: string;
  label: string;
}> = [
  { channel: 'instagram', site: 'instagram.com', label: 'INSTAGRAM · FALCÓN' },
  { channel: 'x', site: 'x.com', label: 'X (TWITTER) · FALCÓN' },
  { channel: 'facebook', site: 'facebook.com', label: 'FACEBOOK · FALCÓN' },
  { channel: 'youtube', site: 'youtube.com', label: 'YOUTUBE · FALCÓN' },
  { channel: 'tiktok', site: 'tiktok.com', label: 'TIKTOK · FALCÓN' },
  { channel: 'telegram', site: 't.me', label: 'TELEGRAM · FALCÓN' },
];

const FEATURED_INSTAGRAM_ACCOUNTS: ReadonlyArray<{
  id: 'gerardo_moron' | 'notivelita';
  handle: string;
  label: string;
  profileUrl: string;
  queryTerms: string;
  credibility: number;
}> = [
  {
    id: 'gerardo_moron',
    handle: '@version_moron_gerardo',
    label: 'INSTAGRAM · @version_moron_gerardo',
    profileUrl: 'https://www.instagram.com/version_moron_gerardo/',
    queryTerms: '("version_moron_gerardo" OR "gerardomoron" OR "Gerardo Morón" OR "Versión Morón")',
    credibility: 86,
  },
  {
    id: 'notivelita',
    handle: '@notivelita',
    label: 'INSTAGRAM · @notivelita',
    profileUrl: 'https://www.instagram.com/notivelita/',
    queryTerms: '("notivelita" OR "NotiVelita" OR "Noti Velita")',
    credibility: 84,
  },
];

const ALLOWED_CATEGORIES = new Set([
  'todos',
  'alertas',
  'redes',
  'instagram',
  'gerardo_moron',
  'notivelita',
  'facebook',
  'x',
  'tiktok',
  'youtube',
  'telegram',
  'seguridad',
  'inteligencia',
  'vialidad',
  'servicios',
  'clima',
]);

const SOURCE_CREDIBILITY: Array<{ pattern: RegExp; score: number }> = [
  { pattern: /notifalc[oó]n|nuevo d[ií]a|la ma[nñ]ana|cactus24/i, score: 88 },
  { pattern: /uni[oó]n radio|el pitazo|efecto cocuyo|el nacional|el universal|tal cual|cr[oó]nica uno/i, score: 86 },
  { pattern: /[uú]ltimas noticias|globovisi[oó]n|vpitv|ntn24|caraota|runrunes|2001|vtv|avn/i, score: 82 },
  { pattern: /polifalc[oó]n|cicpc|protecci[oó]n civil|inamet|gobernaci[oó]n|ven\s?911|ssc|bomberos|zodi/i, score: 94 },
  { pattern: /instagram|facebook|x \(twitter\)|tiktok|youtube|telegram/i, score: 74 },
];

function normalizeText(raw: string): string {
  return raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_m, code) => {
      const n = Number(code);
      return Number.isFinite(n) && n > 0 && n < 65535 ? String.fromCharCode(n) : '';
    })
    .replace(/\s+/g, ' ')
    .trim();
}

function sanitizeHttpUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return undefined;
  }
  return undefined;
}

function clampString(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/\s+/g, ' ').trim().slice(0, maxLen);
}

function formatRelativeTimeEs(ms: number): string {
  if (!Number.isFinite(ms)) return 'Reciente';
  const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (diffSec < 60) return 'ahora mismo';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `hace ${diffMin} min`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `hace ${diffHr} ${diffHr === 1 ? 'hora' : 'horas'}`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays <= 30) return `hace ${diffDays} ${diffDays === 1 ? 'día' : 'días'}`;
  return new Date(ms).toLocaleDateString('es-VE', { day: '2-digit', month: 'short' });
}

function isSocialProfileStub(headline: string): boolean {
  const trimmed = headline.trim();
  const norm = normalizeText(trimmed);
  if (trimmed.length < 36) return true;
  if (/\(@[a-z0-9_.]+\)\s*(?:[·|•-].*)?$/i.test(trimmed) && trimmed.length < 110) return true;
  if (/^(telegram:\s*contact|view\s+@|join\s+channel)/i.test(trimmed)) return true;
  if (/telegram messenger$/i.test(trimmed) && trimmed.length < 70) return true;
  // Filter out routine social greetings & ads that are not news/events
  if (
    /^(buenos dias|buenas noches|feliz (lunes|martes|miercoles|jueves|viernes|sabado|domingo|inicio de semana|dia|fin de semana)|bendecido (lunes|martes|miercoles|jueves|viernes|sabado|domingo|inicio|dia))/.test(
      norm
    )
  ) {
    return true;
  }
  if (/(#publicidad|#buenosdias|#felizdomingo|#felizviernes|ven y disfruta en compania)/.test(norm)) {
    return true;
  }
  return false;
}

function isTrulyFalconRelated(text: string): boolean {
  const norm = normalizeText(text);
  const choirNoise =
    /\bcoro\s+(infantil|juvenil|polifonico|sinfonico|gospel|municipal|regional|de ninos|de voces|universitario)\b/.test(
      norm
    );
  const foreignOrIdiomNoise =
    /\b(maximiliano falcon|colo colo|joseph gonzalez falcon|puerto rico|republica dominicana|ford falcon|millennium falcon|falcon heavy|spacex|vista en un punto fijo|mirar un punto fijo|en un punto fijo|hacia un punto fijo|fijar la vista|chiclayo|peru)\b/.test(
      norm
    );
  const strongFalconAnchor =
    /\b(estado falcon|#falcon|falconiano|falconiana|capital falconiana|polifalcon|notifalcon|zodi falcon|hidrofalcon|bomberos de falcon|bomberos del estado falcon|punto fijo|paraguana|tucacas|chichiriviche|morrocoy|cumarebo|la vela|santa ana de coro|carirubana|los taques|amuay|cardon|dabajuro|churuguara|capatarida|mauroa|urumaco|yaracal|mirimire|adicora|puerto cumarebo|medanos de coro|moron-coro|falcon-zulia|las velitas|la velita|peninsula de paraguana|avenida manaure|av manaure|van grieken|wilfredo medina|puerta maraven|guzman guillermo|el jebe|cruz verde|san jose de coro)\b/.test(
      norm
    );
  if (foreignOrIdiomNoise) {
    // Only allow if another explicit Falcón anchor (not just "punto fijo") is present
    const nonPuntoFijoAnchor =
      /\b(estado falcon|#falcon|polifalcon|notifalcon|zodi falcon|hidrofalcon|paraguana|tucacas|chichiriviche|morrocoy|cumarebo|santa ana de coro|carirubana|dabajuro|churuguara)\b/.test(
        norm
      );
    if (!nonPuntoFijoAnchor) return false;
  }
  if (strongFalconAnchor) return true;
  if (choirNoise) return false;
  if (
    /\b(falcon)\b/.test(norm) &&
    /\b(venezuela|coro|venezolano|gobernacion|municipio|alcaldia|cicpc|gnb|proteccion civil|bomberos)\b/.test(
      norm
    )
  ) {
    return true;
  }
  if (
    /\b(en coro|de coro|ciudad de coro|carcel de coro|aeropuerto de coro|hospital de coro|coro,)\b/.test(
      norm
    )
  ) {
    return true;
  }
  return false;
}

function resolveFalconMunicipality(text: string) {
  const norm = normalizeText(text);
  let bestMatch: (typeof FALCON_MUNICIPALITIES)[number] | null = null;
  let bestLen = 0;

  for (const m of FALCON_MUNICIPALITIES) {
    for (const alias of m.aliases) {
      if (alias.length > bestLen && norm.includes(alias)) {
        bestMatch = m;
        bestLen = alias.length;
      }
    }
    const mName = normalizeText(m.nombre);
    if (
      mName.length > 4 &&
      mName.length > bestLen &&
      mName !== 'falcon' &&
      mName !== 'sucre' &&
      mName !== 'bolivar' &&
      mName !== 'union' &&
      norm.includes(mName)
    ) {
      bestMatch = m;
      bestLen = mName.length;
    }
  }
  return bestMatch ?? FALCON_MUNICIPALITIES[0];
}

function classifyNewsItem(text: string): {
  category: 'seguridad' | 'inteligencia' | 'vialidad' | 'servicios' | 'clima';
  severity: 'critica' | 'alta' | 'media' | 'baja';
  isAlert: boolean;
} {
  const norm = normalizeText(text);

  const isCritical =
    /\b(asesin|homicid|sicariat|enfrentamiento|tiroteo|explosion|incendio|colapso|fallecid|muerto|muerte|secuestr|alerta roja|emergencia|deslizamiento|inundacion|derrumbe|tranca total|cerraron el paso|motin|fuga|terremoto|sismo fuerte)\b/.test(
      norm
    );
  const isHigh =
    /\b(detenid|aprehendid|incaut|droga|banda|gedo|extorsion|robo|hurto|accidente|volcamiento|colision|arrollado|protesta|manifestacion|cierre vial|apagon|sin agua|falla electrica|tormenta|lluvias fuertes|oleaje|proteccion civil|polifalcon|cicpc|gnb|conas|ven 911|bomberos)\b/.test(
      norm
    );

  let category: 'seguridad' | 'inteligencia' | 'vialidad' | 'servicios' | 'clima' = 'seguridad';
  if (
    /\b(lluvia|tormenta|oleaje|inundacion|vaguada|clima|inamet|playa|costa|morrocoy|adicora|deslizamiento|proteccion civil|rio|desbordamiento|incendio de vegetacion|temblor|terremoto|sismo)\b/.test(
      norm
    )
  ) {
    category = 'clima';
  } else if (
    /\b(accidente|colision|volcamiento|choque|carretera|autopista|troncal|moron-coro|falcon-zulia|coro-punto fijo|transito|vialidad|vial|motorizado|arrollado|puente|cerraron el paso)\b/.test(
      norm
    )
  ) {
    category = 'vialidad';
  } else if (
    /\b(agua|hidrofalcon|hidroven|electric|corpoelec|apagon|gas|combustible|gasolina|refineria|cardon|amuay|crp|telecomunic|cantv|protesta|servicio|hospital|salud|saneamiento)\b/.test(
      norm
    )
  ) {
    category = 'servicios';
  } else if (
    /\b(banda|gedo|narcotraf|droga|incaut|contrabando|cicpc|conas|dgcim|sebin|inteligencia|operativo|desmantel|solicitado|trata|extorsion|zodi)\b/.test(
      norm
    )
  ) {
    category = 'inteligencia';
  }

  const severity: 'critica' | 'alta' | 'media' | 'baja' = isCritical
    ? 'critica'
    : isHigh
      ? 'alta'
      : 'media';

  return {
    category,
    severity,
    isAlert: isCritical || isHigh,
  };
}

function scoreSourceCredibility(
  sourceChannel: OsintSourceChannel,
  sourceName: string,
  fullContext = '',
  sourceAccount?: string
): number {
  if (sourceAccount) {
    const featured = FEATURED_INSTAGRAM_ACCOUNTS.find((a) => a.id === sourceAccount);
    if (featured) return featured.credibility;
  }
  if (sourceChannel !== 'prensa') {
    if (
      /\b(polifalc[oó]n|bomberos|protecci[oó]n civil|cicpc|zodi|gnb|ven\s?911|notifalc[oó]n|nuevo d[ií]a|vtv|uni[oó]n radio|el pitazo)\b/i.test(
        fullContext
      )
    ) {
      return 84;
    }
    return 74;
  }
  for (const rule of SOURCE_CREDIBILITY) {
    if (rule.pattern.test(sourceName)) return rule.score;
  }
  return 76;
}

interface ParsedRssItem {
  headline: string;
  summary: string;
  sourceName: string;
  sourceUrl?: string;
  sourceChannel: OsintSourceChannel;
  sourceAccount?: string;
  timestampMs: number;
}

interface ClusteredStoryItem extends ParsedRssItem {
  viralCount: number;
  relatedSources: string[];
  muniId: string;
}

const STORY_STOPWORDS = new Set([
  'para', 'sobre', 'entre', 'desde', 'hasta', 'contra', 'durante', 'tras', 'esta', 'este',
  'estos', 'estas', 'como', 'pero', 'porque', 'donde', 'cuando', 'quien', 'quienes', 'todos',
  'todas', 'todo', 'toda', 'nuevo', 'nueva', 'nuevos', 'nuevas', 'hace', 'horas', 'hora',
  'dias', 'ayer', 'noche', 'tarde', 'manana', 'domingo', 'lunes', 'martes', 'miercoles',
  'jueves', 'viernes', 'sabado', 'anos', 'meses', 'estado', 'falcon', 'venezuela', 'municipio',
  'sector', 'ciudad', 'reportan', 'informan', 'informa', 'denuncia', 'denuncio', 'senalan',
  'traves', 'segun', 'parte', 'medio', 'medios', 'notivelita', 'repost', 'with', 'noticiasahora',
  'ultima', 'atencion', 'desarrollo', 'habitantes', 'personas', 'funcionarios', 'autoridades',
  'nacional', 'regional', 'local', 'falconiano', 'falconiana', 'capital', 'gobernacion',
  'mantiene', 'mantienen', 'ejecuta', 'ejecutan', 'despliega', 'respaldo', 'gobernador',
  'coro', 'punto', 'fijo', 'instagram', 'facebook', 'youtube', 'tiktok', 'telegram', 'https',
]);

function canonicalizeStoryToken(rawWord: string): string {
  if (/^(fallec|muert|muer|homicidi|asesin|ultim|occis)/.test(rawWord)) return 'muerte';
  if (/^(reclus|preso|privad|carcel|penitenci)/.test(rawWord)) return 'carcel';
  if (/^(incendi|conat|llamas|fuego)/.test(rawWord)) return 'incendio';
  if (/^(tranc|cierr|cerrad|cerrar|bloque)/.test(rawWord)) return 'tranca';
  if (/^(protest|manifest|exig)/.test(rawWord)) return 'protesta';
  if (/^(choqu|colision|acciden|volcami|arroll|desliz)/.test(rawWord)) return 'accidente';
  if (/^(saneam|servid|cloac|alcantarill)/.test(rawWord)) return 'saneamiento';
  if (/^(deten|aprehen|captur)/.test(rawWord)) return 'detenido';
  if (/^(tirot|dispar|tiros|armad|atentad)/.test(rawWord)) return 'tiroteo';
  if (/^(motoriz|motocicl|moto)/.test(rawWord)) return 'moto';
  if (/^(trabajad|jubilad|sindicat)/.test(rawWord)) return 'trabajadores';
  if (/^(electric|corpoel)/.test(rawWord)) return 'corpoelec';
  if (/^(hidroven|hidrofalc|acueduct|aduccion)/.test(rawWord)) return 'hidroven';
  if (rawWord.length > 7) return rawWord.slice(0, 7);
  return rawWord;
}

function cleanSocialHeadline(raw: string): string {
  return raw
    .replace(/^#?repost\s+@[\w.]+\s+with\s+@[\w.]+[•·:\-\s]*/i, '')
    .replace(/^\|?[•·▪📌🚨🔥🟡🔴🌐🚒⚠️]+\s*/u, '')
    .replace(/^#\d{1,2}[a-z]{3}\s*\|\s*/i, '')
    .replace(/^#noticiasahora\s*\|\s*/i, '')
    .replace(/\s+https?:\/\/\S+$/i, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractStorySignature(headline: string, summary: string): {
  cleanNorm: string;
  tokens: Set<string>;
} {
  const cleaned = cleanSocialHeadline(headline);
  const cleanNorm = normalizeText(cleaned).replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
  const combinedNorm = normalizeText(`${cleaned} ${summary.slice(0, 120)}`)
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/@[a-z0-9_.]+/g, ' ')
    .replace(/[^a-z0-9\s]/g, ' ');
  const tokens = new Set<string>();
  for (const word of combinedNorm.split(/\s+/)) {
    if (word.length < 4 || /^\d+$/.test(word) || STORY_STOPWORDS.has(word)) continue;
    const canon = canonicalizeStoryToken(word);
    if (canon.length >= 4 && !STORY_STOPWORDS.has(canon)) {
      tokens.add(canon);
    }
  }
  return { cleanNorm, tokens };
}

function areSameNewsStory(
  a: { muniId: string; timestampMs: number; cleanNorm: string; tokens: Set<string> },
  b: { muniId: string; timestampMs: number; cleanNorm: string; tokens: Set<string> }
): boolean {
  // Stories more than 48h apart are distinct updates
  if (Math.abs(a.timestampMs - b.timestampMs) > 48 * 3600_000) return false;

  // Prefix / substring match after stripping #Repost and emoji prefixes
  const aPrefix = a.cleanNorm.slice(0, 42);
  const bPrefix = b.cleanNorm.slice(0, 42);
  if (aPrefix.length >= 24 && bPrefix.length >= 24) {
    if (aPrefix === bPrefix || a.cleanNorm.includes(bPrefix) || b.cleanNorm.includes(aPrefix)) {
      return true;
    }
  }

  let overlap = 0;
  for (const tok of a.tokens) {
    if (b.tokens.has(tok)) overlap++;
  }
  if (overlap < 2) return false;

  const sameOrDefaultMuni =
    a.muniId === b.muniId || a.muniId === 'miranda' || b.muniId === 'miranda';
  if (!sameOrDefaultMuni && overlap < 3) return false;

  const minSize = Math.max(1, Math.min(a.tokens.size, b.tokens.size));
  const containment = overlap / minSize;

  // Same municipality with 2+ key overlapping terms & solid containment (e.g. {incendio, manaure}, {carcel, muerte}, {hidroven, saneamiento}, {refugio, urumaco})
  if (sameOrDefaultMuni && overlap >= 2 && containment >= 0.34) return true;
  if (overlap >= 3 && containment >= 0.28) return true;
  return false;
}

function clusterAndPickMostViral(items: ParsedRssItem[]): ClusteredStoryItem[] {
  const annotated = items.map((item) => {
    const fullContext = `${item.headline} ${item.summary}`;
    const muni = resolveFalconMunicipality(fullContext);
    const sig = extractStorySignature(item.headline, item.summary);
    return {
      item,
      muniId: muni.id,
      cleanNorm: sig.cleanNorm,
      tokens: sig.tokens,
    };
  });

  const clusters: Array<typeof annotated> = [];
  for (const entry of annotated) {
    let matchedCluster: (typeof annotated) | null = null;
    for (const cluster of clusters) {
      // Compare against the cluster seed AND up to 2 peers so transitive reposts merge cleanly
      const matches = cluster
        .slice(0, 3)
        .some((peer) =>
          areSameNewsStory(
            {
              muniId: entry.muniId,
              timestampMs: entry.item.timestampMs,
              cleanNorm: entry.cleanNorm,
              tokens: entry.tokens,
            },
            {
              muniId: peer.muniId,
              timestampMs: peer.item.timestampMs,
              cleanNorm: peer.cleanNorm,
              tokens: peer.tokens,
            }
          )
        );
      if (matches) {
        matchedCluster = cluster;
        break;
      }
    }
    if (matchedCluster) {
      matchedCluster.push(entry);
    } else {
      clusters.push([entry]);
    }
  }

  return clusters.map((cluster) => {
    const newestMs = Math.max(...cluster.map((c) => c.item.timestampMs));
    const oldestMs = Math.min(...cluster.map((c) => c.item.timestampMs));
    const spanMs = Math.max(1, newestMs - oldestMs);

    // Pick the cleanest, highest-credibility, freshest representative for this viral story
    let winner = cluster[0];
    let bestScore = -Infinity;
    for (const entry of cluster) {
      const it = entry.item;
      const isRepost = /^#?repost\b/i.test(it.headline.trim());
      const hasTruncatedUrl = /https?:\/\/t\.co/i.test(it.headline);
      const cred = scoreSourceCredibility(
        it.sourceChannel,
        it.sourceName,
        `${it.headline} ${it.summary}`,
        it.sourceAccount
      );
      const recencyBonus = ((it.timestampMs - oldestMs) / spanMs) * 12;
      const featuredBonus = it.sourceAccount ? 10 : it.sourceChannel === 'prensa' ? 6 : 2;
      const lengthBonus = it.headline.length >= 45 && it.headline.length <= 145 ? 8 : 0;
      const score =
        cred * 0.65 +
        recencyBonus +
        featuredBonus +
        lengthBonus -
        (isRepost ? 35 : 0) -
        (hasTruncatedUrl ? 8 : 0);
      if (score > bestScore) {
        bestScore = score;
        winner = entry;
      }
    }

    const distinctSources = Array.from(
      new Set(
        cluster
          .map((c) => c.item.sourceName)
          .filter((name) => name && name !== winner.item.sourceName)
      )
    ).slice(0, 4);

    // Prefer the most specific non-default municipality found inside the cluster
    const specificMuniEntry = cluster.find((c) => c.muniId !== 'miranda') ?? winner;

    const cleanedWinnerHeadline = cleanSocialHeadline(winner.item.headline) || winner.item.headline;
    return {
      ...winner.item,
      headline: cleanedWinnerHeadline.slice(0, 160),
      timestampMs: newestMs,
      viralCount: cluster.length,
      relatedSources: distinctSources,
      muniId: specificMuniEntry.muniId,
    };
  });
}

function parseRssXml(
  xml: string,
  defaults: {
    fallbackSource: string;
    sourceChannel: OsintSourceChannel;
    sourceAccount?: string;
    stripGoogleDash?: boolean;
  }
): ParsedRssItem[] {
  const results: ParsedRssItem[] = [];
  const itemMatches = xml.matchAll(/<item>([\s\S]*?)<\/item>/gi);
  for (const match of itemMatches) {
    const block = match[1] || '';
    const rawTitle = block.match(/<title>([\s\S]*?)<\/title>/i)?.[1] || '';
    const rawLink = block.match(/<link>([\s\S]*?)<\/link>/i)?.[1] || '';
    const rawPubDate = block.match(/<pubDate>([\s\S]*?)<\/pubDate>/i)?.[1] || '';
    const rawSource = block.match(/<source[^>]*>([\s\S]*?)<\/source>/i)?.[1] || '';
    const rawDesc = block.match(/<description>([\s\S]*?)<\/description>/i)?.[1] || '';

    const fullTitle = decodeHtmlEntities(rawTitle);
    const sourceFromTag = decodeHtmlEntities(rawSource);
    let headline = fullTitle;
    let sourceName = sourceFromTag || defaults.fallbackSource;

    if (defaults.stripGoogleDash !== false) {
      const dashIdx = fullTitle.lastIndexOf(' - ');
      if (dashIdx > 15) {
        headline = fullTitle.slice(0, dashIdx).trim();
        if (!sourceFromTag) {
          sourceName = fullTitle.slice(dashIdx + 3).trim() || sourceName;
        }
      }
    }

    if (defaults.sourceChannel !== 'prensa') {
      sourceName = defaults.fallbackSource;
      if (isSocialProfileStub(headline)) continue;
    }

    const cleanDesc = decodeHtmlEntities(rawDesc);
    const summary =
      cleanDesc &&
      normalizeText(cleanDesc) !== normalizeText(fullTitle) &&
      normalizeText(cleanDesc) !== normalizeText(headline)
        ? cleanDesc.slice(0, 220)
        : '';

    const parsedTime = Date.parse(rawPubDate.trim());
    const timestampMs = Number.isFinite(parsedTime) ? parsedTime : Date.now();
    const sourceUrl = sanitizeHttpUrl(decodeHtmlEntities(rawLink));

    if (headline.length >= 14) {
      results.push({
        headline: headline.slice(0, 160),
        summary,
        sourceName: sourceName.slice(0, 50),
        sourceUrl,
        sourceChannel: defaults.sourceChannel,
        sourceAccount: defaults.sourceAccount,
        timestampMs,
      });
    }
  }
  return results;
}

function buildAxisClause(axis: string): string {
  return axis === 'Eje Central'
    ? '("Santa Ana de Coro" OR "La Vela de Coro" OR Cumarebo OR Tocópero OR "Estado Falcón")'
    : axis === 'Eje Península'
      ? '("Punto Fijo" OR Paraguaná OR Carirubana OR "Los Taques" OR Amuay OR Cardón OR Adícora)'
      : axis === 'Eje Oriental'
        ? '(Tucacas OR Chichiriviche OR Morrocoy OR "San Juan de los Cayos" OR Yaracal OR Mirimire OR Píritu Falcón)'
        : axis === 'Eje Occidental'
          ? '(Dabajuro OR Capatárida OR Buchivacoa OR "Mene de Mauroa" OR Urumaco OR Pedregal Falcón)'
          : axis === 'Eje La Sierra'
            ? '(Churuguara OR Cabure OR "Sierra de Falcón" OR Curimagua OR "Santa Cruz de Bucaral" OR "Estado Falcón")'
            : '("Estado Falcón" OR "Punto Fijo" OR Paraguaná OR Polifalcón OR Tucacas OR Chichiriviche OR Cumarebo OR "La Vela de Coro" OR "Santa Ana de Coro" OR NotiFalcón)';
}

function buildCategoryClause(category: string): string {
  return category === 'seguridad'
    ? ' (Polifalcón OR seguridad OR detenido OR suceso OR policía OR CICPC OR bomberos)'
    : category === 'inteligencia'
      ? ' (CICPC OR GNB OR operativo OR incautación OR banda OR droga OR ZODI)'
      : category === 'vialidad'
        ? ' (accidente OR tránsito OR carretera OR Morón-Coro OR Falcón-Zulia OR vialidad OR tranca)'
        : category === 'servicios'
          ? ' (agua OR Hidrofalcón OR electricidad OR Corpoelec OR gas OR combustible OR protesta)'
          : category === 'clima'
            ? ' (lluvias OR clima OR Protección Civil OR inundación OR oleaje OR Morrocoy OR incendio)'
            : category === 'alertas'
              ? ' (alerta OR emergencia OR accidente OR incendio OR Polifalcón OR Protección Civil OR bomberos)'
              : '';
}

function buildFalconRssQuery(
  axis: string,
  category: string,
  customQuery: string,
  whenClause = 'when:2d'
): string {
  const axisClause = buildAxisClause(axis);
  const catClause = buildCategoryClause(category);
  const userClause = customQuery ? ` ${customQuery}` : '';
  return `${axisClause}${catClause}${userClause} ${whenClause} -"Coro Infantil" -"coro polifónico" -"coro sinfónico"`;
}

function buildFalconSocialRssQuery(
  site: string,
  axis: string,
  category: string,
  customQuery: string,
  whenClause = 'when:2d'
): string {
  const axisClause = buildAxisClause(axis);
  const catClause =
    buildCategoryClause(category) ||
    ' (noticia OR suceso OR alerta OR detenido OR accidente OR incendio OR operativo OR Polifalcón OR bomberos OR CICPC OR denuncia OR emergencia OR lluvias OR agua OR electricidad OR ZODI OR "Protección Civil")';
  const userClause = customQuery ? ` ${customQuery}` : '';
  return `site:${site} ${axisClause}${catClause}${userClause} ${whenClause} -"Coro Infantil" -"Colo Colo"`;
}

async function fetchXmlWithTimeout(url: string, timeoutMs = 6500): Promise<string> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const resp = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; SSCFalconMonitor/1.0)',
        Accept: 'application/rss+xml, application/xml, text/xml',
      },
    });
    if (!resp.ok) {
      throw new Error(`HTTP ${resp.status}`);
    }
    return await resp.text();
  } finally {
    clearTimeout(timeoutId);
  }
}

function extractJsonPayload(rawText: string): unknown {
  const text = rawText.trim();
  const fencedMatch = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fencedMatch ? fencedMatch[1].trim() : text;
  try {
    return JSON.parse(candidate);
  } catch {
    const firstBrace = candidate.indexOf('{');
    const lastBrace = candidate.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      try {
        return JSON.parse(candidate.slice(firstBrace, lastBrace + 1));
      } catch {
        return null;
      }
    }
    return null;
  }
}

function isQuotaError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  return /429|RESOURCE_EXHAUSTED|quota|rate.?limit/i.test(msg);
}

export interface VerifiedUser {
  uid: string;
  email: string;
}

const tokenCache = new Map<string, { user: VerifiedUser; expiresAt: number }>();

export async function verifyFirebaseBearerToken(
  authHeader?: string | string[]
): Promise<{ ok: true; user: VerifiedUser } | { ok: false; status: number; error: string }> {
  const raw = Array.isArray(authHeader) ? authHeader[0] : authHeader || '';
  const match = raw.match(/^Bearer\s+(.+)$/i);
  const idToken = match?.[1]?.trim();
  if (!idToken) {
    return {
      ok: false,
      status: 401,
      error: 'Sesión requerida para consultar el Monitor Situacional Falcón.',
    };
  }
  if (!FIREBASE_WEB_API_KEY) {
    return {
      ok: false,
      status: 500,
      error: 'Configuración de autenticación Firebase incompleta en el servidor.',
    };
  }

  const cached = tokenCache.get(idToken);
  if (cached && cached.expiresAt > Date.now()) {
    return { ok: true, user: cached.user };
  }

  try {
    const resp = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(FIREBASE_WEB_API_KEY)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );
    if (!resp.ok) {
      return {
        ok: false,
        status: 401,
        error: 'Token de sesión inválido o expirado. Vuelve a iniciar sesión.',
      };
    }
    const data = (await resp.json()) as {
      users?: Array<{ localId?: string; email?: string; disabled?: boolean }>;
    };
    const u = data.users?.[0];
    if (!u || !u.localId || u.disabled) {
      return {
        ok: false,
        status: 401,
        error: 'Token de sesión inválido o expirado. Vuelve a iniciar sesión.',
      };
    }
    const verified: VerifiedUser = {
      uid: u.localId,
      email: (u.email || '').toLowerCase(),
    };
    tokenCache.set(idToken, { user: verified, expiresAt: Date.now() + 60_000 });
    return { ok: true, user: verified };
  } catch {
    return {
      ok: false,
      status: 401,
      error: 'No se pudo validar la sesión activa. Intenta nuevamente.',
    };
  }
}

interface CachedFeed {
  payload: Record<string, unknown>;
  expiresAt: number;
}
const feedCache = new Map<string, CachedFeed>();

const SOCIAL_CHANNEL_DISPLAY: Record<Exclude<OsintSourceChannel, 'prensa'>, string> = {
  instagram: 'Instagram',
  x: 'X (Twitter)',
  facebook: 'Facebook',
  youtube: 'YouTube',
  tiktok: 'TikTok',
  telegram: 'Telegram',
};

export async function getFalconFeedPayload(
  body: Record<string, unknown>
): Promise<{ status: number; body: Record<string, unknown> }> {
  const rawAxis = clampString(body?.axis, 40) || 'Todos';
  const axis = ALLOWED_AXES.has(rawAxis) ? rawAxis : 'Todos';
  const rawCategory = clampString(body?.category, 30).toLowerCase() || 'todos';
  const category = ALLOWED_CATEGORIES.has(rawCategory) ? rawCategory : 'todos';
  const searchQuery = clampString(body?.query, 80);
  const forceRefresh = body?.forceRefresh === true;

  // Strict freshness window: 24h, 48h (default), or 168h (7d max — NEVER stale months-old articles)
  const rawHours = Number(body?.maxAgeHours);
  const maxAgeHours =
    rawHours === 24 || rawHours === 48 || rawHours === 168 ? rawHours : 48;
  const whenClause =
    maxAgeHours <= 24 ? 'when:1d' : maxAgeHours <= 48 ? 'when:2d' : 'when:7d';
  const cutoffMs = Date.now() - maxAgeHours * 3600_000;

  const cacheKey = `${axis}::${category}::${maxAgeHours}::${searchQuery.toLowerCase()}`;
  const existing = feedCache.get(cacheKey);
  if (!forceRefresh && existing && existing.expiresAt > Date.now()) {
    return { status: 200, body: existing.payload };
  }

  try {
    const tasks: Array<Promise<ParsedRssItem[]>> = [];
    const singleFeaturedIg = FEATURED_INSTAGRAM_ACCOUNTS.find((a) => a.id === category);
    const singleSocialFilter = SOCIAL_CHANNELS.find((s) => s.channel === category);
    const isSocialOnlyMode =
      category === 'redes' || Boolean(singleSocialFilter) || Boolean(singleFeaturedIg);

    // 1a. Featured Falcón Instagram accounts (@version_moron_gerardo · Gerardo Morón, @notivelita · NotiVelita)
    const shouldQueryFeaturedIg =
      Boolean(singleFeaturedIg) ||
      !singleSocialFilter ||
      singleSocialFilter.channel === 'instagram';
    if (shouldQueryFeaturedIg) {
      const targetAccounts = singleFeaturedIg
        ? [singleFeaturedIg]
        : FEATURED_INSTAGRAM_ACCOUNTS;
      const userClause = searchQuery ? ` ${searchQuery}` : '';
      for (const acct of targetAccounts) {
        const acctQuery = `site:instagram.com ${acct.queryTerms}${userClause} ${whenClause}`;
        const acctUrl = `https://news.google.com/rss/search?q=${encodeURIComponent(acctQuery)}&hl=es-419&gl=VE&ceid=VE:es-419`;
        tasks.push(
          fetchXmlWithTimeout(acctUrl, 6500).then((xml) =>
            parseRssXml(xml, {
              fallbackSource: acct.label,
              sourceChannel: 'instagram',
              sourceAccount: acct.id,
              stripGoogleDash: true,
            })
          )
        );
      }
    }

    // 1b. Public social media networks filtered strictly to Estado Falcón & fresh time window
    // Keep simultaneous Google News RSS calls compact (<=5) to prevent upstream 503 burst throttling
    if (!singleFeaturedIg) {
      if (singleSocialFilter) {
        const socialQuery = buildFalconSocialRssQuery(
          singleSocialFilter.site,
          axis,
          category,
          searchQuery,
          whenClause
        );
        const socialUrl = `https://news.google.com/rss/search?q=${encodeURIComponent(socialQuery)}&hl=es-419&gl=VE&ceid=VE:es-419`;
        tasks.push(
          fetchXmlWithTimeout(socialUrl, 6500).then((xml) =>
            parseRssXml(xml, {
              fallbackSource: singleSocialFilter.label,
              sourceChannel: singleSocialFilter.channel,
              stripGoogleDash: true,
            })
          )
        );
      } else {
        // Primary high-velocity Falcón social channels: Instagram & X
        const primarySocials = SOCIAL_CHANNELS.filter(
          (s) => s.channel === 'instagram' || s.channel === 'x'
        );
        for (const sc of primarySocials) {
          const socialQuery = buildFalconSocialRssQuery(
            sc.site,
            axis,
            category,
            searchQuery,
            whenClause
          );
          const socialUrl = `https://news.google.com/rss/search?q=${encodeURIComponent(socialQuery)}&hl=es-419&gl=VE&ceid=VE:es-419`;
          tasks.push(
            fetchXmlWithTimeout(socialUrl, 6500).then((xml) =>
              parseRssXml(xml, {
                fallbackSource: sc.label,
                sourceChannel: sc.channel,
                stripGoogleDash: true,
              })
            )
          );
        }

        // Combined secondary social networks: Facebook, YouTube, TikTok & Telegram (1 single call)
        const axisClause = buildAxisClause(axis);
        const catClause =
          buildCategoryClause(category) ||
          ' (noticia OR suceso OR alerta OR detenido OR accidente OR incendio OR operativo OR Polifalcón OR bomberos OR CICPC OR denuncia OR emergencia OR lluvias OR agua OR electricidad OR ZODI)';
        const userClause = searchQuery ? ` ${searchQuery}` : '';
        const combinedSocialQuery = `(site:facebook.com OR site:youtube.com OR site:tiktok.com OR site:t.me) ${axisClause}${catClause}${userClause} ${whenClause} -"Coro Infantil" -"Colo Colo"`;
        const combinedSocialUrl = `https://news.google.com/rss/search?q=${encodeURIComponent(combinedSocialQuery)}&hl=es-419&gl=VE&ceid=VE:es-419`;
        tasks.push(
          fetchXmlWithTimeout(combinedSocialUrl, 6500).then((xml) => {
            const rawItems = parseRssXml(xml, {
              fallbackSource: 'REDES · FALCÓN',
              sourceChannel: 'facebook',
              stripGoogleDash: false,
            });
            return rawItems
              .map((it) => {
                const lower = `${it.headline} ${it.sourceName}`.toLowerCase();
                let ch: Exclude<OsintSourceChannel, 'prensa'> = 'facebook';
                let label = 'FACEBOOK · FALCÓN';
                if (/youtube/.test(lower)) {
                  ch = 'youtube';
                  label = 'YOUTUBE · FALCÓN';
                } else if (/tiktok/.test(lower)) {
                  ch = 'tiktok';
                  label = 'TIKTOK · FALCÓN';
                } else if (/telegram|t\.me/.test(lower)) {
                  ch = 'telegram';
                  label = 'TELEGRAM · FALCÓN';
                }
                const dashIdx = it.headline.lastIndexOf(' - ');
                const cleanTitle =
                  dashIdx > 15 ? it.headline.slice(0, dashIdx).trim() : it.headline;
                return {
                  ...it,
                  headline: cleanTitle.slice(0, 160),
                  sourceChannel: ch,
                  sourceName: label,
                };
              })
              .filter((it) => !isSocialProfileStub(it.headline));
          })
        );
      }
    }

    if (!isSocialOnlyMode) {
      // 2. Windowed Falcón regional & national press RSS
      const rssQuery = buildFalconRssQuery(axis, category, searchQuery, whenClause);
      const primaryUrl = `https://news.google.com/rss/search?q=${encodeURIComponent(rssQuery)}&hl=es-419&gl=VE&ceid=VE:es-419`;
      tasks.push(
        fetchXmlWithTimeout(primaryUrl, 6500).then((xml) =>
          parseRssXml(xml, {
            fallbackSource: 'Prensa Regional Falcón',
            sourceChannel: 'prensa',
            stripGoogleDash: true,
          })
        )
      );

      // 3. Direct regional Falcón newsrooms (NotiFalcón, Nuevo Día, Cactus24, La Mañana — fastest local publishing)
      const regionalFeeds: Array<{ url: string; source: string }> = [
        { url: 'https://notifalcon.com/feed/', source: 'NotiFalcón' },
        { url: 'https://nuevodia.com.ve/feed/', source: 'Nuevo Día' },
        { url: 'https://cactus24.com.ve/feed/', source: 'Cactus24' },
        { url: 'https://lamananadigital.com/feed/', source: 'La Mañana Digital' },
      ];
      for (const rf of regionalFeeds) {
        tasks.push(
          fetchXmlWithTimeout(rf.url, 5500).then((xml) =>
            parseRssXml(xml, {
              fallbackSource: rf.source,
              sourceChannel: 'prensa',
              stripGoogleDash: false,
            })
          )
        );
      }
    }

    const settled = await Promise.allSettled(tasks);
    const allParsed: ParsedRssItem[] = [];
    for (const res of settled) {
      if (res.status === 'fulfilled') {
        allParsed.push(...res.value);
      }
    }

    if (allParsed.length === 0) {
      throw new Error('No se obtuvo respuesta de las fuentes RSS de Falcón en este momento.');
    }

    const nowMs = Date.now();
    const searchNorm = normalizeText(searchQuery);
    const filterByCutoff = (minTs: number) =>
      allParsed
        // Hard freshness cutoff: reject old/stale articles & invalid far-future timestamps
        .filter((it) => it.timestampMs >= minTs && it.timestampMs <= nowMs + 6 * 3600_000)
        // Strict Estado Falcón relevance on article text ONLY (never pass national wire stories just because sourceName says NotiFalcón)
        .filter((it) => isTrulyFalconRelated(`${it.headline} ${it.summary}`))
        .filter((it) => {
          if (!searchNorm) return true;
          return normalizeText(`${it.headline} ${it.summary} ${it.sourceName}`).includes(searchNorm);
        })
        .sort((a, b) => b.timestampMs - a.timestampMs);

    let eligibleAll = filterByCutoff(cutoffMs);
    // Graceful fallback: if strict 24h/48h window returned < 3 stories, include up to 7 days from already-fetched items
    if (eligibleAll.length < 3 && maxAgeHours < 168) {
      const fallback7d = filterByCutoff(nowMs - 168 * 3600_000);
      if (fallback7d.length > eligibleAll.length) {
        eligibleAll = fallback7d;
      }
    }

    // Deduplicate repeated stories across press & social networks into a single most-viral representative
    const clusteredAll = clusterAndPickMostViral(eligibleAll).sort(
      (a, b) => b.timestampMs - a.timestampMs
    );

    // Balance unique stories across featured Instagram accounts, social networks, and regional press (newest-first)
    let falconItems: ClusteredStoryItem[] = [];
    if (singleFeaturedIg) {
      falconItems = clusteredAll
        .filter((it) => it.sourceAccount === singleFeaturedIg.id)
        .slice(0, 20);
    } else if (singleSocialFilter) {
      falconItems = clusteredAll
        .filter((it) => it.sourceChannel === singleSocialFilter.channel)
        .slice(0, 24);
    } else if (category === 'redes') {
      const selected: ClusteredStoryItem[] = [];
      for (const acct of FEATURED_INSTAGRAM_ACCOUNTS) {
        selected.push(
          ...clusteredAll.filter((it) => it.sourceAccount === acct.id).slice(0, 6)
        );
      }
      for (const sc of SOCIAL_CHANNELS) {
        selected.push(
          ...clusteredAll
            .filter((it) => it.sourceChannel === sc.channel && !it.sourceAccount)
            .slice(0, 6)
        );
      }
      falconItems = selected.sort((a, b) => b.timestampMs - a.timestampMs).slice(0, 28);
    } else {
      const featuredSelected: ClusteredStoryItem[] = [];
      for (const acct of FEATURED_INSTAGRAM_ACCOUNTS) {
        featuredSelected.push(
          ...clusteredAll.filter((it) => it.sourceAccount === acct.id).slice(0, 6)
        );
      }
      const socialSelected: ClusteredStoryItem[] = [];
      for (const sc of SOCIAL_CHANNELS) {
        const cap = sc.channel === 'instagram' || sc.channel === 'x' ? 4 : 3;
        socialSelected.push(
          ...clusteredAll
            .filter((it) => it.sourceChannel === sc.channel && !it.sourceAccount)
            .slice(0, cap)
        );
      }
      const pressSelected = clusteredAll
        .filter((it) => it.sourceChannel === 'prensa')
        .slice(0, 16);
      falconItems = [...featuredSelected, ...socialSelected, ...pressSelected].sort(
        (a, b) => b.timestampMs - a.timestampMs
      );
    }

    const sourcesMap = new Map<string, { title: string; uri: string }>();
    const muniOffsetCount = new Map<string, number>();

    const normalizedItems = falconItems.map((it, idx) => {
      const fullContext = `${it.headline} ${it.summary}`;
      const muni =
        FALCON_MUNICIPALITIES.find((m) => m.id === it.muniId) ??
        resolveFalconMunicipality(fullContext);
      const cls = classifyNewsItem(fullContext);
      const credibility = scoreSourceCredibility(
        it.sourceChannel,
        it.sourceName,
        fullContext,
        it.sourceAccount
      );

      const corroboration: 'VERIFICADO' | 'MULTI-FUENTE' | 'UN SOLO MEDIO' =
        credibility >= 90
          ? 'VERIFICADO'
          : it.viralCount >= 2 || it.relatedSources.length > 0
            ? 'MULTI-FUENTE'
            : 'UN SOLO MEDIO';

      if (it.sourceUrl && !sourcesMap.has(it.sourceName)) {
        sourcesMap.set(it.sourceName, { title: it.sourceName, uri: it.sourceUrl });
      }

      // Golden-angle spiral offset per municipality so distinct stories never stack on the same pixel
      const localSlot = muniOffsetCount.get(muni.id) ?? 0;
      muniOffsetCount.set(muni.id, localSlot + 1);
      const radius = localSlot === 0 ? 0 : 0.011 * Math.sqrt(localSlot);
      const angle = localSlot * 2.3999632297; // golden angle in radians
      const jitterLat = Math.sin(angle) * radius;
      const jitterLng = Math.cos(angle) * radius;

      const socialLabel =
        it.sourceChannel !== 'prensa' ? SOCIAL_CHANNEL_DISPLAY[it.sourceChannel] : null;
      const featuredAcct = it.sourceAccount
        ? FEATURED_INSTAGRAM_ACCOUNTS.find((a) => a.id === it.sourceAccount)
        : undefined;

      return {
        id: `osint_${it.sourceAccount || it.sourceChannel}_${it.timestampMs}_${idx}`,
        origin: 'osint' as const,
        sourceChannel: it.sourceChannel,
        sourceAccount: it.sourceAccount,
        viralCount: it.viralCount,
        relatedSources: it.relatedSources,
        headline: it.headline,
        summary:
          it.summary ||
          (featuredAcct
            ? `Publicación de ${featuredAcct.handle} (Instagram) geolocalizada en ${muni.capital}, municipio ${muni.nombre} (${muni.eje}).`
            : socialLabel
              ? `Publicación pública de ${socialLabel} geolocalizada en ${muni.capital}, municipio ${muni.nombre} (${muni.eje}).`
              : `Reporte regional captado en ${muni.capital}, municipio ${muni.nombre} (${muni.eje}).`),
        sourceName: it.sourceName,
        sourceUrl: it.sourceUrl || featuredAcct?.profileUrl,
        credibility,
        corroboration,
        category: cls.category,
        severity: cls.severity,
        isAlert: cls.isAlert,
        municipio: muni.nombre,
        eje: muni.eje,
        sector: muni.capital,
        lat: Number((muni.lat + jitterLat).toFixed(5)),
        lng: Number((muni.lng + jitterLng).toFixed(5)),
        publishedLabel: formatRelativeTimeEs(it.timestampMs),
        timestampMs: it.timestampMs,
      };
    });

    // Always expose direct profile links to featured monitored Instagram accounts in verified sources
    for (const acct of FEATURED_INSTAGRAM_ACCOUNTS) {
      if (!sourcesMap.has(acct.handle)) {
        sourcesMap.set(acct.handle, { title: `IG ${acct.handle}`, uri: acct.profileUrl });
      }
    }

    // If upstream Google News momentarily throttled (e.g. HTTP 503) and we have a richer recent cache, preserve it
    const existingItems = Array.isArray(existing?.payload?.items)
      ? (existing.payload.items as unknown[])
      : [];
    if (
      normalizedItems.length < 6 &&
      existing &&
      existingItems.length > normalizedItems.length &&
      Date.now() - existing.expiresAt < 10 * 60_000
    ) {
      return { status: 200, body: existing.payload };
    }

    const payload: Record<string, unknown> = {
      items: normalizedItems,
      sources: Array.from(sourcesMap.values()).slice(0, 14),
      axis,
      category,
      maxAgeHours,
      updatedAt: new Date().toISOString(),
      scope: 'Estado Falcón, Venezuela',
    };

    // Fast 60-second TTL for near-real-time monitoring
    feedCache.set(cacheKey, { payload, expiresAt: Date.now() + 60_000 });
    return { status: 200, body: payload };
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Error consultando fuentes de noticias de Falcón.';
    return {
      status: 502,
      body: {
        error: `No se pudo actualizar el monitor de noticias de Falcón: ${message}`,
      },
    };
  }
}

export async function getFalconAnalystPayload(
  body: Record<string, unknown>
): Promise<{ status: number; body: Record<string, unknown> }> {
  const ai = await getGeminiClient();
  if (!ai) {
    return {
      status: 503,
      body: {
        error:
          'La clave GEMINI_API_KEY no está configurada en este servidor. Configúrala en las variables de entorno del hosting (por ejemplo Vercel o Settings > Secrets) para habilitar el Analista IA.',
      },
    };
  }

  const rawAxis = clampString(body?.axis, 40) || 'Todos';
  const axis = ALLOWED_AXES.has(rawAxis) ? rawAxis : 'Todos';
  const customQuestion = clampString(body?.question, 220);

  const ctx = (body?.operationalContext ?? {}) as Record<string, unknown>;
  const activeCommissions = Math.max(0, Math.min(999, Number(ctx.activeCommissions) || 0));
  const liveIncidents24h = Math.max(0, Math.min(9999, Number(ctx.liveIncidents24h) || 0));
  const criticalIncidents = Math.max(0, Math.min(999, Number(ctx.criticalIncidents) || 0));
  const publicOrderAlerts = Math.max(0, Math.min(999, Number(ctx.publicOrderAlerts) || 0));
  const activeGangZones = Math.max(0, Math.min(999, Number(ctx.activeGangZones) || 0));
  const droneFlights = Math.max(0, Math.min(999, Number(ctx.droneFlights) || 0));

  const recentIncidents = Array.isArray(ctx.recentIncidents)
    ? ctx.recentIncidents.slice(0, 12).map((inc: Record<string, unknown>) => ({
        titulo: clampString(inc?.titulo, 90),
        municipio: clampString(inc?.municipio, 40),
        severidad: clampString(inc?.severidad, 20),
        tipo: clampString(inc?.tipo, 40),
      }))
    : [];

  const recentNewsTitles = Array.isArray(ctx.recentNewsTitles)
    ? ctx.recentNewsTitles
        .slice(0, 14)
        .map((t: unknown) => clampString(t, 130))
        .filter(Boolean)
    : [];

  const todayIso = new Date().toISOString().slice(0, 10);

  const prompt = `Eres el "Analista Situacional IA" de la Secretaría de Seguridad Ciudadana del Estado Falcón (SSC Falcón / Polifalcón), Venezuela (fecha: ${todayIso}).
Genera un parte de inteligencia y síntesis de riesgos de hoy ESTRICTAMENTE limitado al Estado Falcón (${axis === 'Todos' ? 'los 5 Ejes: Eje Central, Eje Península, Eje Oriental, Eje Occidental y Eje La Sierra' : axis}) con base EXCLUSIVA en estos datos operativos en vivo y titulares reales de prensa regional falconiana:

DATOS OPERATIVOS SSC FALCÓN:
- Comisiones activas desplegadas: ${activeCommissions}
- Novedades últimas 24h: ${liveIncidents24h} (Críticas/Altas: ${criticalIncidents})
- Alertas de orden público / cierres viales: ${publicOrderAlerts}
- Zonas GEDO activas monitoreadas: ${activeGangZones}
- Patrullajes con Dron (VANT): ${droneFlights}
- Novedades recientes registradas: ${JSON.stringify(recentIncidents)}
- Titulares OSINT en vivo del Estado Falcón: ${JSON.stringify(recentNewsTitles)}
${customQuestion ? `\nPREGUNTA ESPECÍFICA DEL COMANDO: "${customQuestion}"` : ''}

Responde ÚNICAMENTE con un objeto JSON válido con esta estructura exacta:
{
  "threatLevel": "BAJO" | "MODERADO" | "ELEVADO" | "CRITICO",
  "headline": "Titular ejecutivo de la situación actual en Falcón (máx 110 caracteres)",
  "executiveSummary": "Síntesis clara y estratégica en 2 a 4 oraciones orientada a toma de decisiones del mando.",
  "axisAssessments": [
    {
      "eje": "Eje Central" | "Eje Península" | "Eje Oriental" | "Eje Occidental" | "Eje La Sierra",
      "status": "ESTABLE" | "VIGILANCIA" | "ALERTA",
      "summary": "Situación y foco principal en este eje (máx 170 caracteres)"
    }
  ],
  "keyRisks": [
    "Riesgo concreto 1 en Falcón",
    "Riesgo concreto 2 en Falcón",
    "Riesgo concreto 3 en Falcón"
  ],
  "recommendations": [
    "Acción táctica recomendada 1 para Polifalcón / OSC",
    "Acción táctica recomendada 2",
    "Acción táctica recomendada 3"
  ]
}`;

  const candidateModels = ['gemini-3.5-flash-lite', 'gemini-4-hydrogen'] as const;
  let lastError: unknown = null;

  for (const modelName of candidateModels) {
    try {
      const response = await ai.models.generateContent({
        model: modelName,
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
        },
      });

      const parsed = extractJsonPayload(response.text ?? '') as Record<string, unknown> | null;
      if (!parsed || typeof parsed !== 'object') {
        throw new Error('Formato de respuesta IA inválido.');
      }

      const rawThreat = clampString(parsed.threatLevel, 20).toUpperCase();
      const threatLevel =
        rawThreat === 'BAJO' ||
        rawThreat === 'MODERADO' ||
        rawThreat === 'ELEVADO' ||
        rawThreat === 'CRITICO'
          ? rawThreat
          : 'MODERADO';

      const axisAssessments = Array.isArray(parsed.axisAssessments)
        ? parsed.axisAssessments.slice(0, 5).map((a: Record<string, unknown>) => ({
            eje: clampString(a?.eje, 40) || 'Eje Central',
            status: a?.status === 'ALERTA' || a?.status === 'VIGILANCIA' ? a.status : 'ESTABLE',
            summary: clampString(a?.summary, 220),
          }))
        : [];

      const keyRisks = Array.isArray(parsed.keyRisks)
        ? parsed.keyRisks
            .slice(0, 6)
            .map((r: unknown) => clampString(r, 200))
            .filter(Boolean)
        : [];

      const recommendations = Array.isArray(parsed.recommendations)
        ? parsed.recommendations
            .slice(0, 6)
            .map((r: unknown) => clampString(r, 200))
            .filter(Boolean)
        : [];

      return {
        status: 200,
        body: {
          threatLevel,
          headline: clampString(parsed.headline, 140) || 'Síntesis Situacional Estado Falcón',
          executiveSummary: clampString(parsed.executiveSummary, 900),
          axisAssessments,
          keyRisks,
          recommendations,
          sources: [],
          axis,
          generatedAt: new Date().toISOString(),
        },
      };
    } catch (err) {
      lastError = err;
      continue;
    }
  }

  if (isQuotaError(lastError)) {
    return {
      status: 429,
      body: {
        error:
          'Cuota de la API de Gemini agotada en el plan actual (429 RESOURCE_EXHAUSTED). Para habilitar el Analista IA con mayor cuota, selecciona una clave de API con facturación activa en Settings > Secrets o en las variables de entorno de tu servidor. El mapa radar y el feed de noticias en vivo de Falcón siguen operando con normalidad.',
      },
    };
  }

  const message =
    lastError instanceof Error ? lastError.message : 'Error generando el análisis situacional IA.';
  return {
    status: 502,
    body: { error: `No se pudo generar el resumen IA: ${message}` },
  };
}
