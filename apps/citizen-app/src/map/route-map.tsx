'use dom';

import 'maplibre-gl/dist/maplibre-gl.css';
import { IS_DOM, type DOMProps } from 'expo/dom';
import type {
  ExpressionSpecification,
  GeoJSONSource,
  GeoJSONSourceSpecification,
  MapMouseEvent,
  PointLike,
} from 'maplibre-gl';
// Build CSP: carga el worker desde una URL en vez de armarlo desde su propio codigo, que Metro
// transforma para Hermes en iOS/Android (ver scripts/copy-maplibre-worker.js).
import maplibregl from 'maplibre-gl/dist/maplibre-gl-csp.js';
import { useEffect, useRef } from 'react';
import type { RouteGeoJson } from '@/api/types';

/**
 * Mapa de una ruta con MapLibre GL JS. Es un componente DOM de Expo: en web se renderiza tal cual
 * y en iOS/Android dentro de una WebView, asi que funciona en Expo Go sin build nativo.
 * Solo recibe props serializables; las funciones son acciones asincronas hacia el lado nativo.
 */

/** Estilo base sin API key (OpenFreeMap, datos de OpenStreetMap). */
const BASEMAP_STYLE = 'https://tiles.openfreemap.org/styles/liberty';
/** Valle de Aburra: el mismo recorte del OSM del motor de rutas (infra/otp/versions.json). */
const VALLEY_BOUNDS: [number, number, number, number] = [-75.8, 5.98, -75.25, 6.5];
const MEDELLIN_CENTER: [number, number] = [-75.5636, 6.2518];

const SOURCE = 'route';
// EXPO_BASE_URL suele ser '/': sin quitar la barra final quedaria '//vendor/...' (otro host).
maplibregl.setWorkerUrl(`${(process.env.EXPO_BASE_URL ?? '').replace(/\/+$/, '')}/vendor/maplibre-gl-csp-worker.js`);
const isKind = (kind: 'shape' | 'stop'): ExpressionSpecification => ['==', ['get', 'kind'], kind];
const selectedFilter = (stopId: string | null): ExpressionSpecification => [
  'all',
  isKind('stop'),
  ['==', ['get', 'stopId'], stopId ?? ''],
];

