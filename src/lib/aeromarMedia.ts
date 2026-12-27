/**
 * Dynamic aircraft & vessel model photo catalog with in-memory caching.
 * Uses only curated HTTPS Wikimedia Commons reference images loaded with
 * referrerPolicy="no-referrer" and safe React state fallback (zero inline onerror).
 */

export interface ModelPhotoSpec {
  url: string;
  caption: string;
  credit: string;
}

export interface PhotoCacheEntry {
  status: 'loading' | 'loaded' | 'error';
  url: string;
  caption: string;
  credit: string;
}

const MODEL_PHOTO_CATALOG: Record<string, ModelPhotoSpec> = {
  embraer_e190: {
    url: 'https://upload.wikimedia.org/wikipedia/commons/thumb/3/3e/Conviasa_Embraer_ERJ-190AR_YV2851.jpg/640px-Conviasa_Embraer_ERJ-190AR_YV2851.jpg',
    caption: 'Embraer E190AR · Transporte Comercial Regional',
    credit: 'Wikimedia Commons (referencia de modelo)',
  },
  md82: {
    url: 'https://upload.wikimedia.org/wikipedia/commons/thumb/5/5b/Laser_Airlines_McDonnell_Douglas_MD-82_YV1243.jpg/640px-Laser_Airlines_McDonnell_Douglas_MD-82_YV1243.jpg',
    caption: 'McDonnell Douglas MD-82 · Birreactor Comercial',
    credit: 'Wikimedia Commons (referencia de modelo)',
  },
  boeing_737: {
    url: 'https://upload.wikimedia.org/wikipedia/commons/thumb/e/e1/Copa_Airlines_Boeing_737-800_HP-1823CMP.jpg/640px-Copa_Airlines_Boeing_737-800_HP-1823CMP.jpg',
    caption: 'Boeing 737 Series · Transporte Comercial',
    credit: 'Wikimedia Commons (referencia de modelo)',
  },
  king_air_350: {
    url: 'https://upload.wikimedia.org/wikipedia/commons/thumb/2/26/Beechcraft_King_Air_350.jpg/640px-Beechcraft_King_Air_350.jpg',
    caption: 'Beechcraft King Air 350 · Patrulla y Reconocimiento',
    credit: 'Wikimedia Commons (referencia de modelo)',
  },
  bell_412: {
    url: 'https://upload.wikimedia.org/wikipedia/commons/thumb/9/96/Bell_412EP_helicopter.jpg/640px-Bell_412EP_helicopter.jpg',
    caption: 'Bell 412EP · Helicóptero Utilitario / Apoyo Táctico',
    credit: 'Wikimedia Commons (referencia de modelo)',
  },
  citation_jet: {
    url: 'https://upload.wikimedia.org/wikipedia/commons/thumb/a/a5/Cessna_525A_Citation_CJ2.jpg/640px-Cessna_525A_Citation_CJ2.jpg',
    caption: 'Cessna Citation CJ2+ · Aviación Ejecutiva',
    credit: 'Wikimedia Commons (referencia de modelo)',
  },
  aframax_tanker: {
    url: 'https://upload.wikimedia.org/wikipedia/commons/thumb/f/f1/Crude_oil_tanker_at_sea.jpg/640px-Crude_oil_tanker_at_sea.jpg',
    caption: 'Buque Tanquero Aframax · Transporte de Crudo',
    credit: 'Wikimedia Commons (referencia de modelo)',
  },
  suezmax_tanker: {
    url: 'https://upload.wikimedia.org/wikipedia/commons/thumb/c/c8/Oil_tanker_underway.jpg/640px-Oil_tanker_underway.jpg',
    caption: 'Buque Tanquero Suezmax · Corredor Petrolero Caribe',
    credit: 'Wikimedia Commons (referencia de modelo)',
  },
  general_cargo: {
    url: 'https://upload.wikimedia.org/wikipedia/commons/thumb/9/9b/General_cargo_ship_at_sea.jpg/640px-General_cargo_ship_at_sea.jpg',
    caption: 'Buque Carguero Multipropósito · Tránsito Lacustre/Costero',
    credit: 'Wikimedia Commons (referencia de modelo)',
  },
  container_feeder: {
    url: 'https://upload.wikimedia.org/wikipedia/commons/thumb/3/3a/Container_ship_underway.jpg/640px-Container_ship_underway.jpg',
    caption: 'Portacontenedores Feeder · Ruta Mar Caribe',
    credit: 'Wikimedia Commons (referencia de modelo)',
  },
  avante_patrol: {
    url: 'https://upload.wikimedia.org/wikipedia/commons/thumb/3/3f/AB_Guaiqueri_PO-11.jpg/640px-AB_Guaiqueri_PO-11.jpg',
    caption: 'Patrullero Oceánico Clase Avante 2200 (PO-11)',
    credit: 'Wikimedia Commons (referencia de modelo)',
  },
  damen_patrol: {
    url: 'https://upload.wikimedia.org/wikipedia/commons/thumb/6/6b/Damen_Stan_Patrol_4207.jpg/640px-Damen_Stan_Patrol_4207.jpg',
    caption: 'Patrullero Guardacostas Damen Stan 4207',
    credit: 'Wikimedia Commons (referencia de modelo)',
  },
  asd_tugboat: {
    url: 'https://upload.wikimedia.org/wikipedia/commons/thumb/5/55/Harbor_tugboat_underway.jpg/640px-Harbor_tugboat_underway.jpg',
    caption: 'Remolcador Portuario Azimutal ASD',
    credit: 'Wikimedia Commons (referencia de modelo)',
  },
  interceptor_boat: {
    url: 'https://upload.wikimedia.org/wikipedia/commons/thumb/d/d3/Coast_guard_patrol_boat.jpg/640px-Coast_guard_patrol_boat.jpg',
    caption: 'Lancha Patrullera Interceptor Lacustre',
    credit: 'Wikimedia Commons (referencia de modelo)',
  },
};

