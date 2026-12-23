import type { GtfsRtVehiclePositionsFeed, WheelchairBoarding } from '@/api/types';

/** Un bus en vivo, ya filtrado por ruta y listo para el mapa y las tarjetas. */
export type LiveVehicle = {
  id: string;
  /** Placa, si el operador la reporta. */
  label: string | null;
  lat: number;
  lon: number;
  bearing: number | null;
  speedKmh: number | null;
  wheelchair: WheelchairBoarding;
  /** Segundos desde el ultimo reporte, medidos con el reloj del servidor (no el del celular). */
  ageS: number;
  /** Instante Unix (s) del reporte: distingue un reporte nuevo de uno repetido. */
  reportTs: number | null;
};

/** A partir de este tiempo sin reportar, el bus se dibuja atenuado (el backend usa 180 s para "fresco"). */
export const STALE_AFTER_S = 180;

const WHEELCHAIR: Record<string, WheelchairBoarding> = {
  WHEELCHAIR_ACCESSIBLE: 'ACCESSIBLE',
  WHEELCHAIR_INACCESSIBLE: 'NOT_ACCESSIBLE',
};

export function vehiclesOfRoute(feed: GtfsRtVehiclePositionsFeed, routeId: string): LiveVehicle[] {
  const now = feed.header.timestamp;
  return (feed.entity ?? [])
    .filter((e) => e.vehicle.trip?.routeId === routeId)
    .map(({ vehicle: v }) => ({
      id: v.vehicle.id,
      label: v.vehicle.label ?? null,
      lat: v.position.latitude,
      lon: v.position.longitude,
      bearing: v.position.bearing ?? null,
      speedKmh: v.position.speed === undefined ? null : Math.round(v.position.speed * 3.6),
      wheelchair: WHEELCHAIR[v.vehicle.wheelchairAccessible ?? ''] ?? 'UNKNOWN',
      ageS: v.timestamp === undefined ? Infinity : Math.max(0, now - v.timestamp),
      reportTs: v.timestamp ?? null,
    }));
}

/** Buses como FeatureCollection para MapLibre (props serializables hacia el componente DOM). */
export function vehiclesGeoJson(vehicles: LiveVehicle[]) {
  return {
    type: 'FeatureCollection' as const,
    features: vehicles.map((v) => ({
      type: 'Feature' as const,
      id: v.id,
      geometry: { type: 'Point' as const, coordinates: [v.lon, v.lat] as [number, number] },
      properties: {
        vehicleId: v.id,
        accessible: v.wheelchair === 'ACCESSIBLE',
        stale: !(v.ageS < STALE_AFTER_S),
        reportTs: v.reportTs,
      },
    })),
  };
}

export type VehiclesGeoJson = ReturnType<typeof vehiclesGeoJson>;

/** "hace 40 s", "hace 3 min". */
export function formatAge(ageS: number): string {
  if (!Number.isFinite(ageS)) return 'sin hora de reporte';
  if (ageS < 60) return `hace ${Math.round(ageS)} s`;
  return `hace ${Math.round(ageS / 60)} min`;
}

/** Lo que esta seleccionado en el mapa: un paradero o un bus. */
export type MapSelection = { kind: 'stop' | 'vehicle'; id: string } | null;
