import React, { useCallback, useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import {
  Anchor,
  ArrowUpDown,
  Bike,
  Car,
  ChevronDown,
  ChevronUp,
  Crosshair,
  ExternalLink,
  Footprints,
  Loader2,
  MapPin,
  Navigation,
  Route as RouteIcon,
  Search,
  Shield,
  Users,
  X,
} from 'lucide-react';
import { TRUJILLO_SECTORS, type Commission, type ZoneUnit } from '../types/operations';
import {
  CUADRANTE_TYPE_LABELS,
  findResponsibleUnitForCuadrante,
  getCuadranteShortCode,
  type CuadrantePaz,
} from '../data/trujilloCuadrantes';
import { formatUnitCommander, resolveZoneUnitOsc } from '../data/oscCatalog';
import { distanceKm, formatCoords, parseGeographicCoords } from '../lib/geo';
import { useMap as useLeafletMap } from 'react-leaflet';
import type { LatLngBoundsLiteral } from 'leaflet';

export interface MapPlacePoint {
  label: string;
  address?: string;
  lat: number;
  lng: number;
  viewport?: LatLngBoundsLiteral | null;
}

export type RouteTravelMode = 'DRIVING' | 'TWO_WHEELER' | 'WALKING' | 'LACUSTRE';

export interface ComputedRouteStep {
  instruction: string;
  distanceText: string;
}

export interface ComputedRouteSummary {
  distanceMeters: number;
  durationMillis: number;
  distanceText: string;
  durationText: string;
  isDirectLine: boolean;
  nauticalMiles?: number;
  steps: ComputedRouteStep[];
}

const HQ_POINT: MapPlacePoint = {
  label: 'Sede Secretaría de Seguridad Ciudadana Falcón (Coro)',
  address: 'Av. Independencia / Centro de Coro, Municipio Miranda, Estado Falcón',
  lat: 11.4045,
  lng: -69.6734,
};

// Geographic bounding box covering Estado Falcón, Venezuela for Nominatim search bias (west,north,east,south)
const FALCON_NOMINATIM_VIEWBOX = '-71.35,12.3,-68.1,10.25';

function formatDistanceMeters(meters: number): string {
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(1)} km`;
}

function formatDurationMillis(ms: number): string {
  const totalMinutes = Math.max(1, Math.round(ms / 60000));
  if (totalMinutes < 60) return `${totalMinutes} min`;
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  return mins > 0 ? `${hours} h ${mins} min` : `${hours} h`;
}

function parseDirectCoordinates(input: string): { lat: number; lng: number } | null {
  return parseGeographicCoords(input);
}

interface OsrmStep {
  distance: number;
  duration: number;
  name?: string;
  ref?: string;
  maneuver?: {
    type?: string;
    modifier?: string;
    exit?: number;
  };
}

interface OsrmRouteResponse {
  code?: string;
  routes?: Array<{
    distance: number;
    duration: number;
    geometry?: {
      type: 'LineString';
      coordinates: [number, number][];
    };
    legs?: Array<{
      steps?: OsrmStep[];
    }>;
  }>;
}

function translateOsrmModifier(mod?: string): string {
  switch (mod) {
    case 'left':
      return 'a la izquierda';
    case 'right':
      return 'a la derecha';
    case 'slight left':
      return 'ligeramente a la izquierda';
    case 'slight right':
      return 'ligeramente a la derecha';
    case 'sharp left':
      return 'cerrado a la izquierda';
    case 'sharp right':
      return 'cerrado a la derecha';
    case 'uturn':
      return 'en U';
    case 'straight':
      return 'recto';
    default:
      return '';
  }
}

function formatOsrmStepInstruction(step: OsrmStep): string {
  const type = step.maneuver?.type ?? '';
  const modText = translateOsrmModifier(step.maneuver?.modifier);
  const roadName = [step.name, step.ref].filter(Boolean).join(' / ').trim();
  const onto = roadName ? ` por ${roadName}` : '';

  switch (type) {
    case 'depart':
      return roadName ? `Inicia el recorrido por ${roadName}` : 'Inicia el recorrido';
    case 'arrive':
      return roadName ? `Llega a tu destino (${roadName})` : 'Llega a tu destino';
    case 'roundabout':
    case 'rotary': {
      const exitNum = step.maneuver?.exit;
      return `En la redoma, toma la ${exitNum ? `salida ${exitNum}` : 'salida'}${onto}`;
    }
    case 'merge':
      return `Incorpórate ${modText}${onto}`.replace(/\s+/g, ' ').trim();
    case 'on ramp':
    case 'off ramp':
      return `Toma el enlace ${modText}${onto}`.replace(/\s+/g, ' ').trim();
    case 'fork':
      return `En la bifurcación, mantente ${modText}${onto}`.replace(/\s+/g, ' ').trim();
    case 'end of road':
      return `Al final de la vía, gira ${modText}${onto}`.replace(/\s+/g, ' ').trim();
    case 'continue':
    case 'new name':
      return roadName ? `Continúa por ${roadName}` : 'Continúa recto';
    case 'turn':
    default:
      if (modText) {
        return `Gira ${modText}${onto}`.replace(/\s+/g, ' ').trim();
      }
      return roadName ? `Sigue por ${roadName}` : 'Continúa por la vía';
  }
}

/**
 * Renders the active route polyline on the OpenStreetMap / Leaflet canvas using
 * OSRM (OpenStreetMap Routing Machine), with a direct geodesic coastal navigation
 * overlay for LACUSTRE mode.
 */
export const RoutePolylineOverlay: React.FC<{
  origin: MapPlacePoint | null;
  destination: MapPlacePoint | null;
  travelMode: RouteTravelMode;
  onRouteComputed: (summary: ComputedRouteSummary | null) => void;
  onRouteLoading: (loading: boolean) => void;
  onRouteError: (error: string | null) => void;
}> = ({
  origin,
  destination,
  travelMode,
  onRouteComputed,
  onRouteLoading,
  onRouteError,
}) => {
  const map = useLeafletMap();

  const layersRef = useRef<L.Polyline[]>([]);
  const lastFetchedKeyRef = useRef<string | null>(null);

  const originRef = useRef(origin);
  const destinationRef = useRef(destination);
  const onRouteComputedRef = useRef(onRouteComputed);
  const onRouteLoadingRef = useRef(onRouteLoading);
  const onRouteErrorRef = useRef(onRouteError);

  useEffect(() => {
    originRef.current = origin;
    destinationRef.current = destination;
    onRouteComputedRef.current = onRouteComputed;
    onRouteLoadingRef.current = onRouteLoading;
    onRouteErrorRef.current = onRouteError;
  });

  // Serialize endpoints to primitives so object references never trigger duplicate fetches
  const originKey = origin ? `${origin.lat.toFixed(6)},${origin.lng.toFixed(6)}` : '';
  const destinationKey = destination
    ? `${destination.lat.toFixed(6)},${destination.lng.toFixed(6)}`
    : '';
  const destinationLabel = destination?.label ?? '';

  useEffect(() => {
    const clearPolylines = () => {
      layersRef.current.forEach((p) => p.remove());
      layersRef.current = [];
    };

    if (!originKey || !destinationKey) {
      clearPolylines();
      lastFetchedKeyRef.current = null;
      onRouteComputedRef.current(null);
      onRouteErrorRef.current(null);
      onRouteLoadingRef.current(false);
      return;
    }

    if (!map) {
      clearPolylines();
      onRouteLoadingRef.current(false);
      return;
    }

    const currentOrigin = originRef.current;
    const currentDest = destinationRef.current;
    if (!currentOrigin || !currentDest) return;

    // Mode: Marítimo / Costero (Direct coastal navigation line across Golfo de Venezuela / Morrocoy / Paraguaná)
    if (travelMode === 'LACUSTRE') {
      clearPolylines();
      lastFetchedKeyRef.current = null;

      const km = distanceKm(currentOrigin, currentDest);
      const meters = km * 1000;
      const nauticalMiles = km / 1.852;
      const speedKmh = 40;
      const durationMs = Math.max(60_000, (km / speedKmh) * 3_600_000);

      const latLngs: L.LatLngExpression[] = [
        [currentOrigin.lat, currentOrigin.lng],
        [currentDest.lat, currentDest.lng],
      ];

      const casing = L.polyline(latLngs, {
        color: '#0C4A6E',
        weight: 7,
        opacity: 0.55,
        interactive: false,
      }).addTo(map);

      const dashed = L.polyline(latLngs, {
        color: '#38BDF8',
        weight: 3.5,
        opacity: 0.96,
        dashArray: '10 10',
        interactive: false,
      }).addTo(map);

      layersRef.current = [casing, dashed];

      const bounds = L.latLngBounds(latLngs);
      map.fitBounds(bounds, { padding: [76, 76], maxZoom: 15 });

      onRouteLoadingRef.current(false);
      onRouteErrorRef.current(null);
      onRouteComputedRef.current({
        distanceMeters: meters,
        durationMillis: durationMs,
        distanceText: `${km.toFixed(1)} km (${nauticalMiles.toFixed(1)} MN)`,
        durationText: `${formatDurationMillis(durationMs)} (patrullera ~22 kn)`,
        isDirectLine: true,
        nauticalMiles,
        steps: [
          {
            instruction: `Navegación directa rumbo a ${destinationLabel || currentDest.label}`,
            distanceText: `${nauticalMiles.toFixed(1)} MN`,
          },
        ],
      });

      return () => {
        clearPolylines();
      };
    }

    const requestKey = `${originKey}->${destinationKey}:${travelMode}`;
    if (lastFetchedKeyRef.current === requestKey && layersRef.current.length > 0) {
      onRouteLoadingRef.current(false);
      return;
    }

    const controller = new AbortController();
    let cancelled = false;

    clearPolylines();
    lastFetchedKeyRef.current = null;
    onRouteErrorRef.current(null);
    onRouteLoadingRef.current(true);

    const osrmProfile = travelMode === 'WALKING' ? 'foot' : 'driving';
    const url = `https://router.project-osrm.org/route/v1/${osrmProfile}/${currentOrigin.lng.toFixed(6)},${currentOrigin.lat.toFixed(6)};${currentDest.lng.toFixed(6)},${currentDest.lat.toFixed(6)}?overview=full&geometries=geojson&steps=true`;

    fetch(url, { signal: controller.signal })
      .then((res) => {
        if (!res.ok) {
          throw new Error(`OSRM HTTP ${res.status}`);
        }
        return res.json() as Promise<OsrmRouteResponse>;
      })
      .then((data) => {
        if (cancelled) return;
        lastFetchedKeyRef.current = requestKey;
        onRouteLoadingRef.current(false);

        const primary = data.routes?.[0];
        const coords = primary?.geometry?.coordinates;
        if (!primary || !coords || coords.length < 2) {
          onRouteComputedRef.current(null);
          onRouteErrorRef.current(
            'No se encontró una ruta vial en OpenStreetMap entre ambos puntos. Usa el modo Marítimo / Línea Directa para zona rural, costera o Paraguaná/Morrocoy.'
          );
          return;
        }

        const latLngs: L.LatLngExpression[] = coords.map(([lng, lat]) => [lat, lng]);
        const routeColor =
          travelMode === 'TWO_WHEELER'
            ? '#F59E0B'
            : travelMode === 'WALKING'
              ? '#38BDF8'
              : '#10B981';

        const casing = L.polyline(latLngs, {
          color: '#0B1117',
          weight: 8,
          opacity: 0.65,
          interactive: false,
        }).addTo(map);

        const mainLine = L.polyline(latLngs, {
          color: routeColor,
          weight: 5,
          opacity: 0.96,
          dashArray: travelMode === 'WALKING' ? '6 8' : undefined,
          interactive: false,
        }).addTo(map);

        layersRef.current = [casing, mainLine];

        const bounds = L.latLngBounds(latLngs);
        map.fitBounds(bounds, { padding: [76, 76], maxZoom: 16 });

        const distanceMeters = primary.distance ?? 0;
        const rawDurationMs = (primary.duration ?? 0) * 1000;
        const durationMillis =
          travelMode === 'TWO_WHEELER'
            ? Math.max(60_000, Math.round(rawDurationMs * 0.88))
            : Math.max(60_000, Math.round(rawDurationMs));

        const steps: ComputedRouteStep[] = [];
        for (const leg of primary.legs ?? []) {
          for (const st of leg.steps ?? []) {
            const instruction = formatOsrmStepInstruction(st);
            if (!instruction) continue;
            steps.push({
              instruction,
              distanceText: st.distance > 0 ? formatDistanceMeters(st.distance) : '',
            });
          }
        }

        onRouteComputedRef.current({
          distanceMeters,
          durationMillis,
          distanceText: formatDistanceMeters(distanceMeters),
          durationText: formatDurationMillis(durationMillis),
          isDirectLine: false,
          steps,
        });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (err instanceof DOMException && err.name === 'AbortError') return;
        lastFetchedKeyRef.current = requestKey;
        onRouteLoadingRef.current(false);
        onRouteComputedRef.current(null);
        console.warn('Error calculando ruta con OpenStreetMap / OSRM:', err);
        onRouteErrorRef.current(
          'No se pudo calcular la ruta vial en OpenStreetMap en este momento. Puedes usar "Trazar Línea Directa / Marítima" para distancia y rumbo inmediatos.'
        );
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [map, originKey, destinationKey, destinationLabel, travelMode]);

  useEffect(() => {
    return () => {
      layersRef.current.forEach((p) => p.remove());
      layersRef.current = [];
    };
  }, []);

  return null;
};

interface NominatimResult {
  place_id: number;
  display_name: string;
  name?: string;
  lat: string;
  lon: string;
  boundingbox?: [string, string, string, string];
}

interface SuggestionItem {
  id: string;
  source: 'coords' | 'cuadrante' | 'unit' | 'commission' | 'sector' | 'osm';
  title: string;
  subtitle: string;
  badge?: string;
  point: MapPlacePoint;
  cuadrante?: CuadrantePaz;
  zoneUnit?: ZoneUnit;
}

interface PlaceAutocompleteInputProps {
  value: string;
  placeholder: string;
  onChangeText: (text: string) => void;
  onSelectPoint: (point: MapPlacePoint) => void;
  onSelectCuadrante?: (cuadrante: CuadrantePaz) => void;
  onSelectZoneUnit?: (unit: ZoneUnit) => void;
  commissions: Commission[];
  cuadrantes?: CuadrantePaz[];
  zoneUnits?: ZoneUnit[];
  icon?: React.ReactNode;
  ariaLabel: string;
  onClear?: () => void;
}

/**
 * Combines instant local matches (GPS coordinates, Cuadrantes de Paz, ZoneUnits / Commanders,
 * active commissions, Falcón sectors) with debounced OpenStreetMap Nominatim search biased to Estado Falcón.
 */
const PlaceAutocompleteInput: React.FC<PlaceAutocompleteInputProps> = ({
  value,
  placeholder,
  onChangeText,
  onSelectPoint,
  onSelectCuadrante,
  onSelectZoneUnit,
  commissions,
  cuadrantes = [],
  zoneUnits = [],
  icon,
  ariaLabel,
  onClear,
}) => {
  const [focused, setFocused] = useState(false);
  const [osmSuggestions, setOsmSuggestions] = useState<SuggestionItem[]>([]);
  const [loadingPlaces, setLoadingPlaces] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const lastFetchedKeyRef = useRef<string | null>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setFocused(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const resetSearch = useCallback(() => {
    lastFetchedKeyRef.current = null;
    setOsmSuggestions([]);
    setLoadingPlaces(false);
  }, []);

  const trimmedQuery = value.trim();

  // Debounced OpenStreetMap Nominatim query biased to Estado Falcón, Venezuela
  useEffect(() => {
    if (!focused || trimmedQuery.length < 3 || parseDirectCoordinates(trimmedQuery)) {
      if (trimmedQuery === '') {
        lastFetchedKeyRef.current = null;
      }
      setOsmSuggestions([]);
      setLoadingPlaces(false);
      return;
    }

    const requestKey = trimmedQuery.toLowerCase();
    if (lastFetchedKeyRef.current === requestKey) {
      return;
    }

    let cancelled = false;
    let completed = false;
    const controller = new AbortController();

    const timerId = window.setTimeout(() => {
      if (cancelled) return;
      lastFetchedKeyRef.current = requestKey;
      setLoadingPlaces(true);

      const params = new URLSearchParams({
        format: 'jsonv2',
        addressdetails: '1',
        limit: '6',
        countrycodes: 've',
        viewbox: FALCON_NOMINATIM_VIEWBOX,
        'accept-language': 'es',
        q: trimmedQuery,
      });

      fetch(`https://nominatim.openstreetmap.org/search?${params.toString()}`, {
        signal: controller.signal,
        headers: {
          Accept: 'application/json',
        },
      })
        .then((res) => {
          if (!res.ok) throw new Error(`Nominatim HTTP ${res.status}`);
          return res.json() as Promise<NominatimResult[]>;
        })
        .then((results) => {
          if (cancelled) return;
          completed = true;
          const mapped: SuggestionItem[] = (Array.isArray(results) ? results : [])
            .map((item) => {
              const lat = Number(item.lat);
              const lng = Number(item.lon);
              if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;

              const parts = item.display_name.split(',').map((s) => s.trim()).filter(Boolean);
              const mainTitle = item.name?.trim() || parts[0] || trimmedQuery;
              const secondary = parts.slice(1, 4).join(', ') || 'Estado Falcón, Venezuela';

              let viewport: LatLngBoundsLiteral | null = null;
              if (item.boundingbox && item.boundingbox.length === 4) {
                const south = Number(item.boundingbox[0]);
                const north = Number(item.boundingbox[1]);
                const west = Number(item.boundingbox[2]);
                const east = Number(item.boundingbox[3]);
                if (
                  Number.isFinite(south) &&
                  Number.isFinite(north) &&
                  Number.isFinite(west) &&
                  Number.isFinite(east) &&
                  Math.abs(north - south) > 0.0005 &&
                  Math.abs(east - west) > 0.0005
                ) {
                  viewport = [
                    [south, west],
                    [north, east],
                  ];
                }
              }

              return {
                id: `osm_${item.place_id}`,
                source: 'osm' as const,
                title: mainTitle,
                subtitle: secondary,
                point: {
                  label: mainTitle,
                  address: item.display_name,
                  lat: Number(lat.toFixed(6)),
                  lng: Number(lng.toFixed(6)),
                  viewport,
                },
              };
            })
            .filter((x): x is NonNullable<typeof x> => x !== null);

          setOsmSuggestions(mapped);
          setLoadingPlaces(false);
        })
        .catch((err: unknown) => {
          if (cancelled) return;
          if (err instanceof DOMException && err.name === 'AbortError') return;
          completed = true;
          setOsmSuggestions([]);
          setLoadingPlaces(false);
          console.warn('Error en búsqueda OpenStreetMap Nominatim:', err);
        });
    }, 400);

    return () => {
      cancelled = true;
      controller.abort();
      window.clearTimeout(timerId);
      if (!completed && lastFetchedKeyRef.current === requestKey) {
        lastFetchedKeyRef.current = null;
        setLoadingPlaces(false);
      }
    };
  }, [trimmedQuery, focused]);

  // Build local instant matches (coordinates, active commissions, Falcón sectors)
  const localSuggestions: SuggestionItem[] = [];
  const q = trimmedQuery.toLowerCase();

  const directCoords = parseDirectCoordinates(value);
  if (directCoords) {
    localSuggestions.push({
      id: 'direct_coords',
      source: 'coords',
      title: `Ir a coordenadas ${formatCoords(directCoords.lat, directCoords.lng)}`,
      subtitle: 'Coordenada GPS directa',
      point: {
        label: formatCoords(directCoords.lat, directCoords.lng),
        address: 'Coordenada GPS directa',
        lat: directCoords.lat,
        lng: directCoords.lng,
      },
    });
  }

  if (q.length >= 1) {
    // 1. Cuadrantes de Paz (search by code P-01 / CUPAZ-*, sector, municipality, or organism)
    cuadrantes
      .filter((c) => {
        const shortCode = getCuadranteShortCode(c).toLowerCase();
        return (
          c.codigo.toLowerCase().includes(q) ||
          shortCode.includes(q) ||
          c.nombre.toLowerCase().includes(q) ||
          c.sectores.toLowerCase().includes(q) ||
          c.municipio.toLowerCase().includes(q) ||
          c.organismo.toLowerCase().includes(q)
        );
      })
      .slice(0, 5)
      .forEach((c) => {
        const shortCode = getCuadranteShortCode(c);
        const respUnit = findResponsibleUnitForCuadrante(c, zoneUnits);
        const cmdText = respUnit
          ? `${respUnit.codigo} · Cmdte: ${formatUnitCommander(respUnit)}`
          : c.organismo;
        localSuggestions.push({
          id: `cuad_${c.codigo}`,
          source: 'cuadrante',
          badge: `${shortCode} · ${CUADRANTE_TYPE_LABELS[c.tipo]}`,
          title: `${c.codigo} (${c.municipio}) — ${c.sectores}`,
          subtitle: `${cmdText} · Tel: ${c.telefonoVen911}`,
          cuadrante: c,
          point: {
            label: `${c.codigo} — ${c.municipio}`,
            address: `${c.sectores} · ${cmdText}`,
            lat: c.lat,
            lng: c.lng,
          },
        });
      });

    // 2. Unidades / Cadena de Mando (search by codigo, nombre, comandante, municipio, parroquia, organismo)
    zoneUnits
      .filter((u) => {
        const osc = resolveZoneUnitOsc(u);
        const fullCmd = formatUnitCommander(u).toLowerCase();
        return (
          u.codigo.toLowerCase().includes(q) ||
          u.nombre.toLowerCase().includes(q) ||
          fullCmd.includes(q) ||
          u.municipio.toLowerCase().includes(q) ||
          (u.parroquia ?? '').toLowerCase().includes(q) ||
          u.sector.toLowerCase().includes(q) ||
          osc.shortLabel.toLowerCase().includes(q) ||
          osc.id.toLowerCase().includes(q)
        );
      })
      .slice(0, 5)
      .forEach((u) => {
        const osc = resolveZoneUnitOsc(u);
        const cmd = formatUnitCommander(u);
        localSuggestions.push({
          id: `unit_${u.id}`,
          source: 'unit',
          badge: `${osc.shortLabel} · ${u.codigo}`,
          title: `${u.codigo} — ${u.nombre}`,
          subtitle: `Cmdte: ${cmd} · ${u.municipio}${u.parroquia ? ` (${u.parroquia})` : ''}${u.telefono ? ` · ${u.telefono}` : ''}`,
          zoneUnit: u,
          point: {
            label: `${u.codigo} — ${u.nombre}`,
            address: `Cmdte: ${cmd} · ${u.sector}, ${u.municipio}`,
            lat: u.lat,
            lng: u.lng,
          },
        });
      });

    commissions
      .filter(
        (c) =>
          c.codigo.toLowerCase().includes(q) ||
          c.nombre.toLowerCase().includes(q) ||
          c.sector.toLowerCase().includes(q) ||
          c.jefeNombre.toLowerCase().includes(q)
      )
      .slice(0, 3)
      .forEach((c) => {
        localSuggestions.push({
          id: `comm_${c.id}`,
          source: 'commission',
          title: `${c.codigo} — ${c.sector}`,
          subtitle: `${c.jefeGrado} ${c.jefeNombre} (${c.modalidad})`,
          point: {
            label: `${c.codigo} — ${c.sector}`,
            address: `${c.nombre} · ${c.jefeGrado} ${c.jefeNombre}`,
            lat: c.lat,
            lng: c.lng,
          },
        });
      });

    TRUJILLO_SECTORS.filter(
      (s) => s.label.toLowerCase().includes(q) || s.municipio.toLowerCase().includes(q)
    )
      .slice(0, 4)
      .forEach((s) => {
        localSuggestions.push({
          id: `sec_${s.label}`,
          source: 'sector',
          title: s.label,
          subtitle: `Municipio ${s.municipio} · ${s.modalidad === 'lacustre' ? 'Marítimo / Costero' : 'Terrestre'}`,
          point: {
            label: s.label,
            address: `Municipio ${s.municipio}, Estado Falcón`,
            lat: s.lat,
            lng: s.lng,
          },
        });
      });
  } else if (focused) {
    TRUJILLO_SECTORS.slice(0, 5).forEach((s) => {
      localSuggestions.push({
        id: `sec_default_${s.label}`,
        source: 'sector',
        title: s.label,
        subtitle: `Municipio ${s.municipio}`,
        point: {
          label: s.label,
          address: `Municipio ${s.municipio}, Estado Falcón`,
          lat: s.lat,
          lng: s.lng,
        },
      });
    });
  }

  const allSuggestions: SuggestionItem[] = [...localSuggestions, ...osmSuggestions];

  const handlePickSuggestion = useCallback(
    (item: SuggestionItem) => {
      setFocused(false);
      onChangeText(item.point.label);
      if (item.source === 'cuadrante' && item.cuadrante && onSelectCuadrante) {
        onSelectCuadrante(item.cuadrante);
      } else if (item.source === 'unit' && item.zoneUnit && onSelectZoneUnit) {
        onSelectZoneUnit(item.zoneUnit);
      } else {
        onSelectPoint(item.point);
      }
      if (item.source === 'osm') {
        resetSearch();
      }
    },
    [onChangeText, onSelectPoint, onSelectCuadrante, onSelectZoneUnit, resetSearch]
  );

  return (
    <div ref={containerRef} className="relative">
      <div className="relative flex items-center">
        <span className="absolute left-2.5 text-slate-400 pointer-events-none">
          {icon || <Search className="w-3.5 h-3.5" />}
        </span>
        <input
          type="text"
          aria-label={ariaLabel}
          value={value}
          onFocus={() => setFocused(true)}
          onChange={(e) => onChangeText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && allSuggestions.length > 0) {
              e.preventDefault();
              handlePickSuggestion(allSuggestions[0]);
            }
          }}
          placeholder={placeholder}
          className="w-full bg-[#0B1117] border border-slate-700/90 focus:border-emerald-500 rounded-md pl-8 pr-7 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none"
        />
        {loadingPlaces ? (
          <Loader2 className="w-3.5 h-3.5 text-emerald-400 animate-spin absolute right-2" />
        ) : value ? (
          <button
            type="button"
            onClick={() => {
              onChangeText('');
              resetSearch();
              onClear?.();
            }}
            className="absolute right-2 text-slate-500 hover:text-slate-200 cursor-pointer"
            aria-label="Limpiar búsqueda"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        ) : null}
      </div>

      {focused && allSuggestions.length > 0 && (
        <div className="absolute left-0 right-0 top-full mt-1 bg-[#0E151E] border border-slate-700 rounded-md shadow-2xl max-h-60 overflow-y-auto z-40 divide-y divide-slate-800/80">
          {allSuggestions.map((item) => (
            <button
              key={item.id}
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                handlePickSuggestion(item);
              }}
              className="w-full px-2.5 py-2 text-left hover:bg-[#192434] transition-colors flex items-start gap-2 cursor-pointer"
            >
              <span className="mt-0.5 shrink-0">
                {item.source === 'cuadrante' ? (
                  <Shield className="w-3.5 h-3.5 text-teal-400" />
                ) : item.source === 'unit' ? (
                  <Users className="w-3.5 h-3.5 text-amber-400" />
                ) : item.source === 'commission' ? (
                  <Navigation className="w-3.5 h-3.5 text-emerald-400" />
                ) : item.source === 'coords' ? (
                  <Crosshair className="w-3.5 h-3.5 text-cyan-400" />
                ) : item.source === 'sector' ? (
                  <MapPin className="w-3.5 h-3.5 text-amber-400" />
                ) : (
                  <MapPin className="w-3.5 h-3.5 text-sky-400" />
                )}
              </span>
              <div className="min-w-0 flex-1">
                {item.badge && (
                  <span
                    className={`inline-block mb-0.5 px-1.5 py-0.2 rounded text-[9px] font-bold uppercase font-mono ${
                      item.source === 'cuadrante'
                        ? 'bg-teal-950 text-teal-300 border border-teal-500/40'
                        : 'bg-amber-950 text-amber-300 border border-amber-500/40'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
                <div className="text-xs font-medium text-slate-100 truncate">{item.title}</div>
                <div className="text-[10px] text-slate-400 truncate">{item.subtitle}</div>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

interface MapSearchAndRoutePanelProps {
  open: boolean;
  routeModeActive: boolean;
  onClose: () => void;
  onToggleRoutePanel: (active: boolean) => void;
  searchedPlace: MapPlacePoint | null;
  onSelectSearchedPlace: (point: MapPlacePoint | null) => void;
  routeOrigin: MapPlacePoint | null;
  routeDestination: MapPlacePoint | null;
  travelMode: RouteTravelMode;
  routeSummary: ComputedRouteSummary | null;
  routeLoading: boolean;
  routeError: string | null;
  onChangeOrigin: (point: MapPlacePoint | null) => void;
  onChangeDestination: (point: MapPlacePoint | null) => void;
  onChangeTravelMode: (mode: RouteTravelMode) => void;
  onClearRoute: () => void;
  onSwapEndpoints: () => void;
  commissions: Commission[];
  cuadrantes?: CuadrantePaz[];
  zoneUnits?: ZoneUnit[];
  onSelectCuadrante?: (cuadrante: CuadrantePaz) => void;
  onSelectZoneUnit?: (unit: ZoneUnit) => void;
  selectedCommission: Commission | null;
  myLiveCoords: { lat: number; lng: number } | null;
  canOperate?: boolean;
  onMarkIncidentAtPlace: (coords: { lat: number; lng: number }) => void;
  onMarkPatrolAtPlace: (coords: { lat: number; lng: number }) => void;
}

export const MapSearchAndRoutePanel: React.FC<MapSearchAndRoutePanelProps> = ({
  open,
  routeModeActive,
  onClose,
  onToggleRoutePanel,
  searchedPlace,
  onSelectSearchedPlace,
  routeOrigin,
  routeDestination,
  travelMode,
  routeSummary,
  routeLoading,
  routeError,
  onChangeOrigin,
  onChangeDestination,
  onChangeTravelMode,
  onClearRoute,
  onSwapEndpoints,
  commissions,
  cuadrantes = [],
  zoneUnits = [],
  onSelectCuadrante,
  onSelectZoneUnit,
  selectedCommission,
  myLiveCoords,
  canOperate = true,
  onMarkIncidentAtPlace,
  onMarkPatrolAtPlace,
}) => {
  const map = useLeafletMap();
  const [searchText, setSearchText] = useState('');
  const [originText, setOriginText] = useState('');
  const [destText, setDestText] = useState('');
  const [gpsLocating, setGpsLocating] = useState(false);
  const [stepsExpanded, setStepsExpanded] = useState(false);

  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = panelRef.current;
    if (!el || !open) return;
    L.DomEvent.disableClickPropagation(el);
    L.DomEvent.disableScrollPropagation(el);
  }, [open]);

  // Keep text inputs synced when origin/destination are set externally (e.g. from map popup)
  useEffect(() => {
    setOriginText(routeOrigin?.label ?? '');
  }, [routeOrigin]);

  useEffect(() => {
    setDestText(routeDestination?.label ?? '');
  }, [routeDestination]);

  const handleSearchPick = useCallback(
    (point: MapPlacePoint) => {
      onSelectSearchedPlace(point);
      if (map) {
        if (point.viewport) {
          const bounds = L.latLngBounds(point.viewport);
          map.fitBounds(bounds, { padding: [48, 48], maxZoom: 16 });
        } else {
          map.setView([point.lat, point.lng], 15, { animate: true });
        }
      }
    },
    [map, onSelectSearchedPlace]
  );

  const handleUseMyGpsAsOrigin = useCallback(() => {
    if (myLiveCoords) {
      onChangeOrigin({
        label: 'Mi Posición GPS Actual',
        address: formatCoords(myLiveCoords.lat, myLiveCoords.lng),
        lat: myLiveCoords.lat,
        lng: myLiveCoords.lng,
      });
      return;
    }
    if (!navigator.geolocation) return;
    setGpsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGpsLocating(false);
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        onChangeOrigin({
          label: 'Mi Posición GPS Actual',
          address: formatCoords(lat, lng),
          lat,
          lng,
        });
      },
      () => {
        setGpsLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }, [myLiveCoords, onChangeOrigin]);

  const handleRouteToSearchedPlace = useCallback(() => {
    if (!searchedPlace) return;
    if (!routeOrigin) {
      if (myLiveCoords) {
        onChangeOrigin({
          label: 'Mi Posición GPS Actual',
          address: formatCoords(myLiveCoords.lat, myLiveCoords.lng),
          lat: myLiveCoords.lat,
          lng: myLiveCoords.lng,
        });
      } else if (selectedCommission) {
        onChangeOrigin({
          label: `${selectedCommission.codigo} — ${selectedCommission.sector}`,
          address: `${selectedCommission.jefeGrado} ${selectedCommission.jefeNombre}`,
          lat: selectedCommission.lat,
          lng: selectedCommission.lng,
        });
      } else {
        onChangeOrigin(HQ_POINT);
      }
    }
    onChangeDestination(searchedPlace);
    onToggleRoutePanel(true);
  }, [
    searchedPlace,
    routeOrigin,
    myLiveCoords,
    selectedCommission,
    onChangeOrigin,
    onChangeDestination,
    onToggleRoutePanel,
  ]);

  if (!open) return null;

  const osmExternalUrl =
    routeOrigin && routeDestination
      ? `https://www.openstreetmap.org/directions?engine=${
          travelMode === 'WALKING' ? 'fossgis_osrm_foot' : 'fossgis_osrm_car'
        }&route=${routeOrigin.lat}%2C${routeOrigin.lng}%3B${routeDestination.lat}%2C${routeDestination.lng}`
      : null;

  return (
    <div
      ref={panelRef}
      onClick={(e) => e.stopPropagation()}
      className="absolute top-3 left-3 z-[1005] w-[min(360px,calc(100%-24px))] bg-[#111822]/96 backdrop-blur-md border border-slate-700/90 rounded-lg shadow-2xl overflow-visible"
    >
      {/* Mode Header Tabs */}
      <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-slate-800 bg-[#0E151E]/95 rounded-t-lg">
        <div className="flex items-center gap-1 bg-[#0B1117] border border-slate-800 rounded p-0.5">
          <button
            type="button"
            onClick={() => onToggleRoutePanel(false)}
            className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded transition-colors cursor-pointer ${
              !routeModeActive ? 'bg-emerald-700 text-white' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Search className="w-3 h-3" />
            Buscar Sitio
          </button>
          <button
            type="button"
            onClick={() => onToggleRoutePanel(true)}
            className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded transition-colors cursor-pointer ${
              routeModeActive ? 'bg-emerald-700 text-white' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <RouteIcon className="w-3 h-3" />
            Trazar Ruta
          </button>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1 text-slate-400 hover:text-white cursor-pointer"
          aria-label="Ocultar buscador y rutas"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* MODE A: PLACE SEARCH */}
      {!routeModeActive ? (
        <div className="p-3 space-y-2.5">
          <PlaceAutocompleteInput
            ariaLabel="Buscar sector, cuadrante, unidad o comandante"
            value={searchText}
            onChangeText={setSearchText}
            onSelectPoint={handleSearchPick}
            onSelectCuadrante={(q) => {
              onSelectCuadrante?.(q);
              if (map) {
                map.setView([q.lat, q.lng], 14, { animate: true });
              }
            }}
            onSelectZoneUnit={(u) => {
              onSelectZoneUnit?.(u);
              if (map) {
                map.setView([u.lat, u.lng], 15, { animate: true });
              }
            }}
            placeholder="Buscar sector, cuadrante (P-01), unidad (CCP-01) o comandante..."
            commissions={commissions}
            cuadrantes={cuadrantes}
            zoneUnits={zoneUnits}
            onClear={() => onSelectSearchedPlace(null)}
          />

          {searchedPlace && (
            <div className="bg-[#0B1117] border border-slate-800 rounded-md p-2.5 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-bold text-white truncate">
                    {searchedPlace.label}
                  </div>
                  {searchedPlace.address && (
                    <div className="text-[11px] text-slate-400 line-clamp-2">
                      {searchedPlace.address}
                    </div>
                  )}
                  <div className="font-mono-tabular text-[10px] text-emerald-400 mt-0.5">
                    {formatCoords(searchedPlace.lat, searchedPlace.lng)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onSelectSearchedPlace(null);
                    setSearchText('');
                  }}
                  className="text-slate-500 hover:text-slate-300 cursor-pointer shrink-0"
                  aria-label="Quitar marcador de búsqueda"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className={canOperate ? 'grid grid-cols-3 gap-1.5' : 'grid grid-cols-1 gap-1.5'}>
                <button
                  type="button"
                  onClick={handleRouteToSearchedPlace}
                  className="inline-flex items-center justify-center gap-1 py-1.5 px-2 text-[11px] font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded cursor-pointer"
                >
                  <RouteIcon className="w-3 h-3" />
                  Trazar Ruta
                </button>
                {canOperate && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        onMarkIncidentAtPlace({ lat: searchedPlace.lat, lng: searchedPlace.lng })
                      }
                      className="py-1.5 px-2 text-[11px] font-semibold bg-amber-700/90 hover:bg-amber-600 text-white rounded cursor-pointer"
                    >
                      Novedad
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onMarkPatrolAtPlace({ lat: searchedPlace.lat, lng: searchedPlace.lng })
                      }
                      className="py-1.5 px-2 text-[11px] font-semibold bg-teal-700/90 hover:bg-teal-600 text-white rounded cursor-pointer"
                    >
                      Patrullado
                    </button>
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      ) : (
        /* MODE B: ROUTE PLANNER */
        <div className="p-3 space-y-2.5 max-h-[68vh] overflow-y-auto">
          {/* Origin Input + Quick Pickers */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-emerald-300">Origen (A)</span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={handleUseMyGpsAsOrigin}
                  disabled={gpsLocating}
                  className="px-1.5 py-0.5 text-[10px] font-semibold bg-[#192332] hover:bg-[#223044] border border-slate-700 text-cyan-300 rounded cursor-pointer"
                >
                  {gpsLocating ? 'GPS...' : 'Mi GPS'}
                </button>
                {selectedCommission && (
                  <button
                    type="button"
                    onClick={() =>
                      onChangeOrigin({
                        label: `${selectedCommission.codigo} — ${selectedCommission.sector}`,
                        address: `${selectedCommission.jefeGrado} ${selectedCommission.jefeNombre}`,
                        lat: selectedCommission.lat,
                        lng: selectedCommission.lng,
                      })
                    }
                    className="px-1.5 py-0.5 text-[10px] font-semibold bg-[#192332] hover:bg-[#223044] border border-slate-700 text-emerald-300 rounded cursor-pointer"
                  >
                    {selectedCommission.codigo}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onChangeOrigin(HQ_POINT)}
                  className="px-1.5 py-0.5 text-[10px] font-semibold bg-[#192332] hover:bg-[#223044] border border-slate-700 text-slate-300 rounded cursor-pointer"
                >
                  Sede SSC
                </button>
              </div>
            </div>
            <PlaceAutocompleteInput
              ariaLabel="Origen de la ruta"
              value={originText}
              onChangeText={setOriginText}
              onSelectPoint={onChangeOrigin}
              placeholder="Punto de partida, comisión o lat, lng..."
              commissions={commissions}
              icon={<span className="text-[10px] font-bold text-emerald-400">A</span>}
              onClear={() => onChangeOrigin(null)}
            />
          </div>

          {/* Destination Input + Swap */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-amber-300">Destino (B)</span>
              <button
                type="button"
                onClick={onSwapEndpoints}
                disabled={!routeOrigin && !routeDestination}
                className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-semibold bg-[#192332] hover:bg-[#223044] disabled:opacity-40 border border-slate-700 text-slate-300 rounded cursor-pointer"
              >
                <ArrowUpDown className="w-2.5 h-2.5" />
                Invertir A/B
              </button>
            </div>
            <PlaceAutocompleteInput
              ariaLabel="Destino de la ruta"
              value={destText}
              onChangeText={setDestText}
              onSelectPoint={onChangeDestination}
              placeholder="Buscar destino OSM, sector o lat, lng..."
              commissions={commissions}
              icon={<span className="text-[10px] font-bold text-amber-400">B</span>}
              onClear={() => onChangeDestination(null)}
            />
          </div>

          {/* Travel Mode Selector */}
          <div className="grid grid-cols-4 gap-1 bg-[#0B1117] border border-slate-800 rounded-md p-0.5">
            {(
              [
                { id: 'DRIVING', label: 'Patrulla', Icon: Car },
                { id: 'TWO_WHEELER', label: 'Moto', Icon: Bike },
                { id: 'WALKING', label: 'A Pie', Icon: Footprints },
                { id: 'LACUSTRE', label: 'Marítimo', Icon: Anchor },
              ] as const
            ).map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => onChangeTravelMode(id)}
                className={`flex flex-col items-center justify-center gap-0.5 py-1.5 text-[10px] font-semibold rounded transition-colors cursor-pointer ${
                  travelMode === id
                    ? id === 'LACUSTRE'
                      ? 'bg-sky-700 text-white'
                      : 'bg-emerald-700 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{label}</span>
              </button>
            ))}
          </div>

          {/* Route Loading / Error / Summary */}
          {routeLoading && (
            <div className="flex items-center gap-2 text-xs text-emerald-300 bg-[#0B1117] border border-slate-800 rounded-md p-2.5">
              <Loader2 className="w-4 h-4 animate-spin shrink-0" />
              Calculando ruta óptima (OpenStreetMap / OSRM)...
            </div>
          )}

          {routeError && (
            <div className="bg-amber-950/50 border border-amber-500/50 rounded-md p-2.5 text-[11px] text-amber-200 space-y-2">
              <div>{routeError}</div>
              {travelMode !== 'LACUSTRE' && (
                <button
                  type="button"
                  onClick={() => onChangeTravelMode('LACUSTRE')}
                  className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold bg-sky-700 hover:bg-sky-600 text-white rounded cursor-pointer"
                >
                  <Anchor className="w-3 h-3" />
                  Trazar Línea Directa / Marítima
                </button>
              )}
            </div>
          )}

          {routeSummary && !routeLoading && (
            <div className="bg-[#0B1117] border border-emerald-500/40 rounded-md p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="font-mono-tabular text-base font-bold text-white leading-none">
                    {routeSummary.distanceText}
                  </div>
                  <div className="text-xs text-emerald-300 font-semibold mt-0.5">
                    Tiempo est.: {routeSummary.durationText}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onClearRoute}
                  className="px-2 py-1 text-[11px] font-medium bg-[#192332] hover:bg-[#243247] text-slate-300 rounded cursor-pointer"
                >
                  Limpiar
                </button>
              </div>

              {routeSummary.steps.length > 0 && (
                <div className="border-t border-slate-800 pt-2">
                  <button
                    type="button"
                    onClick={() => setStepsExpanded((v) => !v)}
                    className="w-full flex items-center justify-between text-[11px] font-semibold text-slate-300 hover:text-white cursor-pointer"
                  >
                    <span>Indicaciones ({routeSummary.steps.length} tramos)</span>
                    {stepsExpanded ? (
                      <ChevronUp className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" />
                    )}
                  </button>
                  {stepsExpanded && (
                    <ol className="mt-2 space-y-1.5 max-h-40 overflow-y-auto pr-1 text-[11px] text-slate-300 list-decimal list-inside">
                      {routeSummary.steps.map((step, i) => (
                        <li key={i} className="leading-snug">
                          <span>{step.instruction}</span>
                          {step.distanceText && (
                            <span className="font-mono-tabular text-slate-500 ml-1">
                              ({step.distanceText})
                            </span>
                          )}
                        </li>
                      ))}
                    </ol>
                  )}
                </div>
              )}

              {osmExternalUrl && (
                <a
                  href={osmExternalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full inline-flex items-center justify-center gap-1.5 py-1.5 px-3 text-[11px] font-semibold bg-[#162332] hover:bg-[#1E3044] border border-slate-700 text-sky-200 rounded transition-colors"
                >
                  <ExternalLink className="w-3 h-3" />
                  Abrir Ruta en OpenStreetMap
                </a>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