const photoMemoryCache = new Map<string, PhotoCacheEntry>();

export function getModelPhotoSpec(modelKey: string): ModelPhotoSpec | null {
  return MODEL_PHOTO_CATALOG[modelKey] ?? null;
}

export function getCachedModelPhoto(modelKey: string): PhotoCacheEntry | null {
  return photoMemoryCache.get(modelKey) ?? null;
}

export function setCachedModelPhoto(modelKey: string, entry: PhotoCacheEntry): void {
  photoMemoryCache.set(modelKey, entry);
}

/**
 * Safely preloads a model photo into memory cache using no-referrer policy
 * without inline HTML event attributes.
 */
export function loadModelPhotoCached(
  modelKey: string,
  onResolve: (entry: PhotoCacheEntry) => void
): () => void {
  const existing = photoMemoryCache.get(modelKey);
  if (existing && (existing.status === 'loaded' || existing.status === 'error')) {
    onResolve(existing);
    return () => {};
  }

  const spec = getModelPhotoSpec(modelKey);
  if (!spec) {
    const emptyEntry: PhotoCacheEntry = {
      status: 'error',
      url: '',
      caption: 'Silueta táctica vectorial',
      credit: 'Respaldo SVG local',
    };
    photoMemoryCache.set(modelKey, emptyEntry);
    onResolve(emptyEntry);
    return () => {};
  }

  let cancelled = false;
  const loadingEntry: PhotoCacheEntry = {
    status: 'loading',
    url: spec.url,
    caption: spec.caption,
    credit: spec.credit,
  };
  photoMemoryCache.set(modelKey, loadingEntry);
  onResolve(loadingEntry);

  const img = new Image();
  img.referrerPolicy = 'no-referrer';
  img.decoding = 'async';

  const timeoutId = window.setTimeout(() => {
    if (cancelled) return;
    const errEntry: PhotoCacheEntry = {
      status: 'error',
      url: spec.url,
      caption: spec.caption,
      credit: 'Respaldo SVG táctico automático',
    };
    photoMemoryCache.set(modelKey, errEntry);
    onResolve(errEntry);
  }, 5000);

  img.onload = () => {
    window.clearTimeout(timeoutId);
    if (cancelled) return;
    const okEntry: PhotoCacheEntry = {
      status: 'loaded',
      url: spec.url,
      caption: spec.caption,
      credit: spec.credit,
    };
    photoMemoryCache.set(modelKey, okEntry);
    onResolve(okEntry);
  };

  img.onerror = () => {
    window.clearTimeout(timeoutId);
    if (cancelled) return;
    const errEntry: PhotoCacheEntry = {
      status: 'error',
      url: spec.url,
      caption: spec.caption,
      credit: 'Respaldo SVG táctico automático',
    };
    photoMemoryCache.set(modelKey, errEntry);
    onResolve(errEntry);
  };

  img.src = spec.url;

  return () => {
    cancelled = true;
    window.clearTimeout(timeoutId);
    img.onload = null;
    img.onerror = null;
  };
}
