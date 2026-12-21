import { useEffect, useMemo, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import { Box, Crosshair, Layers, Maximize2, Minimize2, RotateCcw } from 'lucide-react';
import type { Category, GpsFix, PlaceLocation, RouteOption } from '../../types/gis';
import { JEPARA_CENTER } from '../../lib/constants';
import { getMarkerAssetUrl, inferMarkerIconFromText } from '../../lib/marker-catalog';
import { metersToMapPixels } from '../../utils/navigation';
import { IconLegendStrip } from './IconLegendStrip';

if (typeof maplibregl.setWorkerUrl === 'function' && maplibreWorkerUrl) {
  maplibregl.setWorkerUrl(maplibreWorkerUrl);
}

interface JeparaMapProps {
  locations: PlaceLocation[];
  categories: Category[];
  center?: [number, number]; // [lat, lng]
  zoom?: number;
  selectedId?: string | null;
  activeCategoryFilter?: string;
  onCategoryFilterChange?: (categoryId: string) => void;
  onSelectLocation?: (location: PlaceLocation) => void;
  onUserCoordsChange?: (coords: { latitude: number; longitude: number }) => void;
  // Compact floating legend filter (inside map container)
  hiddenIconKeys?: ReadonlySet<string>;
  onToggleLegendIcon?: (iconKey: string) => void;
  onResetLegendIcons?: () => void;
  // Interactive routing props
  routes?: RouteOption[];
  activeRouteIndex?: number;
  routeOrigin?: { latitude: number; longitude: number; label?: string } | null;
  pickingOrigin?: boolean;
  onPickOrigin?: (coords: { latitude: number; longitude: number }) => void;
  // Live GPS & Active Navigation props
  userLocation?: GpsFix | null;
  followUser?: boolean;
  navigationActive?: boolean;
  onUserPanMap?: () => void;
  recenterNonce?: number;
  onRequestLocate?: () => void;
  showControls?: boolean;
  showLegend?: boolean;
  legendBottomOffsetClass?: string;
  controlsTopClass?: string;
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
  heightClass?: string;
  interactive?: boolean;
  testId?: string;
}

type MapStyleKey = 'liberty' | 'bright' | 'satellite';

const SATELLITE_STYLE: maplibregl.StyleSpecification = {
  version: 8,
  sources: {
    'esri-imagery': {
      type: 'raster',
      tiles: [
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      ],
      tileSize: 256,
      attribution: 'Tiles &copy; Esri &mdash; Source: Esri, Maxar, Earthstar Geographics',
    },
    'osm-labels': {
      type: 'raster',
      tiles: [
        'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
      ],
      tileSize: 256,
    },
  },
  layers: [
    { id: 'esri-base', type: 'raster', source: 'esri-imagery', minzoom: 0, maxzoom: 19 },
    { id: 'esri-labels', type: 'raster', source: 'osm-labels', minzoom: 0, maxzoom: 19 },
  ],
};

const STYLE_SOURCES: Record<MapStyleKey, string | maplibregl.StyleSpecification> = {
  liberty: 'https://tiles.openfreemap.org/styles/liberty',
  bright: 'https://tiles.openfreemap.org/styles/bright',
  satellite: SATELLITE_STYLE,
};

const STYLE_LABELS: Record<MapStyleKey, string> = {
  liberty: '3D Warna',
  bright: 'Cerah',
  satellite: 'Satelit',
};

// Source & Layer IDs (GeoJSON + Symbol Layer architecture)
const PLACES_SOURCE_ID = 'sig-places-src';
const PLACES_LAYER_ID = 'sig-places-layer';
const PLACES_SELECTED_LAYER_ID = 'sig-places-selected-layer';
const AUX_POINTS_SOURCE_ID = 'sig-aux-points-src';
const AUX_ORIGIN_LAYER_ID = 'sig-aux-origin-layer';
const AUX_ACCURACY_LAYER_ID = 'sig-aux-accuracy-layer';
const AUX_USER_PULSE_LAYER_ID = 'sig-aux-user-pulse-layer';
const AUX_USER_LAYER_ID = 'sig-aux-user-layer';
const ROUTE_SOURCE_ID = 'sig-routes-src';
const ROUTE_ALT_LAYER_ID = 'sig-routes-alt';
const ROUTE_CASING_LAYER_ID = 'sig-route-casing';
const ROUTE_ACTIVE_LAYER_ID = 'sig-route-active';

// Shared sprite geometry constants (CSS pixels, rendered at DPR = 2)
const SPRITE_DPR = 2;
const SHADOW_PAD = 6;
const UNSELECTED_PILL_H = 30;
const UNSELECTED_ICON_SIZE = 22;
const UNSELECTED_PAD_L = 5;
const UNSELECTED_ICON_CENTER_X = SHADOW_PAD + UNSELECTED_PAD_L + UNSELECTED_ICON_SIZE / 2; // 22px

const SELECTED_PILL_H = 34;
const SELECTED_ICON_SIZE = 24;
const SELECTED_PAD_L = 6;
const SELECTED_ICON_CENTER_X = SHADOW_PAD + SELECTED_PAD_L + SELECTED_ICON_SIZE / 2; // 24px

function enhanceColorful3DBuildings(map: maplibregl.Map, is3D: boolean) {
  const style = map.getStyle();
  if (!style || !Array.isArray(style.layers)) return;

  for (const layer of style.layers) {
    if (layer.type === 'fill-extrusion') {
      try {
        map.setLayoutProperty(layer.id, 'visibility', is3D ? 'visible' : 'none');
        map.setPaintProperty(layer.id, 'fill-extrusion-opacity', 0.88);
      } catch {
        // Ignore immutable style layer errors
      }
    }
  }
}

function isValidCoord(lat: unknown, lng: unknown): boolean {
  return (
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    Math.abs(lat) <= 90 &&
    Math.abs(lng) <= 180
  );
}

function resolveLocationIconKey(loc: PlaceLocation): string {
  return (
    loc.markerIcon ||
    inferMarkerIconFromText(loc.name, loc.categoryName, loc.description)
  );
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function truncateLabelToWidth(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let trimmed = text;
  while (trimmed.length > 3 && ctx.measureText(`${trimmed}…`).width > maxWidth) {
    trimmed = trimmed.slice(0, -1).trimEnd();
  }
  return `${trimmed}…`;
}

/**
 * Merender kombinasi pill marker [ ICON PNG ASLI ] [ NAMA TEMPAT ] ke ImageData (2x DPR)
 * untuk MapLibre GL JS Symbol Layer sehingga terikat langsung ke [longitude, latitude]
 * tanpa drift/lag saat pan, zoom, pitch, maupun rotate.
 */
function renderPillSprite(
  label: string,
  iconImg: HTMLImageElement | null,
  selected: boolean,
): { width: number; height: number; data: Uint8ClampedArray } {
  const pillH = selected ? SELECTED_PILL_H : UNSELECTED_PILL_H;
  const iconSize = selected ? SELECTED_ICON_SIZE : UNSELECTED_ICON_SIZE;
  const padL = selected ? SELECTED_PAD_L : UNSELECTED_PAD_L;
  const padR = selected ? 12 : 10;
  const gap = 5;
  const fontSize = selected ? 12 : 11.5;
  const maxTextW = selected ? 210 : 185;

  const measureCanvas = document.createElement('canvas');
  const mctx = measureCanvas.getContext('2d')!;
  const font = `${selected ? '700' : '600'} ${fontSize}px "Plus Jakarta Sans", system-ui, -apple-system, sans-serif`;
  mctx.font = font;

  const displayLabel = truncateLabelToWidth(mctx, label.trim() || 'Lokasi', maxTextW);
  const textW = Math.ceil(mctx.measureText(displayLabel).width);
  const pillW = Math.ceil(padL + iconSize + gap + textW + padR);

  const totalCssW = pillW + SHADOW_PAD * 2;
  const totalCssH = pillH + SHADOW_PAD * 2;
  const canvasW = totalCssW * SPRITE_DPR;
  const canvasH = totalCssH * SPRITE_DPR;

  const canvas = document.createElement('canvas');
  canvas.width = canvasW;
  canvas.height = canvasH;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(SPRITE_DPR, SPRITE_DPR);

  // Soft drop shadow + rounded pill body
  ctx.save();
  ctx.shadowColor = selected ? 'rgba(22, 58, 95, 0.34)' : 'rgba(22, 58, 95, 0.18)';
  ctx.shadowBlur = selected ? 8 : 6;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 2;
  drawRoundedRectPath(ctx, SHADOW_PAD, SHADOW_PAD, pillW, pillH, pillH / 2);
  ctx.fillStyle = selected ? '#163A5F' : 'rgba(255, 255, 255, 0.98)';
  ctx.fill();
  ctx.restore();

  // Crisp subtle border
  drawRoundedRectPath(ctx, SHADOW_PAD, SHADOW_PAD, pillW, pillH, pillH / 2);
  ctx.lineWidth = selected ? 1.5 : 1;
  ctx.strokeStyle = selected ? '#FFFFFF' : '#DCE5EF';
  ctx.stroke();

  // Authentic PNG icon on the left (aspect preserved, zero redrawing)
  const iconX = SHADOW_PAD + padL;
  const iconY = SHADOW_PAD + (pillH - iconSize) / 2;
  if (iconImg && iconImg.complete && iconImg.naturalWidth > 0) {
    ctx.drawImage(iconImg, iconX, iconY, iconSize, iconSize);
  } else {
    // Neutral placeholder only when asset truly missing
    ctx.beginPath();
    ctx.arc(iconX + iconSize / 2, iconY + iconSize / 2, iconSize * 0.38, 0, Math.PI * 2);
    ctx.strokeStyle = selected ? 'rgba(255,255,255,0.65)' : '#94A3B8';
    ctx.lineWidth = 1.25;
    ctx.setLineDash([2, 2]);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Place name on the right
  ctx.font = font;
  ctx.fillStyle = selected ? '#FFFFFF' : '#163A5F';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText(displayLabel, iconX + iconSize + gap, SHADOW_PAD + pillH / 2 + 0.5);

  const imgData = ctx.getImageData(0, 0, canvasW, canvasH);
  return { width: canvasW, height: canvasH, data: imgData.data };
}

function ensurePlacesLayers(map: maplibregl.Map) {
  if (!map.getSource(PLACES_SOURCE_ID)) {
    map.addSource(PLACES_SOURCE_ID, {
      type: 'geojson',
      data: { type: 'FeatureCollection', features: [] },
    });
  }

  if (!map.getLayer(PLACES_LAYER_ID)) {
    map.addLayer({
      id: PLACES_LAYER_ID,
      type: 'symbol',
      source: PLACES_SOURCE_ID,
      filter: ['==', ['get', 'selected'], 0],
      layout: {
        'icon-image': ['get', 'spriteId'],
        'icon-anchor': 'left',
        'icon-offset': [-UNSELECTED_ICON_CENTER_X, 0],
        'icon-size': 1,
        'icon-allow-overlap': false,
        'icon-ignore-placement': false,
        'icon-padding': 1,
        'icon-pitch-alignment': 'viewport',
        'icon-rotation-alignment': 'viewport',
        'symbol-sort-key': ['get', 'sortKey'],
      },
    });
  }

  if (!map.getLayer(PLACES_SELECTED_LAYER_ID)) {
    map.addLayer({
      id: PLACES_SELECTED_LAYER_ID,
      type: 'symbol',
      source: PLACES_SOURCE_ID,
      filter: ['==', ['get', 'selected'], 1],
      layout: {
        'icon-image': ['get', 'spriteId'],
        'icon-anchor': 'left',
        'icon-offset': [-SELECTED_ICON_CENTER_X, 0],
        'icon-size': 1,
        'icon-allow-overlap': true,
        'icon-ignore-placement': true,
        'icon-pitch-alignment': 'viewport',
        'icon-rotation-alignment': 'viewport',
      },
    });
  }
}

function ensureAuxLayers(map: maplibregl.Map) {
  if (!map.getSource(AUX_POINTS_SOURCE_ID)) {
    map.addSource(AUX_POINTS_SOURCE_ID, {
      type: 'geojson',
      data: { type: 'FeatureCollection', features: [] },
    });
  }
  if (!map.getLayer(AUX_ORIGIN_LAYER_ID)) {
    map.addLayer({
      id: AUX_ORIGIN_LAYER_ID,
      type: 'circle',
      source: AUX_POINTS_SOURCE_ID,
      filter: ['==', ['get', 'kind'], 'origin'],
      paint: {
        'circle-radius': 8,
        'circle-color': '#10B981',
        'circle-stroke-width': 3,
        'circle-stroke-color': '#FFFFFF',
      },
    });
  }
  if (!map.getLayer(AUX_ACCURACY_LAYER_ID)) {
    map.addLayer({
      id: AUX_ACCURACY_LAYER_ID,
      type: 'circle',
      source: AUX_POINTS_SOURCE_ID,
      filter: ['==', ['get', 'kind'], 'user'],
      paint: {
        'circle-radius': ['get', 'accPx'],
        'circle-color': '#3B82F6',
        'circle-opacity': 0.14,
        'circle-stroke-width': 1.5,
        'circle-stroke-color': '#2563EB',
        'circle-stroke-opacity': 0.45,
        'circle-pitch-alignment': 'map',
      },
    });
  }
  if (!map.getLayer(AUX_USER_PULSE_LAYER_ID)) {
    map.addLayer({
      id: AUX_USER_PULSE_LAYER_ID,
      type: 'circle',
      source: AUX_POINTS_SOURCE_ID,
      filter: ['==', ['get', 'kind'], 'user'],
      paint: {
        'circle-radius': 16,
        'circle-color': '#2563EB',
        'circle-opacity': 0.24,
      },
    });
  }
  if (!map.getLayer(AUX_USER_LAYER_ID)) {
    map.addLayer({
      id: AUX_USER_LAYER_ID,
      type: 'circle',
      source: AUX_POINTS_SOURCE_ID,
      filter: ['==', ['get', 'kind'], 'user'],
      paint: {
        'circle-radius': 8.5,
        'circle-color': '#2563EB',
        'circle-stroke-width': 3,
        'circle-stroke-color': '#FFFFFF',
      },
    });
  }
}

function ensureRouteLayers(map: maplibregl.Map) {
  if (!map.getSource(ROUTE_SOURCE_ID)) {
    map.addSource(ROUTE_SOURCE_ID, {
      type: 'geojson',
      data: { type: 'FeatureCollection', features: [] },
    });
  }
  const beforeLayer = map.getLayer(PLACES_LAYER_ID) ? PLACES_LAYER_ID : undefined;
  if (!map.getLayer(ROUTE_ALT_LAYER_ID)) {
    map.addLayer(
      {
        id: ROUTE_ALT_LAYER_ID,
        type: 'line',
        source: ROUTE_SOURCE_ID,
        filter: ['==', ['get', 'active'], 0],
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: {
          'line-color': '#64748B',
          'line-width': 4,
          'line-opacity': 0.55,
          'line-dasharray': [2, 1.5],
        },
      },
      beforeLayer,
    );
  }
  if (!map.getLayer(ROUTE_CASING_LAYER_ID)) {
    map.addLayer(
      {
        id: ROUTE_CASING_LAYER_ID,
        type: 'line',
        source: ROUTE_SOURCE_ID,
        filter: ['==', ['get', 'active'], 1],
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: {
          'line-color': '#FFFFFF',
          'line-width': 10,
          'line-opacity': 0.92,
        },
      },
      beforeLayer,
    );
  }
  if (!map.getLayer(ROUTE_ACTIVE_LAYER_ID)) {
    map.addLayer(
      {
        id: ROUTE_ACTIVE_LAYER_ID,
        type: 'line',
        source: ROUTE_SOURCE_ID,
        filter: ['==', ['get', 'active'], 1],
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: {
          'line-color': '#2563EB',
          'line-width': 6,
          'line-opacity': 0.95,
        },
      },
      beforeLayer,
    );
  }
}

export function JeparaMap({
  locations,
  center = [JEPARA_CENTER.latitude, JEPARA_CENTER.longitude],
  zoom = JEPARA_CENTER.zoom,
  selectedId = null,
  onSelectLocation,
  onUserCoordsChange,
  hiddenIconKeys,
  onToggleLegendIcon,
  onResetLegendIcons,
  routes = [],
  activeRouteIndex = 0,
  routeOrigin = null,
  pickingOrigin = false,
  onPickOrigin,
  userLocation = null,
  followUser = false,
  navigationActive = false,
  onUserPanMap,
  recenterNonce = 0,
  onRequestLocate,
  showControls = true,
  showLegend = false,
  legendBottomOffsetClass = 'bottom-3 justify-center',
  controlsTopClass,
  isFullscreen: controlledFullscreen,
  onToggleFullscreen: onControlledToggleFullscreen,
  heightClass = 'h-full min-h-[420px]',
  interactive = true,
  testId = 'jepara-map',
}: JeparaMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const iconCacheRef = useRef<Map<string, Promise<HTMLImageElement | null>>>(new Map());
  const registeredSpritesRef = useRef<Set<string>>(new Set());
  const locationsByIdRef = useRef<Map<string, PlaceLocation>>(new Map());
  const lastFlySelectedRef = useRef<string | null>(null);
  const styleReadyRef = useRef(false);

  const [mapStyle, setMapStyle] = useState<MapStyleKey>('liberty');
  const [is3D, setIs3D] = useState(interactive);
  const [styleVersion, setStyleVersion] = useState(0);
  const [zoomVersion, setZoomVersion] = useState(0);
  const [internalFullscreen, setInternalFullscreen] = useState(false);
  const isFullscreen = controlledFullscreen ?? internalFullscreen;
  const [locating, setLocating] = useState(false);
  const [geoNotice, setGeoNotice] = useState('');
  const [internalUserCoords, setInternalUserCoords] = useState<GpsFix | null>(null);
  const effectiveUserLocation = userLocation ?? internalUserCoords;

  const onSelectRef = useRef(onSelectLocation);
  onSelectRef.current = onSelectLocation;
  const pickingRef = useRef(pickingOrigin);
  pickingRef.current = pickingOrigin;
  const onPickOriginRef = useRef(onPickOrigin);
  onPickOriginRef.current = onPickOrigin;
  const onUserPanRef = useRef(onUserPanMap);
  onUserPanRef.current = onUserPanMap;
  const is3DRef = useRef(is3D);
  is3DRef.current = is3D;

  // Authoritative lookup map by Firestore ID
  useEffect(() => {
    const byId = new Map<string, PlaceLocation>();
    for (const loc of locations) {
      if (isValidCoord(loc.latitude, loc.longitude)) {
        byId.set(loc.id, loc);
      }
    }
    locationsByIdRef.current = byId;
  }, [locations]);

  // Prioritize categories present in the loaded data at the front of the compact legend
  const legendPriorityKeys = useMemo(() => {
    const counts = new Map<string, number>();
    for (const loc of locations) {
      const k = resolveLocationIconKey(loc);
      counts.set(k, (counts.get(k) || 0) + 1);
    }
    const coreDefaults = ['kuliner', 'cafe', 'pantai', 'wisata-alam', 'landmark', 'alun-alun', 'akomodasi'];
    const presentSorted = Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([k]) => k);
    return Array.from(new Set([...presentSorted, ...coreDefaults]));
  }, [locations]);

  // Load and cache authentic PNG asset once per icon key
  const loadMarkerImage = (iconKey: string): Promise<HTMLImageElement | null> => {
    const cached = iconCacheRef.current.get(iconKey);
    if (cached) return cached;

    const url = getMarkerAssetUrl(iconKey);
    if (!url) {
      const p = Promise.resolve(null);
      iconCacheRef.current.set(iconKey, p);
      return p;
    }

    const p = new Promise<HTMLImageElement | null>((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = url;
    });
    iconCacheRef.current.set(iconKey, p);
    return p;
  };

  // Initialize MapLibre GL 3D map
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: STYLE_SOURCES.liberty,
      center: [center[1], center[0]], // Strictly [longitude, latitude]
      zoom: interactive ? Math.max(zoom, 13.5) : zoom,
      pitch: interactive ? 44 : 0,
      bearing: interactive ? -10 : 0,
      interactive,
      attributionControl: false,
    });

    const attribCtrl = new maplibregl.AttributionControl({ compact: true });
    map.addControl(attribCtrl, 'bottom-right');

    const collapseAttribution = () => {
      const attribEl = containerRef.current?.querySelector('.maplibregl-ctrl-attrib');
      if (attribEl) {
        attribEl.classList.remove('maplibregl-compact-show');
        attribEl.removeAttribute('open');
      }
    };

    if (interactive) {
      map.addControl(
        new maplibregl.NavigationControl({ visualizePitch: true }),
        'top-left',
      );
    }

    const markStyleReady = () => {
      styleReadyRef.current = true;
      registeredSpritesRef.current.clear();
      enhanceColorful3DBuildings(map, is3DRef.current);
      ensurePlacesLayers(map);
      ensureRouteLayers(map);
      ensureAuxLayers(map);
      collapseAttribution();
      setStyleVersion((v) => v + 1);
    };

    map.on('style.load', markStyleReady);
    map.on('load', () => {
      collapseAttribution();
      if (!styleReadyRef.current) {
        markStyleReady();
      } else {
        setStyleVersion((v) => v + 1);
      }
    });
    window.setTimeout(collapseAttribution, 50);

    // Click handler strictly reads authoritative database ID from GeoJSON feature
    const handlePlaceClick = (e: maplibregl.MapLayerMouseEvent) => {
      const feat = e.features?.[0];
      const id = feat?.properties?.id;
      if (!id) return;
      const loc = locationsByIdRef.current.get(String(id));
      if (loc) {
        onSelectRef.current?.(loc);
      }
    };

    const handleMouseEnter = () => {
      if (!pickingRef.current) map.getCanvas().style.cursor = 'pointer';
    };
    const handleMouseLeave = () => {
      if (!pickingRef.current) map.getCanvas().style.cursor = '';
    };

    map.on('click', PLACES_LAYER_ID, handlePlaceClick);
    map.on('click', PLACES_SELECTED_LAYER_ID, handlePlaceClick);
    map.on('mouseenter', PLACES_LAYER_ID, handleMouseEnter);
    map.on('mouseenter', PLACES_SELECTED_LAYER_ID, handleMouseEnter);
    map.on('mouseleave', PLACES_LAYER_ID, handleMouseLeave);
    map.on('mouseleave', PLACES_SELECTED_LAYER_ID, handleMouseLeave);

    map.on('click', (e: maplibregl.MapMouseEvent) => {
      if (pickingRef.current && onPickOriginRef.current) {
        onPickOriginRef.current({
          latitude: Number(e.lngLat.lat.toFixed(6)),
          longitude: Number(e.lngLat.lng.toFixed(6)),
        });
      }
    });

    // Pause follow mode immediately if user manually pans map
    map.on('dragstart', () => {
      onUserPanRef.current?.();
    });

    // Recalculate dynamic GPS accuracy pixel radius on zoom end
    map.on('zoomend', () => {
      setZoomVersion((v) => v + 1);
    });

    mapRef.current = map;
    const t = window.setTimeout(() => map.resize(), 180);
    const ro =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => map.resize())
        : null;
    if (ro && containerRef.current) ro.observe(containerRef.current);

    return () => {
      window.clearTimeout(t);
      ro?.disconnect();
      registeredSpritesRef.current.clear();
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Switch basemap style cleanly
  const handleCycleStyle = () => {
    const order: MapStyleKey[] = ['liberty', 'bright', 'satellite'];
    const next = order[(order.indexOf(mapStyle) + 1) % order.length];
    setMapStyle(next);
    const map = mapRef.current;
    if (map) {
      styleReadyRef.current = false;
      map.setStyle(STYLE_SOURCES[next]);
    }
  };

  // Toggle 3D perspective & buildings
  const handleToggle3D = () => {
    const next = !is3D;
    setIs3D(next);
    const map = mapRef.current;
    if (!map) return;
    enhanceColorful3DBuildings(map, next);
    map.easeTo({
      pitch: next ? 46 : 0,
      bearing: next ? -12 : 0,
      duration: 550,
    });
  };

  // Update cursor during pick-origin mode
  useEffect(() => {
    const canvas = mapRef.current?.getCanvas();
    if (canvas) {
      canvas.style.cursor = pickingOrigin ? 'crosshair' : '';
    }
  }, [pickingOrigin]);

  // Update GeoJSON Source + Symbol Layer sprites cleanly whenever locations / selectedId / filter changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !styleReadyRef.current) return;

    let cancelled = false;

    async function syncPlacesGeoJson() {
      if (!map || cancelled || !styleReadyRef.current) return;
      ensurePlacesLayers(map);

      const visibleLocations = locations.filter((loc) => {
        if (!isValidCoord(loc.latitude, loc.longitude)) return false;
        if (hiddenIconKeys && hiddenIconKeys.size > 0) {
          const iconKey = resolveLocationIconKey(loc);
          if (hiddenIconKeys.has(iconKey)) return false;
        }
        return true;
      });

      // Preload all needed authentic PNG images in parallel
      const iconKeys = Array.from(new Set(visibleLocations.map(resolveLocationIconKey)));
      const loadedPairs = await Promise.all(
        iconKeys.map(async (k) => [k, await loadMarkerImage(k)] as const),
      );
      if (cancelled || mapRef.current !== map || !styleReadyRef.current) return;
      const loadedMap = new Map<string, HTMLImageElement | null>(loadedPairs);

      const features: GeoJSON.Feature<GeoJSON.Point>[] = visibleLocations.map((loc) => {
        const iconKey = resolveLocationIconKey(loc);
        const isSelected = loc.id === selectedId;
        // Stable sprite ID tied to location ID + iconKey + name + selected state
        const spriteId = `pill-${isSelected ? 's' : 'n'}-${iconKey}-${loc.id}`;

        if (!registeredSpritesRef.current.has(spriteId) && !map.hasImage(spriteId)) {
          const sprite = renderPillSprite(loc.name, loadedMap.get(iconKey) ?? null, isSelected);
          map.addImage(spriteId, sprite, { pixelRatio: SPRITE_DPR });
          registeredSpritesRef.current.add(spriteId);
        } else if (!registeredSpritesRef.current.has(spriteId)) {
          registeredSpritesRef.current.add(spriteId);
        }

        return {
          type: 'Feature',
          id: loc.id,
          properties: {
            id: loc.id,
            name: loc.name,
            iconKey,
            spriteId,
            selected: isSelected ? 1 : 0,
            sortKey: isSelected ? 0 : loc.isFeatured ? 1 : 2,
          },
          // Strictly [longitude, latitude] per GeoJSON & MapLibre WGS84 specification
          geometry: {
            type: 'Point',
            coordinates: [Number(loc.longitude), Number(loc.latitude)],
          },
        };
      });

      const src = map.getSource(PLACES_SOURCE_ID) as maplibregl.GeoJSONSource | undefined;
      if (src) {
        src.setData({ type: 'FeatureCollection', features });
      }
    }

    void syncPlacesGeoJson();

    return () => {
      cancelled = true;
    };
  }, [locations, selectedId, hiddenIconKeys, styleVersion]);

  // Smooth flyTo only when selectedId changes to a new location (never shifts coordinates)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selectedId) {
      lastFlySelectedRef.current = null;
      return;
    }
    if (routes.length > 0) return;
    if (lastFlySelectedRef.current === selectedId) return;

    const target = locationsByIdRef.current.get(selectedId);
    if (target) {
      lastFlySelectedRef.current = selectedId;
      map.flyTo({
        center: [Number(target.longitude), Number(target.latitude)],
        zoom: Math.max(map.getZoom(), 15.5),
        pitch: is3DRef.current ? 46 : 0,
        duration: 600,
      });
    }
  }, [selectedId, locations, routes.length]);

  // Render Route Lines + Origin & Live Blue GPS User Marker via native WebGL GeoJSON layers
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !styleReadyRef.current) return;

    ensureRouteLayers(map);
    ensureAuxLayers(map);

    const auxFeatures: GeoJSON.Feature<GeoJSON.Point>[] = [];
    // Only show separate green origin dot if origin is manual (not overlapping user GPS blue dot)
    const originMatchesUser =
      routeOrigin &&
      effectiveUserLocation &&
      Math.abs(routeOrigin.latitude - effectiveUserLocation.latitude) < 0.00005 &&
      Math.abs(routeOrigin.longitude - effectiveUserLocation.longitude) < 0.00005;

    if (routeOrigin && !originMatchesUser && isValidCoord(routeOrigin.latitude, routeOrigin.longitude)) {
      auxFeatures.push({
        type: 'Feature',
        properties: { kind: 'origin', accPx: 0 },
        geometry: {
          type: 'Point',
          coordinates: [Number(routeOrigin.longitude), Number(routeOrigin.latitude)],
        },
      });
    }
    if (effectiveUserLocation && isValidCoord(effectiveUserLocation.latitude, effectiveUserLocation.longitude)) {
      const accPx = metersToMapPixels(
        effectiveUserLocation.accuracy || 25,
        effectiveUserLocation.latitude,
        map.getZoom(),
      );
      auxFeatures.push({
        type: 'Feature',
        properties: { kind: 'user', accPx },
        geometry: {
          type: 'Point',
          coordinates: [
            Number(effectiveUserLocation.longitude),
            Number(effectiveUserLocation.latitude),
          ],
        },
      });
    }
    const auxSrc = map.getSource(AUX_POINTS_SOURCE_ID) as maplibregl.GeoJSONSource | undefined;
    auxSrc?.setData({ type: 'FeatureCollection', features: auxFeatures });

    // Routes
    const routeFeatures: GeoJSON.Feature<GeoJSON.LineString>[] = routes
      .filter((r) => r.geometry.length >= 2)
      .map((r, idx) => ({
        type: 'Feature',
        properties: { active: idx === activeRouteIndex ? 1 : 0 },
        geometry: { type: 'LineString', coordinates: r.geometry },
      }));
    const routeSrc = map.getSource(ROUTE_SOURCE_ID) as maplibregl.GeoJSONSource | undefined;
    routeSrc?.setData({ type: 'FeatureCollection', features: routeFeatures });

    // Fit full route only during preview (never override camera while active navigation follow mode runs)
    const activeRoute = routes[activeRouteIndex];
    if (!navigationActive && activeRoute && activeRoute.geometry.length >= 2) {
      const bounds = new maplibregl.LngLatBounds();
      for (const pt of activeRoute.geometry) {
        bounds.extend(pt);
      }
      const isNarrow = typeof window !== 'undefined' && window.innerWidth < 1024;
      map.fitBounds(bounds, {
        padding: {
          top: isFullscreen ? (isNarrow ? 128 : 96) : 80,
          bottom: isNarrow ? 400 : showLegend ? 160 : 96,
          left: !isNarrow && isFullscreen ? 440 : 56,
          right: isNarrow ? 56 : 72,
        },
        pitch: is3DRef.current ? 36 : 0,
        maxZoom: 16.5,
        duration: 750,
      });
    }
  }, [
    routes,
    activeRouteIndex,
    routeOrigin,
    effectiveUserLocation,
    styleVersion,
    zoomVersion,
    showLegend,
    navigationActive,
    isFullscreen,
  ]);

  // Smooth Follow-Mode Camera during active navigation (or manual recenter)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !effectiveUserLocation) return;
    if (!followUser && recenterNonce === 0) return;
    if (!followUser) return;

    map.easeTo({
      center: [Number(effectiveUserLocation.longitude), Number(effectiveUserLocation.latitude)],
      zoom: Math.max(map.getZoom(), 16.2),
      pitch: is3DRef.current ? 50 : 0,
      bearing:
        typeof effectiveUserLocation.heading === 'number' &&
        Number.isFinite(effectiveUserLocation.heading)
          ? effectiveUserLocation.heading
          : map.getBearing(),
      duration: 650,
    });
  }, [effectiveUserLocation, followUser, recenterNonce]);

  const handleResetView = () => {
    mapRef.current?.flyTo({
      center: [center[1], center[0]],
      zoom: interactive ? Math.max(zoom, 13.5) : zoom,
      pitch: is3D ? 44 : 0,
      bearing: is3D ? -10 : 0,
      duration: 600,
    });
    setGeoNotice('');
  };

  const handleLocateUser = () => {
    if (onRequestLocate) {
      onRequestLocate();
      if (effectiveUserLocation) {
        mapRef.current?.flyTo({
          center: [effectiveUserLocation.longitude, effectiveUserLocation.latitude],
          zoom: Math.max(mapRef.current.getZoom(), 15.5),
          pitch: is3D ? 44 : 0,
          duration: 600,
        });
      }
      return;
    }
    if (!navigator.geolocation) {
      setGeoNotice('Browser tidak mendukung geolokasi.');
      return;
    }
    setLocating(true);
    setGeoNotice('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude, accuracy, heading, speed } = pos.coords;
        const nextFix: GpsFix = {
          latitude,
          longitude,
          accuracy: Number.isFinite(accuracy) ? accuracy : 50,
          heading: typeof heading === 'number' ? heading : null,
          speed: typeof speed === 'number' ? speed : null,
          timestamp: pos.timestamp || Date.now(),
        };
        setInternalUserCoords(nextFix);
        onUserCoordsChange?.({ latitude, longitude });
        mapRef.current?.flyTo({
          center: [longitude, latitude],
          zoom: 15.5,
          pitch: is3D ? 44 : 0,
          duration: 600,
        });
        setLocating(false);
      },
      () => {
        setGeoNotice('Izin lokasi ditolak atau tidak tersedia.');
        setLocating(false);
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: 18_000 },
    );
  };

  // Resize MapLibre immediately whenever fullscreen layout changes
  useEffect(() => {
    const t1 = window.setTimeout(() => mapRef.current?.resize(), 60);
    const t2 = window.setTimeout(() => mapRef.current?.resize(), 240);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [isFullscreen]);

  const handleToggleFullscreen = () => {
    if (onControlledToggleFullscreen) {
      onControlledToggleFullscreen();
      return;
    }
    setInternalFullscreen((v) => !v);
    window.setTimeout(() => mapRef.current?.resize(), 180);
  };

  const resolvedControlsTopClass =
    controlsTopClass ||
    (isFullscreen
      ? 'right-3 top-[112px] lg:top-[68px]'
      : 'right-3 top-[112px] lg:top-3');

  return (
    <div
      ref={wrapperRef}
      data-testid={testId}
      data-fullscreen={isFullscreen ? 'true' : 'false'}
      className={`relative w-full overflow-hidden bg-[#CBE5F5] ${
        !onControlledToggleFullscreen && internalFullscreen
          ? 'fixed inset-0 z-[900] h-[100dvh] w-screen'
          : heightClass
      }`}
    >
      <div ref={containerRef} className="h-full w-full" />

      {/* Top-right modern controls */}
      {showControls && interactive && (
        <div
          className={`pointer-events-none absolute z-[400] flex flex-col items-end gap-2 ${resolvedControlsTopClass}`}
        >
          <div className="pointer-events-auto flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleToggle3D}
              title={is3D ? 'Beralih ke tampilan 2D datar' : 'Aktifkan tampilan 3D miring'}
              className={`inline-flex h-9 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold shadow-sm transition-colors ${
                is3D
                  ? 'border-[#163A5F] bg-[#163A5F] text-white'
                  : 'border-[#E7ECF2] bg-white text-[#163A5F] hover:bg-[#EAF3FB]'
              }`}
            >
              <Box className="h-3.5 w-3.5" />
              {is3D ? '3D' : '2D'}
            </button>
            <button
              type="button"
              onClick={handleCycleStyle}
              title="Ganti tema peta (3D Warna / Cerah / Satelit)"
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#E7ECF2] bg-white px-3 text-xs font-semibold text-[#163A5F] shadow-sm transition-colors hover:bg-[#EAF3FB]"
            >
              <Layers className="h-3.5 w-3.5 text-[#3978B8]" />
              {STYLE_LABELS[mapStyle]}
            </button>
            <button
              type="button"
              onClick={handleToggleFullscreen}
              title={isFullscreen ? 'Keluar layar penuh' : 'Perbesar peta (layar penuh)'}
              aria-label={isFullscreen ? 'Keluar layar penuh' : 'Layar penuh'}
              aria-pressed={isFullscreen}
              className={`inline-flex h-9 items-center gap-1.5 rounded-xl border px-2.5 text-xs font-semibold shadow-sm transition-colors ${
                isFullscreen
                  ? 'border-[#163A5F] bg-[#163A5F] text-white hover:bg-[#102c48]'
                  : 'border-[#E7ECF2] bg-white text-[#163A5F] hover:bg-[#EAF3FB]'
              }`}
            >
              {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
            </button>
          </div>

          <div className="pointer-events-auto flex flex-col gap-1.5">
            <button
              type="button"
              onClick={handleLocateUser}
              title="Tampilkan lokasi saya"
              aria-label="Lokasi pengguna"
              disabled={locating}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#E7ECF2] bg-white text-[#163A5F] shadow-sm transition-colors hover:bg-[#EAF3FB] disabled:opacity-50"
            >
              <Crosshair className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={handleResetView}
              title="Reset tampilan ke Kabupaten Jepara"
              aria-label="Reset peta"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#E7ECF2] bg-white text-[#163A5F] shadow-sm transition-colors hover:bg-[#EAF3FB]"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {pickingOrigin && (
        <div
          role="status"
          className="pointer-events-none absolute left-1/2 top-4 z-[420] -translate-x-1/2 rounded-full border border-[#163A5F]/20 bg-[#163A5F] px-4 py-2 text-xs font-semibold text-white shadow-xl"
        >
          Klik titik mana saja di peta sebagai lokasi asal rute
        </div>
      )}

      {geoNotice && (
        <div
          role="status"
          className="absolute bottom-[74px] left-3 z-[400] rounded-xl border border-[#E7ECF2] bg-white px-3 py-2 text-xs font-medium text-[#172B40] shadow-md"
        >
          {geoNotice}
        </div>
      )}

      {/* COMPACT FLOATING MAP LEGEND INSIDE MAP CONTAINER (dynamically lifts above detail card) */}
      {showLegend && interactive && (
        <div
          className={`pointer-events-none absolute inset-x-0 z-[380] flex px-3 transition-[bottom] duration-200 ${legendBottomOffsetClass}`}
        >
          <IconLegendStrip
            floating
            hiddenIconKeys={hiddenIconKeys}
            onToggleIcon={onToggleLegendIcon}
            onResetAll={onResetLegendIcons}
            priorityKeys={legendPriorityKeys}
          />
        </div>
      )}
    </div>
  );
}
