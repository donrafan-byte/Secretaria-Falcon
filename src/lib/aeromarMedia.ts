/**
 * Dynamic aircraft & vessel model reference photo catalog with in-memory caching.
 * Uses bundled high-resolution aviation & maritime spotting reference photographs
 * (Vite ES imports so they work identically in local dev and Vercel production builds),
 * loaded with referrerPolicy="no-referrer" and automatic SVG fallback if decoding ever fails.
 */

import commercialAirlinerImg from '../assets/images/aeromar_commercial_airliner_1798377453182.jpg';
import turbopropReconImg from '../assets/images/aeromar_turboprop_recon_1798377453350.jpg';
import patrolHelicopterImg from '../assets/images/aeromar_patrol_helicopter_1798377453581.jpg';
import oilTankerImg from '../assets/images/aeromar_oil_tanker_1798377454627.jpg';
import cargoVesselImg from '../assets/images/aeromar_cargo_vessel_1798377454244.jpg';
import coastguardPatrolImg from '../assets/images/aeromar_coastguard_patrol_1798377458437.jpg';
import type { AeroMarSvgVariant } from '../data/aeromarData';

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
    url: commercialAirlinerImg,
    caption: 'Embraer E190AR · Transporte Comercial Regional',
    credit: 'Catálogo Fotográfico Referencial AeroMar',
  },
  md82: {
    url: commercialAirlinerImg,
    caption: 'McDonnell Douglas MD-82 · Birreactor Comercial',
    credit: 'Catálogo Fotográfico Referencial AeroMar',
  },
  boeing_737: {
    url: commercialAirlinerImg,
    caption: 'Boeing 737 Series · Transporte Comercial',
    credit: 'Catálogo Fotográfico Referencial AeroMar',
  },
  king_air_350: {
    url: turbopropReconImg,
    caption: 'Beechcraft King Air 350 · Patrulla y Reconocimiento',
    credit: 'Catálogo Fotográfico Referencial AeroMar',
  },
  bell_412: {
    url: patrolHelicopterImg,
    caption: 'Bell 412EP · Helicóptero Utilitario / Apoyo Táctico',
    credit: 'Catálogo Fotográfico Referencial AeroMar',
  },
  citation_jet: {
    url: turbopropReconImg,
    caption: 'Cessna Citation CJ2+ · Aviación Ejecutiva y Patrulla',
    credit: 'Catálogo Fotográfico Referencial AeroMar',
  },
  aframax_tanker: {
    url: oilTankerImg,
    caption: 'Buque Tanquero Aframax · Transporte de Crudo',
    credit: 'Catálogo Fotográfico Referencial AeroMar',
  },
  suezmax_tanker: {
    url: oilTankerImg,
    caption: 'Buque Tanquero Suezmax · Corredor Petrolero Caribe',
    credit: 'Catálogo Fotográfico Referencial AeroMar',
  },
  general_cargo: {
    url: cargoVesselImg,
    caption: 'Buque Carguero Multipropósito · Tránsito Lacustre/Costero',
    credit: 'Catálogo Fotográfico Referencial AeroMar',
  },
  container_feeder: {
    url: cargoVesselImg,
    caption: 'Portacontenedores Feeder · Ruta Mar Caribe',
    credit: 'Catálogo Fotográfico Referencial AeroMar',
  },
  avante_patrol: {
    url: coastguardPatrolImg,
    caption: 'Patrullero Oceánico Clase Avante 2200 (PO-11)',
    credit: 'Catálogo Fotográfico Referencial AeroMar',
  },
  damen_patrol: {
    url: coastguardPatrolImg,
    caption: 'Patrullero Guardacostas Damen Stan 4207',
    credit: 'Catálogo Fotográfico Referencial AeroMar',
  },
  asd_tugboat: {
    url: cargoVesselImg,
    caption: 'Remolcador Portuario Azimutal ASD · Maniobras CRP',
    credit: 'Catálogo Fotográfico Referencial AeroMar',
  },
  interceptor_boat: {
    url: coastguardPatrolImg,
    caption: 'Lancha Patrullera Interceptor · Vigilancia Costera',
    credit: 'Catálogo Fotográfico Referencial AeroMar',
  },
};