export default function RouteMap({
  geojson,
  selectedStopId,
  highContrast,
  onSelectStop,
}: {
  geojson: RouteGeoJson;
  selectedStopId: string | null;
  highContrast: boolean;
  /** null = se toco el mapa fuera de un paradero. */
  onSelectStop: (stopId: string | null) => Promise<void>;
  dom?: DOMProps;
}) {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<maplibregl.Map | null>(null);
  const loaded = useRef(false);
  // Ultimos valores de las props, para los manejadores registrados una sola vez.
  const latest = useRef({ geojson, selectedStopId, onSelectStop });
  useEffect(() => {
    latest.current = { geojson, selectedStopId, onSelectStop };
  });

  const color = `#${geojson.route.color ?? '1565C0'}`;

  // Crear el mapa una vez por esquema de colores (el alto contraste cambia grosores y bordes).
  useEffect(() => {
    if (!container.current) return;
    // En la WebView (iOS/Android) la pagina no tiene altura propia: que ocupe todo el componente.
    if (IS_DOM) {
      for (const el of [document.documentElement, document.body, document.getElementById('root')]) {
        if (el) Object.assign(el.style, { height: '100%', margin: '0' });
      }
    }

    const m = new maplibregl.Map({
      container: container.current,
      style: BASEMAP_STYLE,
      center: MEDELLIN_CENTER,
      zoom: 13,
      maxBounds: VALLEY_BOUNDS,
      attributionControl: { compact: true },
    });
    map.current = m;
    m.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');

    m.on('load', () => {
      const { geojson: data, selectedStopId: selected } = latest.current;
      m.addSource(SOURCE, { type: 'geojson', data: asSourceData(data) });
      m.addLayer({
        id: 'shape-casing',
        type: 'line',
        source: SOURCE,
        filter: isKind('shape'),
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: { 'line-color': highContrast ? '#000000' : '#FFFFFF', 'line-width': highContrast ? 12 : 9 },
      });
      m.addLayer({
        id: 'shape-line',
        type: 'line',
        source: SOURCE,
        filter: isKind('shape'),
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: { 'line-color': color, 'line-width': highContrast ? 7 : 5 },
      });
      m.addLayer({
        id: 'stops',
        type: 'circle',
        source: SOURCE,
        filter: isKind('stop'),
        paint: {
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 12, 4, 16, 8],
          'circle-color': '#FFFFFF',
          'circle-stroke-color': highContrast ? '#000000' : color,
          'circle-stroke-width': highContrast ? 4 : 3,
        },
      });
      m.addLayer({
        id: 'stop-selected',
        type: 'circle',
        source: SOURCE,
        filter: selectedFilter(selected),
        paint: {
          'circle-radius': 12,
          'circle-color': color,
          'circle-stroke-color': highContrast ? '#000000' : '#FFFFFF',
          'circle-stroke-width': 4,
        },
      });
      loaded.current = true;
      fitRoute(m, data, false);
    });

    m.on('click', (e: MapMouseEvent) => {
      // Area de toque generosa: un paradero a 12 px del dedo cuenta como tocado.
      const box: [PointLike, PointLike] = [
        [e.point.x - 12, e.point.y - 12],
        [e.point.x + 12, e.point.y + 12],
      ];
      const hit = m.queryRenderedFeatures(box, { layers: ['stops'] })[0];
      void latest.current.onSelectStop((hit?.properties?.stopId as string | undefined) ?? null);
    });
    m.on('mouseenter', 'stops', () => (m.getCanvas().style.cursor = 'pointer'));
    m.on('mouseleave', 'stops', () => (m.getCanvas().style.cursor = ''));

    return () => {
      loaded.current = false;
      map.current = null;
      m.remove();
    };
  }, [highContrast, color]);

  // Otra ruta: reemplazar datos y encuadrar.
  useEffect(() => {
    const m = map.current;
    if (!m || !loaded.current) return;
    (m.getSource(SOURCE) as GeoJSONSource | undefined)?.setData(asSourceData(geojson));
    fitRoute(m, geojson, true);
  }, [geojson]);

  // Paradero seleccionado (desde el mapa o desde la lista): resaltarlo y llevarlo a la vista.
  useEffect(() => {
    const m = map.current;
    if (!m || !loaded.current) return;
    m.setFilter('stop-selected', selectedFilter(selectedStopId));
    const stop = geojson.features.find((f) => f.properties.kind === 'stop' && f.properties.stopId === selectedStopId);
    if (stop?.geometry.type === 'Point') {
      m.easeTo({ center: stop.geometry.coordinates, zoom: Math.max(m.getZoom(), 15.5), duration: 600 });
    }
  }, [selectedStopId, geojson]);

  return (
    <div
      ref={container}
      role="img"
      aria-label={`Mapa de la ruta ${geojson.route.shortName ?? geojson.route.routeId}`}
      style={{ position: 'relative', width: '100%', height: '100%', minHeight: 240, flex: 1 }}
    />
  );
}

/** Nuestro tipo es GeoJSON valido; MapLibre usa el de @types/geojson. */
const asSourceData = (data: RouteGeoJson) => data as unknown as GeoJSONSourceSpecification['data'];

function fitRoute(m: maplibregl.Map, data: RouteGeoJson, animate: boolean) {
  if (!data.bbox) return;
  const [minLon, minLat, maxLon, maxLat] = data.bbox;
  m.fitBounds(
    [
      [minLon, minLat],
      [maxLon, maxLat],
    ],
    { padding: 40, animate },
  );
}
