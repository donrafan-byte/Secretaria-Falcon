import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

export type TacticalBaseMapStyle = 'roadmap' | 'terrain' | 'hybrid';

export interface LatLngPoint {
  lat: number;
  lng: number;
}

export interface LatLngBoundsLiteral {
  north: number;
  south: number;
  east: number;
  west: number;
}

const LeafletMapContext = createContext<L.Map | null>(null);

export function useLeafletMap(): L.Map | null {
  return useContext(LeafletMapContext);
}

interface BaseLayerConfig {
  url: string;
  options: L.TileLayerOptions;
  overlayUrl?: string;
  overlayOptions?: L.TileLayerOptions;
}

const BASE_LAYER_CONFIGS: Record<TacticalBaseMapStyle, BaseLayerConfig> = {
  roadmap: {
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    options: {
      subdomains: ['a', 'b', 'c'],
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a>',
    },
  },
  terrain: {
    url: 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png',
    options: {
      subdomains: ['a', 'b', 'c'],
      maxZoom: 17,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> · <a href="https://opentopomap.org" target="_blank" rel="noopener noreferrer">OpenTopoMap</a>',
    },
  },
  hybrid: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    options: {
      maxZoom: 19,
      attribution: 'Satélite &copy; Esri · Datos &copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a>',
    },
    overlayUrl:
      'https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
    overlayOptions: {
      maxZoom: 19,
      opacity: 0.9,
      pane: 'overlayPane',
    },
  },
};

interface LeafletMapProps {
  defaultCenter: LatLngPoint;
  defaultZoom: number;
  mapStyle: TacticalBaseMapStyle;
  onClick?: (coords: LatLngPoint) => void;
  className?: string;
  children?: React.ReactNode;
}

