/**
 * Tipos de las respuestas del backend, escritos a mano a partir de los DTOs de mobi_backend
 * (docs/contract.md). Cuando el backend exponga OpenAPI, Orval los generara.
 */

export type Role = 'citizen' | 'reviewer' | 'admin';
export type Language = 'es' | 'en';

export type Me = {
  userId: string;
  role: Role;
  language: Language;
  roleUpdatedAt: string | null;
  /** null = la persona ciudadana aun no acepta terminos y politica de datos. */
  registeredAt: string | null;
  createdAt: string;
};

/** Valores provisionales del backend (accessibility-constraints.vo.ts). */
export const MOBILITY_MODES = ['walking', 'wheelchair', 'walking_aid', 'other'] as const;
export type MobilityMode = (typeof MOBILITY_MODES)[number];
export const RANGES = {
  maxSlopePct: { min: 0, max: 30, step: 1 },
  maxWalkM: { min: 0, max: 5000, step: 100 },
  transferTimeFactor: { min: 1, max: 3, step: 0.25 },
} as const;

export type AccessibilityProfileInput = {
  mobilityMode: MobilityMode;
  stepFreeRequired: boolean;
  maxSlopePct: number | null;
  maxWalkM: number | null;
  transferTimeFactor: number;
  audioGuidance: boolean;
  highContrast: boolean;
};

export type AccessibilityProfile = AccessibilityProfileInput & {
  userId: string;
  updatedAt: string | null;
};

export type Consent = {
  consentId: string;
  purpose: string;
  policyVersion: number;
  grantedAt: string;
  revokedAt: string | null;
};

/** GET /legal/documents (publico). */
export type LegalDocuments = {
  termsOfService: { version: number };
  personalDataPolicy: { version: number };
};

export type AcceptedLegalVersions = { acceptedTermsVersion: number; acceptedDataPolicyVersion: number };

export function needsRegistration(me: Me): boolean {
  return me.role === 'citizen' && me.registeredAt === null;
}

/** GET /network/routes (publico). Colores en hex sin '#'. */
export type NetworkRoute = {
  routeId: string;
  shortName: string | null;
  longName: string | null;
  type: number;
  color: string | null;
  textColor: string | null;
};

export type NetworkRouteList = { version: string | null; routes: NetworkRoute[] };

export type WheelchairBoarding = 'UNKNOWN' | 'ACCESSIBLE' | 'NOT_ACCESSIBLE';

type Position = [lon: number, lat: number];

export type RouteShapeFeature = {
  type: 'Feature';
  id: string;
  geometry: { type: 'LineString'; coordinates: Position[] };
  properties: { kind: 'shape'; shapeId: string; routeId: string; color: string | null };
};

export type RouteStopFeature = {
  type: 'Feature';
  id: string;
  geometry: { type: 'Point'; coordinates: Position };
  properties: {
    kind: 'stop';
    sequence: number;
    stopId: string;
    code: string | null;
    name: string;
    desc: string | null;
    wheelchairBoarding: WheelchairBoarding;
  };
};

/** GET /network/routes/:routeId/geojson (publico): trazados y paraderos, coordenadas [lon, lat]. */
export type RouteGeoJson = {
  type: 'FeatureCollection';
  gtfsVersion: string;
  route: NetworkRoute;
  bbox?: [minLon: number, minLat: number, maxLon: number, maxLat: number];
  features: (RouteShapeFeature | RouteStopFeature)[];
};

/** GET /monitoring/gtfs-rt/vehicle-positions.json (publico): FeedMessage GTFS-Realtime en JSON. */
export type GtfsRtWheelchairAccessible = 'NO_VALUE' | 'UNKNOWN' | 'WHEELCHAIR_ACCESSIBLE' | 'WHEELCHAIR_INACCESSIBLE';

export type GtfsRtVehiclePositionsFeed = {
  header: { gtfsRealtimeVersion: string; incrementality: string; timestamp: number };
  entity?: {
    id: string;
    vehicle: {
      trip?: { routeId: string; tripId?: string; directionId?: number };
      vehicle: { id: string; label?: string; wheelchairAccessible?: GtfsRtWheelchairAccessible };
      position: { latitude: number; longitude: number; bearing?: number; speed?: number };
      /** Segundos Unix del ultimo reporte. */
      timestamp?: number;
    };
  }[];
};

/** Lugar del geocodificador (GET /journeys/places/search y /reverse, requieren sesion). */
export type Place = {
  label: string;
  /** Via, barrio o municipio, para distinguir homonimos. Puede ir vacio. */
  context: string;
  lat: number;
  lon: number;
};
