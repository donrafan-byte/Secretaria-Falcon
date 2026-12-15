import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

// Load public Firebase Web API key from firebase-applet-config.json for server-side ID token verification
let firebaseWebApiKey = '';
try {
  const cfgPath = path.resolve(__dirname, 'firebase-applet-config.json');
  if (fs.existsSync(cfgPath)) {
    const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as { apiKey?: string };
    firebaseWebApiKey = typeof parsed.apiKey === 'string' ? parsed.apiKey.trim() : '';
  }
} catch {
  firebaseWebApiKey = '';
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;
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
  { id: 'miranda', nombre: 'Miranda', capital: 'Santa Ana de Coro', eje: 'Eje Central', lat: 11.4045, lng: -69.6734, aliases: ['santa ana de coro', 'ciudad de coro', 'coro', 'medanos', 'caujarao', 'sabaneta', 'mitare'] },
  { id: 'colina', nombre: 'Colina', capital: 'La Vela de Coro', eje: 'Eje Central', lat: 11.4567, lng: -69.5667, aliases: ['la vela', 'vela de coro', 'colina', 'muaco', 'guaibacoa'] },
  { id: 'zamora', nombre: 'Zamora', capital: 'Puerto Cumarebo', eje: 'Eje Central', lat: 11.4875, lng: -69.3519, aliases: ['cumarebo', 'puerto cumarebo', 'zamora', 'la cienaga', 'tucupido'] },
  { id: 'tocopero', nombre: 'Tocópero', capital: 'Tocópero', eje: 'Eje Central', lat: 11.5015, lng: -69.2542, aliases: ['tocopero'] },
  { id: 'carirubana', nombre: 'Carirubana', capital: 'Punto Fijo', eje: 'Eje Península', lat: 11.6919, lng: -70.1995, aliases: ['punto fijo', 'carirubana', 'paraguana', 'cardon', 'punta cardon', 'las piedras', 'crp', 'refineria cardon', 'zona franca'] },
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

const ALLOWED_CATEGORIES = new Set([
  'todos',
  'alertas',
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
  { pattern: /polifalc[oó]n|cicpc|protecci[oó]n civil|inamet|gobernaci[oó]n|ven\s?911|ssc/i, score: 94 },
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

function isTrulyFalconRelated(text: string): boolean {
  const norm = normalizeText(text);
  // Reject musical choirs ("Coro Infantil", "coro polifónico", etc.) unless Falcón is explicitly mentioned
  const choirNoise =
    /\bcoro\s+(infantil|juvenil|polifonico|sinfonico|gospel|municipal|regional|de ninos|de voces|universitario)\b/.test(
      norm
    );
  const explicitFalconAnchor =
    /\b(falcon|falconiano|falconiana|polifalcon|notifalcon|punto fijo|paraguana|tucacas|chichiriviche|morrocoy|cumarebo|la vela|santa ana de coro|carirubana|los taques|amuay|cardon|dabajuro|churuguara|capatarida|mauroa|urumaco|yaracal|mirimire|adicora|puerto cumarebo|medanos de coro|moron-coro|falcon-zulia|nuevo dia|cactus24)\b/.test(
      norm
    );
  if (explicitFalconAnchor) return true;
  if (choirNoise) return false;
  // Allow standalone "en coro" / "de coro" / "coro," when clearly referring to the city
  if (/\b(en coro|de coro|ciudad de coro|carcel de coro|aeropuerto de coro|hospital de coro|coro,)\b/.test(norm)) {
    return true;
  }
  return false;
}

function resolveFalconMunicipality(text: string) {
  const norm = normalizeText(text);
  for (const m of FALCON_MUNICIPALITIES) {
    if (m.aliases.some((alias) => norm.includes(alias))) {
      return m;
    }
    const mName = normalizeText(m.nombre);
    if (mName.length > 4 && mName !== 'falcon' && mName !== 'sucre' && mName !== 'bolivar' && mName !== 'union' && norm.includes(mName)) {
      return m;
    }
  }
  return FALCON_MUNICIPALITIES[0]; // Default to Miranda / Santa Ana de Coro
}

function classifyNewsItem(text: string): {
  category: 'seguridad' | 'inteligencia' | 'vialidad' | 'servicios' | 'clima';
  severity: 'critica' | 'alta' | 'media' | 'baja';
  isAlert: boolean;
} {
  const norm = normalizeText(text);

  const isCritical =
    /\b(asesin|homicid|sicariat|enfrentamiento|tiroteo|explosion|incendio de gran|colapso|fallecid|muerto|muerte|secuestr|alerta roja|emergencia|deslizamiento|inundacion|derrumbe|tranca total|motin|fuga)\b/.test(
      norm
    );
  const isHigh =
    /\b(detenid|aprehendid|incaut|droga|banda|gedo|extorsion|robo|hurto|accidente|volcamiento|colision|arrollado|protesta|manifestacion|cierre vial|apagon|sin agua|falla electrica|tormenta|lluvias fuertes|oleaje|proteccion civil|polifalcon|cicpc|gnb|conas|ven 911)\b/.test(
      norm
    );

  let category: 'seguridad' | 'inteligencia' | 'vialidad' | 'servicios' | 'clima' = 'seguridad';
  if (/\b(lluvia|tormenta|oleaje|inundacion|vaguada|clima|inamet|playa|costa|morrocoy|adicora|deslizamiento|proteccion civil|rio|desbordamiento)\b/.test(norm)) {
    category = 'clima';
  } else if (/\b(accidente|colision|volcamiento|choque|carretera|autopista|troncal|moron-coro|falcon-zulia|coro-punto fijo|transito|vialidad|vial|motorizado|arrollado|puente)\b/.test(norm)) {
    category = 'vialidad';
  } else if (/\b(agua|hidrofalcon|electric|corpoelec|apagon|gas|combustible|gasolina|refineria|cardon|amuay|crp|telecomunic|cantv|protesta|servicio|hospital|salud)\b/.test(norm)) {
    category = 'servicios';
  } else if (/\b(banda|gedo|narcotraf|droga|incaut|contrabando|cicpc|conas|dgcim|sebin|inteligencia|operativo|desmantel|solicitado|trata|extorsion)\b/.test(norm)) {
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

function scoreSourceCredibility(sourceName: string): number {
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
  timestampMs: number;
}

function parseGoogleNewsRss(xml: string): ParsedRssItem[] {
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
    let sourceName = sourceFromTag || 'Prensa Regional Falcón';

    // Google News appends " - Source Name" to <title>
    const dashIdx = fullTitle.lastIndexOf(' - ');
    if (dashIdx > 15) {
      headline = fullTitle.slice(0, dashIdx).trim();
      if (!sourceFromTag) {
        sourceName = fullTitle.slice(dashIdx + 3).trim() || sourceName;
      }
    }

    const cleanDesc = decodeHtmlEntities(rawDesc);
    // Avoid duplicating the exact headline in summary
    const summary =
      cleanDesc && normalizeText(cleanDesc) !== normalizeText(fullTitle) && normalizeText(cleanDesc) !== normalizeText(headline)
        ? cleanDesc.slice(0, 220)
        : '';

    const parsedTime = Date.parse(rawPubDate.trim());
    const timestampMs = Number.isFinite(parsedTime) ? parsedTime : Date.now();
    const sourceUrl = sanitizeHttpUrl(decodeHtmlEntities(rawLink));

    if (headline.length >= 12) {
      results.push({
        headline: headline.slice(0, 150),
        summary,
        sourceName: sourceName.slice(0, 50),
        sourceUrl,
        timestampMs,
      });
    }
  }
  return results;
}

function buildFalconRssQuery(axis: string, category: string, customQuery: string): string {
  const axisClause =
    axis === 'Eje Central'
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

  const catClause =
    category === 'seguridad'
      ? ' (Polifalcón OR seguridad OR detenido OR suceso OR policía OR CICPC)'
      : category === 'inteligencia'
        ? ' (CICPC OR GNB OR operativo OR incautación OR banda OR droga)'
        : category === 'vialidad'
          ? ' (accidente OR tránsito OR carretera OR Morón-Coro OR Falcón-Zulia OR vialidad)'
          : category === 'servicios'
            ? ' (agua OR Hidrofalcón OR electricidad OR Corpoelec OR gas OR combustible OR protesta)'
            : category === 'clima'
              ? ' (lluvias OR clima OR Protección Civil OR inundación OR oleaje OR Morrocoy)'
              : category === 'alertas'
                ? ' (alerta OR emergencia OR accidente OR incendio OR Polifalcón OR Protección Civil)'
                : '';

  const userClause = customQuery ? ` ${customQuery}` : '';
  return `${axisClause}${catClause}${userClause} -"Coro Infantil" -"coro polifónico" -"coro sinfónico"`;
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

interface VerifiedUser {
  uid: string;
  email: string;
}

interface AuthenticatedRequest extends Request {
  verifiedUser?: VerifiedUser;
}

// Lightweight token verification cache (60s TTL) to avoid redundant Firebase Auth lookups
const tokenCache = new Map<string, { user: VerifiedUser; expiresAt: number }>();

async function verifyFirebaseIdToken(idToken: string): Promise<VerifiedUser | null> {
  if (!firebaseWebApiKey) return null;
  const cached = tokenCache.get(idToken);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.user;
  }
  try {
    const resp = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseWebApiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );
    if (!resp.ok) return null;
    const data = (await resp.json()) as {
      users?: Array<{ localId?: string; email?: string; disabled?: boolean }>;
    };
    const u = data.users?.[0];
    if (!u || !u.localId || u.disabled) return null;
    const verified: VerifiedUser = {
      uid: u.localId,
      email: (u.email || '').toLowerCase(),
    };
    tokenCache.set(idToken, { user: verified, expiresAt: Date.now() + 60_000 });
    return verified;
  } catch {
    return null;
  }
}

async function requireFirebaseAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization || '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  const token = match?.[1]?.trim();
  if (!token) {
    res.status(401).json({ error: 'Sesión requerida para consultar el Monitor Situacional Falcón.' });
    return;
  }
  const verified = await verifyFirebaseIdToken(token);
  if (!verified) {
    res.status(401).json({ error: 'Token de sesión inválido o expirado. Vuelve a iniciar sesión.' });
    return;
  }
  req.verifiedUser = verified;
  next();
}

// Simple in-memory cache for OSINT news feeds (3 minutes TTL)
interface CachedFeed {
  payload: unknown;
  expiresAt: number;
}
const feedCache = new Map<string, CachedFeed>();

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(express.json({ limit: '512kb' }));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'ssc-falcon-monitor' });
});