export const LeafletMap: React.FC<LeafletMapProps> = ({
  defaultCenter,
  defaultZoom,
  mapStyle,
  onClick,
  className = '',
  children,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [mapInstance, setMapInstance] = useState<L.Map | null>(null);
  const baseLayersRef = useRef<L.TileLayer[]>([]);
  const onClickRef = useRef(onClick);
  onClickRef.current = onClick;

  // Mount Leaflet map once
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const map = L.map(el, {
      center: [defaultCenter.lat, defaultCenter.lng],
      zoom: defaultZoom,
      minZoom: 5,
      maxZoom: 19,
      zoomControl: false,
      preferCanvas: false,
      attributionControl: true,
    });

    // Place zoom controls in bottom-right so top-left search panel stays unobstructed
    L.control.zoom({ position: 'bottomright' }).addTo(map);
    map.attributionControl.setPrefix('OSM');

    const handleMapClick = (e: L.LeafletMouseEvent) => {
      onClickRef.current?.({ lat: e.latlng.lat, lng: e.latlng.lng });
    };
    map.on('click', handleMapClick);

    // Ensure Leaflet recalculates tile viewport whenever container resizes or becomes visible
    const ro = new ResizeObserver(() => {
      if (el.clientWidth > 0 && el.clientHeight > 0) {
        map.invalidateSize({ animate: false });
      }
    });
    ro.observe(el);

    // Initial delayed invalidate for flex layout settling
    const settleTimer = window.setTimeout(() => {
      if (el.clientWidth > 0 && el.clientHeight > 0) {
        map.invalidateSize({ animate: false });
      }
    }, 150);

    setMapInstance(map);

    return () => {
      window.clearTimeout(settleTimer);
      ro.disconnect();
      map.off('click', handleMapClick);
      map.remove();
      setMapInstance(null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Swap tile layers when mapStyle changes
  useEffect(() => {
    if (!mapInstance) return;

    baseLayersRef.current.forEach((layer) => {
      if (mapInstance.hasLayer(layer)) {
        mapInstance.removeLayer(layer);
      }
    });
    baseLayersRef.current = [];

    const cfg = BASE_LAYER_CONFIGS[mapStyle] ?? BASE_LAYER_CONFIGS.roadmap;
    const primary = L.tileLayer(cfg.url, cfg.options).addTo(mapInstance);
    const created: L.TileLayer[] = [primary];

    if (cfg.overlayUrl) {
      const overlay = L.tileLayer(cfg.overlayUrl, cfg.overlayOptions).addTo(mapInstance);
      created.push(overlay);
    }

    baseLayersRef.current = created;
  }, [mapInstance, mapStyle]);

  return (
    <LeafletMapContext.Provider value={mapInstance}>
      <div className={`relative w-full h-full ${className}`}>
        <div
          ref={containerRef}
          className="w-full h-full z-0"
          data-map-style={mapStyle}
        />
        {mapInstance && children}
      </div>
    </LeafletMapContext.Provider>
  );
};

interface LeafletMarkerProps {
  position: LatLngPoint;
  zIndex?: number;
  clickable?: boolean;
  title?: string;
  onClick?: () => void;
  children: React.ReactNode;
}

export const LeafletMarker: React.FC<LeafletMarkerProps> = ({
  position,
  zIndex = 0,
  clickable = true,
  title,
  onClick,
  children,
}) => {
  const map = useLeafletMap();
  const [portalEl] = useState<HTMLDivElement>(() => {
    const div = document.createElement('div');
    div.className = 'ssc-leaflet-marker-root';
    return div;
  });

  const markerRef = useRef<L.Marker | null>(null);
  const onClickRef = useRef(onClick);
  onClickRef.current = onClick;

  useEffect(() => {
    if (!map) return;

    const icon = L.divIcon({
      className: 'ssc-leaflet-div-icon',
      html: portalEl,
      iconSize: [0, 0],
      iconAnchor: [0, 0],
    });

    const marker = L.marker([position.lat, position.lng], {
      icon,
      interactive: clickable,
      keyboard: clickable,
      title,
      zIndexOffset: zIndex * 10,
      bubblingMouseEvents: false,
    });

    if (clickable) {
      marker.on('click', (e) => {
        L.DomEvent.stopPropagation(e);
        onClickRef.current?.();
      });
    }

    marker.addTo(map);
    markerRef.current = marker;

    return () => {
      marker.off('click');
      marker.remove();
      markerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, clickable]);

  // Update position smoothly without recreating marker
  useEffect(() => {
    const marker = markerRef.current;
    if (!marker) return;
    marker.setLatLng([position.lat, position.lng]);
  }, [position.lat, position.lng]);

  // Update zIndexOffset
  useEffect(() => {
    const marker = markerRef.current;
    if (!marker) return;
    marker.setZIndexOffset(zIndex * 10);
  }, [zIndex]);

  // Update tooltip/title attribute
  useEffect(() => {
    const el = markerRef.current?.getElement();
    if (el) {
      if (title) el.setAttribute('title', title);
      else el.removeAttribute('title');
    }
  }, [title]);

  return createPortal(
    <div
      className={clickable ? 'cursor-pointer' : 'pointer-events-none'}
      style={{ transform: 'translate(-50%, -50%)' }}
    >
      {children}
    </div>,
    portalEl
  );
};

interface LeafletPopupProps {
  position: LatLngPoint;
  maxWidth?: number;
  onCloseClick: () => void;
  children: React.ReactNode;
}

export const LeafletPopup: React.FC<LeafletPopupProps> = ({
  position,
  maxWidth = 310,
  onCloseClick,
  children,
}) => {
  const map = useLeafletMap();
  const [contentEl] = useState<HTMLDivElement>(() => {
    const div = document.createElement('div');
    return div;
  });

  const popupRef = useRef<L.Popup | null>(null);
  const onCloseRef = useRef(onCloseClick);
  onCloseRef.current = onCloseClick;

  useEffect(() => {
    if (!map) return;

    const popup = L.popup({
      maxWidth,
      minWidth: 220,
      autoPan: true,
      autoPanPaddingTopLeft: L.point(24, 68),
      autoPanPaddingBottomRight: L.point(24, 48),
      closeButton: true,
      className: 'ssc-leaflet-popup',
      offset: L.point(0, -10),
    })
      .setLatLng([position.lat, position.lng])
      .setContent(contentEl);

    const handleClose = () => {
      onCloseRef.current();
    };
    popup.on('remove', handleClose);

    popup.openOn(map);
    popupRef.current = popup;

    return () => {
      popup.off('remove', handleClose);
      if (map.hasLayer(popup)) {
        map.closePopup(popup);
      }
      popupRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, maxWidth]);

  useEffect(() => {
    const popup = popupRef.current;
    if (!popup) return;
    popup.setLatLng([position.lat, position.lng]);
    popup.update();
  }, [position.lat, position.lng]);

  return createPortal(children, contentEl);
};
