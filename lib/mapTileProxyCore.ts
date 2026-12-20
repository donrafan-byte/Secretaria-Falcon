const ALLOWED_PROVIDERS = new Set([
  'dark',
  'dark_labels',
  'satellite',
  'sat_labels',
  'terrain',
  'dem',
] as const);

export type MapTileProvider =
  | 'dark'
  | 'dark_labels'
  | 'satellite'
  | 'sat_labels'
  | 'terrain'
  | 'dem';

interface CachedTile {
  buffer: Buffer;
  contentType: string;
  expiresAt: number;
}

const TILE_CACHE = new Map<string, CachedTile>();
const MAX_CACHE_ENTRIES = 600;
const CACHE_TTL_MS = 1000 * 60 * 30; // 30 minutes
const MAX_TILE_BYTES = 2 * 1024 * 1024; // 2 MB safety cap
const UPSTREAM_TIMEOUT_MS = 7000;

// 1x1 transparent PNG fallback for empty ocean/label tiles so WebGL never throws errors
const TRANSPARENT_1X1_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  'base64'
);

// Flat sea-level (0m) Terrarium DEM pixel (RGB 128, 0, 0 -> (128*256 + 0 + 0/256) - 32768 = 0m)
const FLAT_DEM_1X1_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP4z8BQDwAEgAF/posBPQAAAABJRU5ErkJggg==',
  'base64'
);

export function isAllowedTileProvider(value: string): value is MapTileProvider {
  return ALLOWED_PROVIDERS.has(value as MapTileProvider);
}

export function parseAndValidateTileCoords(
  provider: MapTileProvider,
  zRaw: string,
  xRaw: string,
  yRaw: string
): { ok: true; z: number; x: number; y: number } | { ok: false; error: string } {
  if (!/^\d+$/.test(zRaw) || !/^\d+$/.test(xRaw) || !/^\d+$/.test(yRaw)) {
    return { ok: false, error: 'Coordenadas de mosaico inválidas' };
  }
  const z = Number.parseInt(zRaw, 10);
  const x = Number.parseInt(xRaw, 10);
  const y = Number.parseInt(yRaw, 10);

  const maxZoom = provider === 'dem' ? 14 : 17;
  if (z < 0 || z > maxZoom) {
    return { ok: false, error: 'Nivel de zoom fuera de rango' };
  }
  const maxIndex = 1 << z;
  if (x < 0 || x >= maxIndex || y < 0 || y >= maxIndex) {
    return { ok: false, error: 'Índices X/Y fuera de rango' };
  }
  return { ok: true, z, x, y };
}

function getUpstreamCandidateUrls(
  provider: MapTileProvider,
  z: number,
  x: number,
  y: number
): string[] {
  const topoSub = ['a', 'b', 'c'][(x + y) % 3];

  switch (provider) {
    case 'dark':
      // Esri World Dark Gray Base (free, no API key, no watermark)
      return [
        `https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/${z}/${y}/${x}`,
        `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}`,
      ];
    case 'dark_labels':
      // Esri World Dark Gray Reference labels overlay (transparent PNG)
      return [
        `https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/${z}/${y}/${x}`,
      ];
    case 'satellite':
      return [
        `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}`,
      ];
    case 'sat_labels':
      return [
        `https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/${z}/${y}/${x}`,
      ];
    case 'terrain':
      return [
        `https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/${z}/${y}/${x}`,
        `https://${topoSub}.tile.opentopomap.org/${z}/${x}/${y}.png`,
      ];
    case 'dem':
      return [
        `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`,
      ];
  }
}

function setCachedTile(key: string, entry: CachedTile): void {
  if (TILE_CACHE.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = TILE_CACHE.keys().next().value;
    if (oldestKey) TILE_CACHE.delete(oldestKey);
  }
  TILE_CACHE.set(key, entry);
}

export async function fetchProxiedMapTile(
  provider: MapTileProvider,
  z: number,
  x: number,
  y: number
): Promise<{ status: number; buffer: Buffer; contentType: string; cacheControl: string }> {
  const cacheKey = `v2/${provider}/${z}/${x}/${y}`;
  const now = Date.now();
  const cached = TILE_CACHE.get(cacheKey);
  if (cached && cached.expiresAt > now) {
    return {
      status: 200,
      buffer: cached.buffer,
      contentType: cached.contentType,
      cacheControl: 'public, max-age=86400',
    };
  }

  const candidates = getUpstreamCandidateUrls(provider, z, x, y);

  for (const url of candidates) {
    try {
      const response = await fetch(url, {
        method: 'GET',
        redirect: 'error',
        headers: {
          'User-Agent': 'SSC-Falcon-Monitor/1.0 (https://sscfalcon.com)',
          Accept: 'image/png,image/jpeg,image/webp,image/*;q=0.8',
        },
        signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
      });

      if (!response.ok) continue;

      const contentTypeHeader = response.headers.get('content-type') || '';
      const contentType = contentTypeHeader.split(';')[0].trim().toLowerCase();
      if (!contentType.startsWith('image/')) continue;

      const contentLengthHeader = response.headers.get('content-length');
      if (contentLengthHeader && Number(contentLengthHeader) > MAX_TILE_BYTES) {
        continue;
      }

      const arrayBuf = await response.arrayBuffer();
      if (arrayBuf.byteLength === 0 || arrayBuf.byteLength > MAX_TILE_BYTES) {
        continue;
      }

      const buffer = Buffer.from(arrayBuf);
      setCachedTile(cacheKey, {
        buffer,
        contentType,
        expiresAt: now + CACHE_TTL_MS,
      });

      return {
        status: 200,
        buffer,
        contentType,
        cacheControl: 'public, max-age=86400',
      };
    } catch {
      // Try next upstream fallback candidate
    }
  }

  // Graceful image fallback (never return 5xx to WebGL tile fetcher so console stays error-free)
  return {
    status: 200,
    buffer: provider === 'dem' ? FLAT_DEM_1X1_PNG : TRANSPARENT_1X1_PNG,
    contentType: 'image/png',
    cacheControl: 'public, max-age=60',
  };
}