/**
 * Real-time Estado Falcón OSINT news feed powered directly by Google News Venezuela RSS
 * (zero Gemini API quota consumed, real verified news links, strictly filtered to Estado Falcón).
 */
app.post(
  '/api/falcon-monitor/feed',
  requireFirebaseAuth,
  async (req: AuthenticatedRequest, res: Response) => {
    const rawAxis = clampString(req.body?.axis, 40) || 'Todos';
    const axis = ALLOWED_AXES.has(rawAxis) ? rawAxis : 'Todos';
    const rawCategory = clampString(req.body?.category, 30).toLowerCase() || 'todos';
    const category = ALLOWED_CATEGORIES.has(rawCategory) ? rawCategory : 'todos';
    const searchQuery = clampString(req.body?.query, 80);
    const forceRefresh = req.body?.forceRefresh === true;

    const cacheKey = `${axis}::${category}::${searchQuery.toLowerCase()}`;
    const existing = feedCache.get(cacheKey);
    if (!forceRefresh && existing && existing.expiresAt > Date.now()) {
      res.json(existing.payload);
      return;
    }

    try {
      const rssQuery = buildFalconRssQuery(axis, category, searchQuery);
      const primaryUrl = `https://news.google.com/rss/search?q=${encodeURIComponent(rssQuery)}&hl=es-419&gl=VE&ceid=VE:es-419`;

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 9000);
      let xml = '';
      try {
        const resp = await fetch(primaryUrl, {
          signal: controller.signal,
          headers: {
            'User-Agent': 'Mozilla/5.0 (compatible; SSCFalconMonitor/1.0)',
            Accept: 'application/rss+xml, application/xml, text/xml',
          },
        });
        if (!resp.ok) {
          throw new Error(`HTTP ${resp.status} desde el servicio de noticias`);
        }
        xml = await resp.text();
      } finally {
        clearTimeout(timeoutId);
      }

      const parsedItems = parseGoogleNewsRss(xml);
      const seenHeadlines = new Set<string>();
      const falconItems = parsedItems
        .filter((it) => isTrulyFalconRelated(`${it.headline} ${it.summary} ${it.sourceName}`))
        .filter((it) => {
          const key = normalizeText(it.headline).slice(0, 65);
          if (seenHeadlines.has(key)) return false;
          seenHeadlines.add(key);
          return true;
        })
        .sort((a, b) => b.timestampMs - a.timestampMs)
        .slice(0, 22);

      // Detect multi-source corroboration by comparing significant words across headlines
      const tokenSets = falconItems.map((it) =>
        new Set(
          normalizeText(it.headline)
            .split(/[^a-z0-9]+/)
            .filter((w) => w.length >= 5 && !['falcon', 'estado', 'venezuela', 'punto', 'coro'].includes(w))
        )
      );

      const sourcesMap = new Map<string, { title: string; uri: string }>();

      const normalizedItems = falconItems.map((it, idx) => {
        const fullContext = `${it.headline} ${it.summary}`;
        const muni = resolveFalconMunicipality(fullContext);
        const cls = classifyNewsItem(fullContext);
        const credibility = scoreSourceCredibility(it.sourceName);

        let corroboratingPeers = 0;
        const myTokens = tokenSets[idx];
        for (let j = 0; j < tokenSets.length; j++) {
          if (j === idx) continue;
          if (falconItems[j].sourceName === it.sourceName) continue;
          let overlap = 0;
          for (const tok of myTokens) {
            if (tokenSets[j].has(tok)) overlap++;
          }
          if (overlap >= 2) corroboratingPeers++;
        }

        const corroboration: 'VERIFICADO' | 'MULTI-FUENTE' | 'UN SOLO MEDIO' =
          credibility >= 90
            ? 'VERIFICADO'
            : corroboratingPeers > 0
              ? 'MULTI-FUENTE'
              : 'UN SOLO MEDIO';

        if (it.sourceUrl && !sourcesMap.has(it.sourceName)) {
          sourcesMap.set(it.sourceName, { title: it.sourceName, uri: it.sourceUrl });
        }

        const jitterLat = ((idx % 5) - 2) * 0.0085;
        const jitterLng = ((idx % 3) - 1) * 0.0095;

        return {
          id: `osint_rss_${it.timestampMs}_${idx}`,
          origin: 'osint' as const,
          headline: it.headline,
          summary: it.summary || `Reporte regional captado en ${muni.capital}, municipio ${muni.nombre} (${muni.eje}).`,
          sourceName: it.sourceName,
          sourceUrl: it.sourceUrl,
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

      const payload = {
        items: normalizedItems,
        sources: Array.from(sourcesMap.values()).slice(0, 12),
        axis,
        category,
        updatedAt: new Date().toISOString(),
        scope: 'Estado Falcón, Venezuela',
      };

      feedCache.set(cacheKey, { payload, expiresAt: Date.now() + 3 * 60_000 });
      res.json(payload);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Error consultando fuentes de noticias de Falcón.';
      res.status(502).json({
        error: `No se pudo actualizar el monitor de noticias de Falcón: ${message}`,
      });
    }
  }
);

/**
 * AI Situational Analyst for Estado Falcón using Gemini API (server-side).
 * Uses gemini-3.5-flash-lite first (lightest quota footprint) with pre-fetched real Falcón OSINT & SSC data.
 */
app.post(
  '/api/falcon-monitor/analyst',
  requireFirebaseAuth,
  async (req: AuthenticatedRequest, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'La clave de Gemini API no está configurada en el servidor. Configúrala en Settings > Secrets.',
      });
      return;
    }

    const rawAxis = clampString(req.body?.axis, 40) || 'Todos';
    const axis = ALLOWED_AXES.has(rawAxis) ? rawAxis : 'Todos';
    const customQuestion = clampString(req.body?.question, 220);

    const ctx = (req.body?.operationalContext ?? {}) as Record<string, unknown>;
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
      ? ctx.recentNewsTitles.slice(0, 14).map((t: unknown) => clampString(t, 130)).filter(Boolean)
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
              status:
                a?.status === 'ALERTA' || a?.status === 'VIGILANCIA' ? a.status : 'ESTABLE',
              summary: clampString(a?.summary, 220),
            }))
          : [];

        const keyRisks = Array.isArray(parsed.keyRisks)
          ? parsed.keyRisks.slice(0, 6).map((r: unknown) => clampString(r, 200)).filter(Boolean)
          : [];

        const recommendations = Array.isArray(parsed.recommendations)
          ? parsed.recommendations.slice(0, 6).map((r: unknown) => clampString(r, 200)).filter(Boolean)
          : [];

        res.json({
          threatLevel,
          headline: clampString(parsed.headline, 140) || 'Síntesis Situacional Estado Falcón',
          executiveSummary: clampString(parsed.executiveSummary, 900),
          axisAssessments,
          keyRisks,
          recommendations,
          sources: [],
          axis,
          generatedAt: new Date().toISOString(),
        });
        return;
      } catch (err) {
        lastError = err;
        // If quota exhausted on first model, try next model before surfacing clear 429
        continue;
      }
    }

    if (isQuotaError(lastError)) {
      res.status(429).json({
        error:
          'Cuota de la API de Gemini agotada en el plan actual (429 RESOURCE_EXHAUSTED). Para habilitar el Analista IA con mayor cuota, selecciona una clave de API con facturación activa en Settings > Secrets. El mapa radar y el feed de noticias en vivo de Falcón siguen operando con normalidad.',
      });
      return;
    }

    const message =
      lastError instanceof Error ? lastError.message : 'Error generando el análisis situacional IA.';
    res.status(502).json({ error: `No se pudo generar el resumen IA: ${message}` });
  }
);

async function startServer() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir, { index: false }));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SSC Falcón server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