const VARIANT_PHOTO_FALLBACK: Record<AeroMarSvgVariant, ModelPhotoSpec> = {
  airliner: {
    url: commercialAirlinerImg,
    caption: 'Aeronave Comercial · Referencia Visual',
    credit: 'Catálogo Fotográfico Referencial AeroMar',
  },
  turboprop: {
    url: turbopropReconImg,
    caption: 'Aeronave Turbohélice / Patrulla · Referencia Visual',
    credit: 'Catálogo Fotográfico Referencial AeroMar',
  },
  business_jet: {
    url: turbopropReconImg,
    caption: 'Aviación Ejecutiva / Ligera · Referencia Visual',
    credit: 'Catálogo Fotográfico Referencial AeroMar',
  },
  helicopter: {
    url: patrolHelicopterImg,
    caption: 'Helicóptero de Patrullaje · Referencia Visual',
    credit: 'Catálogo Fotográfico Referencial AeroMar',
  },
  tanker: {
    url: oilTankerImg,
    caption: 'Buque Tanquero Petrolero · Referencia Visual',
    credit: 'Catálogo Fotográfico Referencial AeroMar',
  },
  cargo: {
    url: cargoVesselImg,
    caption: 'Buque Mercante Carguero · Referencia Visual',
    credit: 'Catálogo Fotográfico Referencial AeroMar',
  },
  patrol_ship: {
    url: coastguardPatrolImg,
    caption: 'Buque Patrullero / Guardacostas · Referencia Visual',
    credit: 'Catálogo Fotográfico Referencial AeroMar',
  },
  tug_fishing: {
    url: cargoVesselImg,
    caption: 'Embarcación de Servicio Portuario · Referencia Visual',
    credit: 'Catálogo Fotográfico Referencial AeroMar',
  },
};

const photoMemoryCache = new Map<string, PhotoCacheEntry>();

export function getModelPhotoSpec(
  modelKey: string,
  svgVariant?: AeroMarSvgVariant
): ModelPhotoSpec | null {
  if (MODEL_PHOTO_CATALOG[modelKey]) {
    return MODEL_PHOTO_CATALOG[modelKey];
  }
  if (svgVariant && VARIANT_PHOTO_FALLBACK[svgVariant]) {
    return VARIANT_PHOTO_FALLBACK[svgVariant];
  }
  return null;
}

export function getCachedModelPhoto(
  modelKey: string,
  svgVariant?: AeroMarSvgVariant
): PhotoCacheEntry | null {
  const cacheKey = `${modelKey}:${svgVariant ?? 'default'}`;
  const cached = photoMemoryCache.get(cacheKey);
  if (cached) return cached;

  const spec = getModelPhotoSpec(modelKey, svgVariant);
  if (!spec) return null;

  const entry: PhotoCacheEntry = {
    status: 'loaded',
    url: spec.url,
    caption: spec.caption,
    credit: spec.credit,
  };
  photoMemoryCache.set(cacheKey, entry);
  return entry;
}

export function setCachedModelPhoto(
  modelKey: string,
  entry: PhotoCacheEntry,
  svgVariant?: AeroMarSvgVariant
): void {
  const cacheKey = `${modelKey}:${svgVariant ?? 'default'}`;
  photoMemoryCache.set(cacheKey, entry);
}

/**
 * Loads and caches the reference photograph for a given aircraft or vessel model
 * with referrerPolicy="no-referrer" and safe fallback without inline HTML onerror attributes.
 */
export function loadModelPhotoCached(
  modelKey: string,
  onResolve: (entry: PhotoCacheEntry) => void,
  svgVariant?: AeroMarSvgVariant
): () => void {
  const cacheKey = `${modelKey}:${svgVariant ?? 'default'}`;
  const existing = photoMemoryCache.get(cacheKey);
  if (existing && (existing.status === 'loaded' || existing.status === 'error')) {
    onResolve(existing);
    return () => {};
  }

  const spec = getModelPhotoSpec(modelKey, svgVariant);
  if (!spec) {
    const emptyEntry: PhotoCacheEntry = {
      status: 'error',
      url: '',
      caption: 'Silueta táctica vectorial',
      credit: 'Respaldo SVG local',
    };
    photoMemoryCache.set(cacheKey, emptyEntry);
    onResolve(emptyEntry);
    return () => {};
  }

  let cancelled = false;
  const img = new Image();
  img.referrerPolicy = 'no-referrer';
  img.decoding = 'async';

  img.onload = () => {
    if (cancelled) return;
    const okEntry: PhotoCacheEntry = {
      status: 'loaded',
      url: spec.url,
      caption: spec.caption,
      credit: spec.credit,
    };
    photoMemoryCache.set(cacheKey, okEntry);
    onResolve(okEntry);
  };

  img.onerror = () => {
    if (cancelled) return;
    const errEntry: PhotoCacheEntry = {
      status: 'error',
      url: spec.url,
      caption: spec.caption,
      credit: 'Respaldo SVG táctico automático',
    };
    photoMemoryCache.set(cacheKey, errEntry);
    onResolve(errEntry);
  };

  img.src = spec.url;

  return () => {
    cancelled = true;
    img.onload = null;
    img.onerror = null;
  };
}
