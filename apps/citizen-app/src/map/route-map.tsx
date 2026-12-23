'use dom';

import { colors } from '@mobi/design-tokens';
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
import type { MapSelection, VehiclesGeoJson } from './live-vehicles';
import { VehicleAnimator } from './vehicle-animator';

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
const VEHICLES = 'vehicles';
// EXPO_BASE_URL suele ser '/': sin quitar la barra final quedaria '//vendor/...' (otro host).
maplibregl.setWorkerUrl(`${(process.env.EXPO_BASE_URL ?? '').replace(/\/+$/, '')}/vendor/maplibre-gl-csp-worker.js`);
const isKind = (kind: 'shape' | 'stop'): ExpressionSpecification => ['==', ['get', 'kind'], kind];
const selectedStopFilter = (sel: MapSelection): ExpressionSpecification => [
  'all',
  isKind('stop'),
  ['==', ['get', 'stopId'], sel?.kind === 'stop' ? sel.id : ''],
];
const selectedVehicleFilter = (sel: MapSelection): ExpressionSpecification => [
  '==',
  ['get', 'vehicleId'],
  sel?.kind === 'vehicle' ? sel.id : '',
];

export default function RouteMap({
  geojson,
  vehicles,
  selectedKind,
  selectedId,
  highContrast,
  originLat,
  originLon,
  destinationLat,
  destinationLon,
  pinLat,
  pinLon,
  onSelect,
}: {
  geojson: RouteGeoJson;
  /** Buses en vivo de la ruta (se actualiza cada pocos segundos). */
  vehicles: VehiclesGeoJson;
  /** Seleccion en dos props planas: los efectos dependen de valores, no de un objeto nuevo en cada render. */
  selectedKind: 'stop' | 'vehicle' | null;
  selectedId: string | null;
  highContrast: boolean;
  /** Origen y destino del viaje, tambien en props planas. */
  originLat: number | null;
  originLon: number | null;
  destinationLat: number | null;
  destinationLon: number | null;
  /** Punto tocado del que se muestra la direccion. */
  pinLat: number | null;
  pinLon: number | null;
  /** null = se toco el mapa fuera de un paradero o bus. Siempre llega el punto tocado. */
  onSelect: (selection: MapSelection, lat: number, lon: number) => Promise<void>;
  dom?: DOMProps;
}) {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<maplibregl.Map | null>(null);
  const loaded = useRef(false);
  const animator = useRef<VehicleAnimator | null>(null);
  const frameRequest = useRef<number | null>(null);
  const lastDraw = useRef(0);
  const selection: MapSelection = selectedKind && selectedId ? { kind: selectedKind, id: selectedId } : null;
  // Ultimos valores de las props, para los manejadores registrados una sola vez.
  const latest = useRef({ geojson, vehicles, selection, onSelect });
  useEffect(() => {
    latest.current = { geojson, vehicles, selection, onSelect };
  });

  // Color de marca, no el del operador que llega en `geojson.route.color`.
  const color = (highContrast ? colors.highContrast : colors.default).primary;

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
    const outline = highContrast ? '#000000' : '#FFFFFF';

    m.on('load', () => {
      const { geojson: data, vehicles: buses, selection: sel } = latest.current;
      m.addSource(SOURCE, { type: 'geojson', data: asSourceData(data) });
      // Respetar "reducir movimiento" del sistema: los buses saltan en vez de deslizarse.
      const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
      animator.current = new VehicleAnimator(reduceMotion);
      animator.current.setRoute(data);
      animator.current.update(buses, performance.now());
      m.addSource(VEHICLES, { type: 'geojson', data: asSourceData(animator.current.frame(performance.now()).data) });

      // Ruta: trazado con borde y paraderos.
      m.addLayer({
        id: 'shape-casing',
        type: 'line',
        source: SOURCE,
        filter: isKind('shape'),
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: { 'line-color': outline, 'line-width': highContrast ? 12 : 9 },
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
        filter: selectedStopFilter(sel),
        paint: {
          'circle-radius': 12,
          'circle-color': color,
          'circle-stroke-color': outline,
          'circle-stroke-width': 4,
        },
      });

      // Buses: punto oscuro; los accesibles llevan ademas un anillo verde (la tarjeta lo dice en texto).
      // Sin reporte reciente se atenuan.
      const staleOpacity: ExpressionSpecification = ['case', ['get', 'stale'], 0.45, 1];
      m.addLayer({
        id: 'vehicles-accessible',
        type: 'circle',
        source: VEHICLES,
        filter: ['==', ['get', 'accessible'], true],
        paint: {
          'circle-radius': 14,
          'circle-color': colors.default.success,
          'circle-stroke-color': outline,
          'circle-stroke-width': 2,
          'circle-opacity': staleOpacity,
          'circle-stroke-opacity': staleOpacity,
        },
      });
      m.addLayer({
        id: 'vehicles',
        type: 'circle',
        source: VEHICLES,
        paint: {
          'circle-radius': 9,
          'circle-color': colors.default.text,
          'circle-stroke-color': '#FFFFFF',
          'circle-stroke-width': highContrast ? 3 : 2.5,
          'circle-opacity': staleOpacity,
          'circle-stroke-opacity': staleOpacity,
        },
      });
      m.addLayer({
        id: 'vehicle-selected',
        type: 'circle',
        source: VEHICLES,
        filter: selectedVehicleFilter(sel),
        paint: {
          'circle-radius': 18,
          'circle-color': 'rgba(0,0,0,0)',
          'circle-stroke-color': highContrast ? '#000000' : color,
          'circle-stroke-width': 4,
        },
      });
      loaded.current = true;
      fitRoute(m, data, false);
    });

    m.on('click', (e: MapMouseEvent) => {
      // Area de toque generosa (12 px alrededor del dedo). Un bus tapa al paradero que tenga debajo.
      const box: [PointLike, PointLike] = [
        [e.point.x - 12, e.point.y - 12],
        [e.point.x + 12, e.point.y + 12],
      ];
      const bus = m.queryRenderedFeatures(box, { layers: ['vehicles'] })[0];
      const stop = bus ? undefined : m.queryRenderedFeatures(box, { layers: ['stops'] })[0];
      const sel: MapSelection = bus
        ? { kind: 'vehicle', id: String(bus.properties.vehicleId) }
        : stop
          ? { kind: 'stop', id: String(stop.properties.stopId) }
          : null;
      void latest.current.onSelect(sel, e.lngLat.lat, e.lngLat.lng);
    });
    for (const layer of ['stops', 'vehicles']) {
      m.on('mouseenter', layer, () => (m.getCanvas().style.cursor = 'pointer'));
      m.on('mouseleave', layer, () => (m.getCanvas().style.cursor = ''));
    }

    return () => {
      if (frameRequest.current !== null) cancelAnimationFrame(frameRequest.current);
      frameRequest.current = null;
      animator.current = null;
      loaded.current = false;
      map.current = null;
      m.remove();
    };
  }, [highContrast, color]);

  // Otra ruta: reemplazar datos y encuadrar. Depende de la clave y no del objeto: en iOS/Android
  // las props llegan copiadas en cada render y la camara se reencuadraria sin que la ruta cambie.
  const routeKey = `${geojson.gtfsVersion}/${geojson.route.routeId}`;
  useEffect(() => {
    const m = map.current;
    if (!m || !loaded.current) return;
    const data = latest.current.geojson;
    (m.getSource(SOURCE) as GeoJSONSource | undefined)?.setData(asSourceData(data));
    animator.current?.setRoute(data);
    fitRoute(m, data, true);
  }, [routeKey]);

  // Marcadores de origen (A) y destino (B): la letra los distingue sin depender del color.
  useEffect(() => {
    const m = map.current;
    if (!m) return;
    const points: [string, string, number | null, number | null][] = [
      ['A', color, originLat, originLon],
      ['B', colors.default.text, destinationLat, destinationLon],
    ];
    const markers = points.flatMap(([letter, background, lat, lon]) =>
      lat === null || lon === null
        ? []
        : [new maplibregl.Marker({ element: endpointElement(letter, background) }).setLngLat([lon, lat]).addTo(m)],
    );
    return () => markers.forEach((marker) => marker.remove());
  }, [originLat, originLon, destinationLat, destinationLon, highContrast, color]);

  // Marcador del punto tocado; la camara no se mueve porque la persona ya lo esta viendo.
  useEffect(() => {
    const m = map.current;
    if (!m || pinLat === null || pinLon === null) return;
    const marker = new maplibregl.Marker({ color }).setLngLat([pinLon, pinLat]).addTo(m);
    return () => void marker.remove();
  }, [pinLat, pinLon, highContrast, color]);

  // Al cambiar un extremo del viaje: mostrar ambos, o acercarse al unico elegido.
  useEffect(() => {
    const m = map.current;
    if (!m) return;
    const points: [number, number][] = [];
    if (originLat !== null && originLon !== null) points.push([originLon, originLat]);
    if (destinationLat !== null && destinationLon !== null) points.push([destinationLon, destinationLat]);
    if (points.length === 2) {
      const bounds = new maplibregl.LngLatBounds(points[0], points[0]).extend(points[1]);
      m.fitBounds(bounds, { padding: 60, maxZoom: 15.5 });
    } else if (points.length === 1) {
      m.easeTo({ center: points[0], zoom: Math.max(m.getZoom(), 15), duration: 600 });
    }
  }, [originLat, originLon, destinationLat, destinationLon]);

  // Nuevas posiciones de los buses: el animador las desliza por la ruta; la camara se queda quieta.
  useEffect(() => {
    const m = map.current;
    const anim = animator.current;
    if (!m || !loaded.current || !anim) return;
    anim.update(vehicles, performance.now());
    const draw = (now: number) => {
      frameRequest.current = null;
      const { data, moving } = anim.frame(now);
      // ~20 cuadros por segundo bastan para un bus y le ahorran trabajo a la WebView.
      if (now - lastDraw.current >= 50 || !moving) {
        lastDraw.current = now;
        (m.getSource(VEHICLES) as GeoJSONSource | undefined)?.setData(asSourceData(data));
      }
      if (moving) frameRequest.current = requestAnimationFrame(draw);
    };
    if (frameRequest.current !== null) cancelAnimationFrame(frameRequest.current);
    frameRequest.current = requestAnimationFrame(draw);
  }, [vehicles]);

  // Seleccion (desde el mapa o desde la lista): resaltar y llevar a la vista solo cuando cambia.
  useEffect(() => {
    const m = map.current;
    if (!m || !loaded.current) return;
    const sel: MapSelection = selectedKind && selectedId ? { kind: selectedKind, id: selectedId } : null;
    m.setFilter('stop-selected', selectedStopFilter(sel));
    m.setFilter('vehicle-selected', selectedVehicleFilter(sel));
    const { geojson: data, vehicles: buses } = latest.current;
    const center =
      sel?.kind === 'stop'
        ? data.features.find((f) => f.properties.kind === 'stop' && f.properties.stopId === sel.id)?.geometry
        : sel?.kind === 'vehicle'
          ? buses.features.find((f) => f.properties.vehicleId === sel.id)?.geometry
          : undefined;
    if (center?.type === 'Point') {
      m.easeTo({ center: center.coordinates, zoom: Math.max(m.getZoom(), 15.5), duration: 600 });
    }
  }, [selectedKind, selectedId]);

  return (
    <div
      ref={container}
      role="img"
      aria-label={`Mapa de la ruta ${geojson.route.shortName ?? geojson.route.routeId} con sus paraderos y buses en vivo`}
      style={{ position: 'relative', width: '100%', height: '100%', minHeight: 240, flex: 1 }}
    />
  );
}

function endpointElement(letter: string, background: string) {
  const el = document.createElement('div');
  el.textContent = letter;
  Object.assign(el.style, {
    width: '30px',
    height: '30px',
    borderRadius: '50%',
    background,
    color: '#FFFFFF',
    border: '3px solid #FFFFFF',
    boxShadow: '0 0 0 2px #000000',
    font: 'bold 15px sans-serif',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  });
  return el;
}

/** Nuestros tipos son GeoJSON valido; MapLibre usa los de @types/geojson. */
const asSourceData = (data: RouteGeoJson | VehiclesGeoJson) => data as unknown as GeoJSONSourceSpecification['data'];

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
