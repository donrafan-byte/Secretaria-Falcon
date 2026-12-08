import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useMap, useMapsLibrary } from '@vis.gl/react-google-maps';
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
  X,
} from 'lucide-react';
import { TRUJILLO_SECTORS, type Commission } from '../types/operations';
import { distanceKm, formatCoords, parseGeographicCoords } from '../lib/geo';
import {
  dispatchGmpQuotaExceeded,
  isGoogleMapsQuotaError,
} from '../lib/googleMaps';

export interface MapPlacePoint {
  label: string;
  address?: string;
  lat: number;
  lng: number;
  viewport?: google.maps.LatLngBoundsLiteral | null;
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

type ComputeRoutesPromise = ReturnType<
  typeof google.maps.routes.Route.computeRoutes
>;

const HQ_POINT: MapPlacePoint = {
  label: 'Sede Secretaría de Seguridad Ciudadana Falcón (Coro)',
  address: 'Av. Independencia / Centro de Coro, Municipio Miranda, Estado Falcón',
  lat: 11.4045,
  lng: -69.6734,
};

// Geographic bounding box covering Estado Falcón, Venezuela for Places (New) autocomplete bias
const FALCON_PLACES_BIAS: google.maps.LatLngBoundsLiteral = {
  north: 12.25,
  south: 10.25,
  east: -68.15,
  west: -71.35,
};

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

/**
 * Renders the active route polyline on the Google Map using the modern Routes API
 * (`routesLib.Route.computeRoutes` + `primaryRoute.createPolylines()`), with a
 * direct geodesic maritime/lake navigation overlay for LACUSTRE mode.
 *
 * Ref: https://developers.google.com/maps/documentation/javascript/routes?utm_campaign=gmp_mcp_codeassist_v1_aistudio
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
  const map = useMap();
  const routesLib = useMapsLibrary('routes');

  const polylinesRef = useRef<google.maps.Polyline[]>([]);
  const lastFetchedKeyRef = useRef<string | null>(null);
  const inFlightRef = useRef<{
    key: string;
    promise: ComputeRoutesPromise;
  } | null>(null);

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

  // Serialize endpoints to primitives so object references never trigger duplicate API calls
  const originKey = origin ? `${origin.lat.toFixed(6)},${origin.lng.toFixed(6)}` : '';
  const destinationKey = destination
    ? `${destination.lat.toFixed(6)},${destination.lng.toFixed(6)}`
    : '';
  const destinationLabel = destination?.label ?? '';

  useEffect(() => {
    const clearPolylines = () => {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
    };

    if (!originKey || !destinationKey) {
      clearPolylines();
      lastFetchedKeyRef.current = null;
      inFlightRef.current = null;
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
      inFlightRef.current = null;

      const km = distanceKm(currentOrigin, currentDest);
      const meters = km * 1000;
      const nauticalMiles = km / 1.852;
      const speedKmh = 40;
      const durationMs = Math.max(60_000, (km / speedKmh) * 3_600_000);

      const path: google.maps.LatLngLiteral[] = [
        { lat: currentOrigin.lat, lng: currentOrigin.lng },
        { lat: currentDest.lat, lng: currentDest.lng },
      ];

      const casing = new google.maps.Polyline({
        map,
        path,
        clickable: false,
        strokeColor: '#0C4A6E',
        strokeWeight: 7,
        strokeOpacity: 0.55,
        geodesic: true,
        zIndex: 20,
      });

      const dashed = new google.maps.Polyline({
        map,
        path,
        clickable: false,
        strokeOpacity: 0,
        geodesic: true,
        icons: [
          {
            icon: {
              path: 'M 0,-1 0,1',
              strokeColor: '#38BDF8',
              strokeOpacity: 0.96,
              strokeWeight: 3.5,
              scale: 4,
            },
            offset: '0',
            repeat: '18px',
          },
        ],
        zIndex: 21,
      });

      polylinesRef.current = [casing, dashed];

      const bounds = new google.maps.LatLngBounds();
      bounds.extend({ lat: currentOrigin.lat, lng: currentOrigin.lng });
      bounds.extend({ lat: currentDest.lat, lng: currentDest.lng });
      map.fitBounds(bounds, { top: 76, bottom: 76, left: 76, right: 76 });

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

    if (!routesLib) {
      clearPolylines();
      onRouteLoadingRef.current(false);
      return;
    }

    const requestKey = `${originKey}->${destinationKey}:${travelMode}`;
    if (lastFetchedKeyRef.current === requestKey) {
      polylinesRef.current.forEach((p) => {
        if (p.getMap() !== map) p.setMap(map);
      });
      onRouteLoadingRef.current(false);
      return;
    }

    let cancelled = false;
    const reusesInFlight = inFlightRef.current?.key === requestKey;
    let activePromise: ComputeRoutesPromise;

    if (reusesInFlight && inFlightRef.current) {
      activePromise = inFlightRef.current.promise;
    } else {
      clearPolylines();
      lastFetchedKeyRef.current = null;

      const sdkTravelMode: google.maps.TravelModeString =
        travelMode === 'WALKING'
          ? 'WALKING'
          : travelMode === 'TWO_WHEELER'
            ? 'TWO_WHEELER'
            : 'DRIVING';

      const request: google.maps.routes.ComputeRoutesRequest = {
        origin: { lat: currentOrigin.lat, lng: currentOrigin.lng },
        destination: { lat: currentDest.lat, lng: currentDest.lng },
        travelMode: sdkTravelMode,
        language: 'es',
        fields: ['path', 'distanceMeters', 'durationMillis', 'viewport', 'legs'],
      };

      // Modern Routes API SDK call (replaces legacy DirectionsService)
      activePromise = routesLib.Route.computeRoutes(request);
      inFlightRef.current = { key: requestKey, promise: activePromise };
    }

    onRouteErrorRef.current(null);
    onRouteLoadingRef.current(true);

    activePromise
      .then((response) => {
        if (cancelled) return;
        if (inFlightRef.current?.key === requestKey) {
          inFlightRef.current = null;
        }
        lastFetchedKeyRef.current = requestKey;
        onRouteLoadingRef.current(false);

        const primaryRoute = response?.routes?.[0];
        if (!primaryRoute) {
          onRouteComputedRef.current(null);
          onRouteErrorRef.current(
            'No se encontró una ruta vial entre ambos puntos. Usa el modo Marítimo / Línea Directa para zona rural, costera o Paraguaná/Morrocoy.'
          );
          return;
        }

        const routeColor =
          travelMode === 'TWO_WHEELER'
            ? '#F59E0B'
            : travelMode === 'WALKING'
              ? '#38BDF8'
              : '#10B981';

        const createdPolylines = primaryRoute.createPolylines();
        createdPolylines.forEach((polyline: google.maps.Polyline) => {
          polyline.setOptions({
            strokeColor: routeColor,
            strokeWeight: 5.5,
            strokeOpacity: 0.96,
            clickable: false,
            zIndex: 22,
          });
          polyline.setMap(map);
        });
        polylinesRef.current = createdPolylines;

        if (primaryRoute.viewport) {
          map.fitBounds(primaryRoute.viewport, {
            top: 76,
            bottom: 76,
            left: 76,
            right: 76,
          });
        }

        const distanceMeters = primaryRoute.distanceMeters ?? 0;
        const durationMillis = primaryRoute.durationMillis ?? 0;

        const steps: ComputedRouteStep[] = [];
        for (const leg of primaryRoute.legs ?? []) {
          for (const st of leg.steps ?? []) {
            const instruction = st.instructions?.trim();
            if (!instruction) continue;
            steps.push({
              instruction,
              distanceText:
                st.localizedValues?.distance ||
                (typeof st.distanceMeters === 'number' && st.distanceMeters > 0
                  ? formatDistanceMeters(st.distanceMeters)
                  : ''),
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
        // Latch lastFetchedKeyRef so failed requests never auto-retry
        if (inFlightRef.current?.key === requestKey) {
          inFlightRef.current = null;
        }
        lastFetchedKeyRef.current = requestKey;
        onRouteLoadingRef.current(false);
        onRouteComputedRef.current(null);

        if (isGoogleMapsQuotaError(err)) {
          dispatchGmpQuotaExceeded();
        }
        console.warn('Error calculando ruta con Google Maps Routes API:', err);
        onRouteErrorRef.current(
          'No se pudo calcular la ruta vial en este momento. Puedes usar "Trazar Línea Directa / Marítima" para distancia y rumbo inmediatos.'
        );
      });

    return () => {
      cancelled = true;
    };
  }, [map, routesLib, originKey, destinationKey, destinationLabel, travelMode]);

  useEffect(() => {
    return () => {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
    };
  }, []);

  return null;
};

interface LocalSuggestionItem {
  id: string;
  source: 'coords' | 'commission' | 'sector';
  title: string;
  subtitle: string;
  point: MapPlacePoint;
}

interface PlaceSuggestionItem {
  id: string;
  source: 'places';
  title: string;
  subtitle: string;
  suggestion: google.maps.places.AutocompleteSuggestion;
}

type SuggestionItem = LocalSuggestionItem | PlaceSuggestionItem;

interface PlaceAutocompleteInputProps {
  value: string;
  placeholder: string;
  onChangeText: (text: string) => void;
  onSelectPoint: (point: MapPlacePoint) => void;
  commissions: Commission[];
  icon?: React.ReactNode;
  ariaLabel: string;
  onClear?: () => void;
}

/**
 * Combines instant local matches (GPS coordinates, active commissions, Trujillo sectors)
 * with debounced Google Maps Places API (New) AutocompleteSuggestion + session tokens.
 *
 * Ref: https://developers.google.com/maps/documentation/javascript/place-autocomplete-data?utm_campaign=gmp_mcp_codeassist_v1_aistudio
 */
const PlaceAutocompleteInput: React.FC<PlaceAutocompleteInputProps> = ({
  value,
  placeholder,
  onChangeText,
  onSelectPoint,
  commissions,
  icon,
  ariaLabel,
  onClear,
}) => {
  const placesLib = useMapsLibrary('places');
  const [focused, setFocused] = useState(false);
  const [placeSuggestions, setPlaceSuggestions] = useState<PlaceSuggestionItem[]>([]);
  const [loadingPlaces, setLoadingPlaces] = useState(false);
  const [fetchingPlaceDetails, setFetchingPlaceDetails] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const sessionTokenRef = useRef<google.maps.places.AutocompleteSessionToken | null>(
    null
  );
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

  const resetSession = useCallback(() => {
    sessionTokenRef.current = null;
    lastFetchedKeyRef.current = null;
    setPlaceSuggestions([]);
    setLoadingPlaces(false);
  }, []);

  const trimmedQuery = value.trim();

  // Debounced Places API (New) AutocompleteSuggestion query biased to Estado Falcón, Venezuela
  useEffect(() => {
    if (!placesLib || !focused || trimmedQuery.length < 3 || parseDirectCoordinates(trimmedQuery)) {
      if (trimmedQuery === '') {
        lastFetchedKeyRef.current = null;
      }
      setPlaceSuggestions([]);
      setLoadingPlaces(false);
      return;
    }

    const requestKey = trimmedQuery.toLowerCase();
    if (lastFetchedKeyRef.current === requestKey) {
      return;
    }

    let cancelled = false;
    let completed = false;

    const timerId = window.setTimeout(() => {
      if (cancelled) return;
      lastFetchedKeyRef.current = requestKey;

      const { AutocompleteSessionToken, AutocompleteSuggestion } = placesLib;
      if (!sessionTokenRef.current) {
        sessionTokenRef.current = new AutocompleteSessionToken();
      }

      const request: google.maps.places.AutocompleteRequest = {
        input: trimmedQuery,
        sessionToken: sessionTokenRef.current,
        language: 'es',
        region: 've',
        includedRegionCodes: ['ve'],
        locationBias: FALCON_PLACES_BIAS,
      };

      setLoadingPlaces(true);

      AutocompleteSuggestion.fetchAutocompleteSuggestions(request)
        .then((res) => {
          if (cancelled) return;
          completed = true;
          const mapped: PlaceSuggestionItem[] = (res?.suggestions ?? [])
            .filter((s) => Boolean(s.placePrediction))
            .slice(0, 6)
            .map((s, idx) => {
              const pred = s.placePrediction!;
              const main = pred.mainText?.text || pred.text?.text || trimmedQuery;
              const secondary = pred.secondaryText?.text || 'Venezuela';
              return {
                id: `gmp_${pred.placeId || idx}`,
                source: 'places' as const,
                title: main,
                subtitle: secondary,
                suggestion: s,
              };
            });
          setPlaceSuggestions(mapped);
          setLoadingPlaces(false);
        })
        .catch((err: unknown) => {
          if (cancelled) return;
          // Latch lastFetchedKeyRef on errors so we never auto-retry
          completed = true;
          setPlaceSuggestions([]);
          setLoadingPlaces(false);
          if (isGoogleMapsQuotaError(err)) {
            dispatchGmpQuotaExceeded();
          }
          console.warn('Error en Places Autocomplete (New):', err);
        });
    }, 350);

    return () => {
      cancelled = true;
      window.clearTimeout(timerId);
      if (!completed && lastFetchedKeyRef.current === requestKey) {
        lastFetchedKeyRef.current = null;
        setLoadingPlaces(false);
      }
    };
  }, [placesLib, trimmedQuery, focused]);

  // Build local instant matches (coordinates, active commissions, Trujillo sectors)
  const localSuggestions: LocalSuggestionItem[] = [];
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

  const allSuggestions: SuggestionItem[] = [...localSuggestions, ...placeSuggestions];

  const handlePickSuggestion = useCallback(
    async (item: SuggestionItem) => {
      setFocused(false);
      if (item.source !== 'places') {
        onChangeText(item.point.label);
        onSelectPoint(item.point);
        return;
      }

      const pred = item.suggestion.placePrediction;
      if (!pred) return;

      setFetchingPlaceDetails(true);
      try {
        const place = pred.toPlace();
        await place.fetchFields({
          fields: ['displayName', 'formattedAddress', 'location', 'viewport'],
        });

        const loc = place.location;
        if (!loc) {
          setFetchingPlaceDetails(false);
          return;
        }

        const lat = Number(loc.lat().toFixed(6));
        const lng = Number(loc.lng().toFixed(6));
        const label = place.displayName || item.title;
        const address = place.formattedAddress || item.subtitle;
        const viewport = place.viewport ? place.viewport.toJSON() : null;

        onChangeText(label);
        onSelectPoint({
          label,
          address,
          lat,
          lng,
          viewport,
        });
        resetSession();
      } catch (err: unknown) {
        if (isGoogleMapsQuotaError(err)) {
          dispatchGmpQuotaExceeded();
        }
        console.warn('Error obteniendo detalles del lugar:', err);
      } finally {
        setFetchingPlaceDetails(false);
      }
    },
    [onChangeText, onSelectPoint, resetSession]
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
              void handlePickSuggestion(allSuggestions[0]);
            }
          }}
          placeholder={placeholder}
          className="w-full bg-[#0B1117] border border-slate-700/90 focus:border-emerald-500 rounded-md pl-8 pr-7 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none"
        />
        {loadingPlaces || fetchingPlaceDetails ? (
          <Loader2 className="w-3.5 h-3.5 text-emerald-400 animate-spin absolute right-2" />
        ) : value ? (
          <button
            type="button"
            onClick={() => {
              onChangeText('');
              resetSession();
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
                void handlePickSuggestion(item);
              }}
              className="w-full px-2.5 py-2 text-left hover:bg-[#192434] transition-colors flex items-start gap-2 cursor-pointer"
            >
              <span className="mt-0.5 shrink-0">
                {item.source === 'commission' ? (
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
  selectedCommission,
  myLiveCoords,
  canOperate = true,
  onMarkIncidentAtPlace,
  onMarkPatrolAtPlace,
}) => {
  const map = useMap();
  const [searchText, setSearchText] = useState('');
  const [originText, setOriginText] = useState('');
  const [destText, setDestText] = useState('');
  const [gpsLocating, setGpsLocating] = useState(false);
  const [stepsExpanded, setStepsExpanded] = useState(false);

  // Keep text inputs synced when origin/destination are set externally (e.g. from map InfoWindow)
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
          map.fitBounds(point.viewport, { top: 48, bottom: 48, left: 48, right: 48 });
        } else {
          map.panTo({ lat: point.lat, lng: point.lng });
          map.setZoom(15);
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

  const googleMapsExternalUrl =
    routeOrigin && routeDestination
      ? `https://www.google.com/maps/dir/?api=1&origin=${routeOrigin.lat},${routeOrigin.lng}&destination=${routeDestination.lat},${routeDestination.lng}&travelmode=${
          travelMode === 'WALKING' ? 'walking' : 'driving'
        }`
      : null;

  return (
    <div className="absolute top-3 left-3 z-20 w-[min(360px,calc(100%-24px))] bg-[#111822]/96 backdrop-blur-md border border-slate-700/90 rounded-lg shadow-2xl overflow-visible">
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
            ariaLabel="Buscar sitio, dirección o coordenadas"
            value={searchText}
            onChangeText={setSearchText}
            onSelectPoint={handleSearchPick}
            placeholder="Buscar sitio, calle o coord. (11°24'16&quot;N 69°40'24&quot;O)..."
            commissions={commissions}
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
              placeholder="Buscar destino, sector o lat, lng..."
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
              Calculando ruta óptima (Google Maps)...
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

              {googleMapsExternalUrl && (
                <a
                  href={googleMapsExternalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full inline-flex items-center justify-center gap-1.5 py-1.5 px-3 text-[11px] font-semibold bg-[#162332] hover:bg-[#1E3044] border border-slate-700 text-sky-200 rounded transition-colors"
                >
                  <ExternalLink className="w-3 h-3" />
                  Abrir Ruta en Google Maps
                </a>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
