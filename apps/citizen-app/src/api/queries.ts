import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';
import { useAuth } from '@/auth/auth-context';
import { config } from '@/config';
import { ApiError, createHttp } from './http';
import type {
  AcceptedLegalVersions,
  AccessibilityProfile,
  AccessibilityProfileInput,
  Consent,
  GtfsRtVehiclePositionsFeed,
  Language,
  LegalDocuments,
  Me,
  NetworkRouteList,
  Place,
  RouteGeoJson,
} from './types';

/** Una funcion por endpoint del backend; las pantallas usan estos hooks y no llaman fetch. */

export const queryKeys = {
  health: ['health'],
  me: ['me'],
  profile: ['me', 'accessibility-profile'],
  consents: ['me', 'consents'],
  legal: ['legal', 'documents'],
  accessibilityPolicy: ['accessibility', 'policy'],
  networkRoutes: ['network', 'routes'],
  routeGeoJson: (routeId: string) => ['network', 'routes', routeId, 'geojson'] as const,
  vehiclePositions: ['monitoring', 'vehicle-positions'],
  placeSearch: (text: string, near?: { lat: number; lon: number }) =>
    ['journeys', 'places', 'search', text, near?.lat ?? null, near?.lon ?? null] as const,
  placeAtPoint: (lat: number, lon: number) => ['journeys', 'places', 'reverse', lat, lon] as const,
} as const;
const keys = queryKeys;

function useHttp() {
  const { getAccessToken } = useAuth();
  return useMemo(() => createHttp(getAccessToken), [getAccessToken]);
}

export function useHealth() {
  const http = useHttp();
  return useQuery({
    queryKey: keys.health,
    queryFn: () => http<{ status: string }>('/health', { auth: false }),
    refetchInterval: 30_000,
  });
}

/** Red de transporte vigente (GTFS estatico). Publico; cambia poco, se cachea 5 minutos como en el backend. */
export function useNetworkRoutes() {
  const http = useHttp();
  return useQuery({
    queryKey: keys.networkRoutes,
    queryFn: () => http<NetworkRouteList>('/network/routes', { auth: false }),
    staleTime: 5 * 60_000,
  });
}

/** Trazados y paraderos de una ruta, en GeoJSON, para el mapa. */
export function useRouteGeoJson(routeId: string | undefined) {
  const http = useHttp();
  return useQuery({
    queryKey: keys.routeGeoJson(routeId ?? ''),
    queryFn: () => http<RouteGeoJson>(`/network/routes/${encodeURIComponent(routeId!)}/geojson`, { auth: false }),
    enabled: !!routeId,
    staleTime: 5 * 60_000,
  });
}

/**
 * Posiciones de los buses en vivo (feed GTFS-Realtime en JSON, publico). Se refresca cada 15 s
 * solo mientras `enabled` (la pantalla del mapa esta enfocada).
 */
export function useVehiclePositions(enabled: boolean) {
  const http = useHttp();
  return useQuery({
    queryKey: keys.vehiclePositions,
    queryFn: () => http<GtfsRtVehiclePositionsFeed>('/monitoring/gtfs-rt/vehicle-positions.json', { auth: false }),
    enabled,
    refetchInterval: enabled ? 15_000 : false,
    staleTime: 10_000,
  });
}

/** El backend exige al menos estos caracteres para buscar. */
export const MIN_SEARCH_LENGTH = 3;

/** Sugerencias de lugares para un texto; `near` prioriza lo cercano. */
export function usePlaceSearch(text: string, near?: { lat: number; lon: number }) {
  const http = useHttp();
  return useQuery({
    queryKey: keys.placeSearch(text, near),
    queryFn: () => {
      const bias = near ? `&lat=${near.lat}&lon=${near.lon}` : '';
      return http<{ places: Place[] }>(`/journeys/places/search?q=${encodeURIComponent(text)}${bias}`);
    },
    enabled: text.length >= MIN_SEARCH_LENGTH,
    staleTime: 5 * 60_000,
  });
}

/** Nombre del lugar mas cercano a un punto marcado en el mapa; sin punto no consulta. */
export function usePlaceAtPoint(point: { lat: number; lon: number } | undefined) {
  const http = useHttp();
  return useQuery({
    queryKey: keys.placeAtPoint(point?.lat ?? 0, point?.lon ?? 0),
    queryFn: () => http<{ place: Place | null }>(`/journeys/places/reverse?lat=${point!.lat}&lon=${point!.lon}`),
    enabled: !!point,
    staleTime: 5 * 60_000,
  });
}

/** La primera llamada crea el usuario en el backend con rol citizen. */
export function useMe() {
  const http = useHttp();
  return useQuery({ queryKey: keys.me, queryFn: () => http<Me>('/me') });
}

/** Versiones vigentes de terminos y politica de datos. Publico: se usa antes de tener cuenta. */
export function useLegalDocuments() {
  const http = useHttp();
  return useQuery({
    queryKey: keys.legal,
    queryFn: () => http<LegalDocuments>('/legal/documents', { auth: false }),
    staleTime: 0,
  });
}

/** Version vigente de la politica de datos de accesibilidad. Publico. */
export function useAccessibilityPolicy() {
  const http = useHttp();
  return useQuery({
    queryKey: keys.accessibilityPolicy,
    queryFn: () => http<{ version: number }>('/accessibility/policy', { auth: false }),
    staleTime: 0,
  });
}

/**
 * Acepta terminos y politica de datos. Idempotente en el backend. No actualiza la cache de /me:
 * quien llama lo hace al terminar todo el registro (si no, la app saltaria a Inicio antes de
 * guardar el perfil de accesibilidad).
 */
export function useCompleteRegistration() {
  const http = useHttp();
  return useMutation({
    mutationFn: (accepted: AcceptedLegalVersions) =>
      http<Me>('/me/registration', { method: 'POST', body: accepted }),
  });
}

export function useUpdateLanguage() {
  const http = useHttp();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (language: Language) => http<Me>('/me', { method: 'PATCH', body: { language } }),
    onSuccess: (me) => qc.setQueryData(keys.me, me),
  });
}

/** null = la persona no ha declarado necesidades (el backend responde 404). */
export function useAccessibilityProfile() {
  const http = useHttp();
  return useQuery({
    queryKey: keys.profile,
    queryFn: async () => {
      try {
        return await http<AccessibilityProfile>('/me/accessibility-profile');
      } catch (e) {
        if (e instanceof ApiError && e.status === 404) return null;
        throw e;
      }
    },
  });
}

export function useConsents() {
  const http = useHttp();
  return useQuery({ queryKey: keys.consents, queryFn: () => http<Consent[]>('/me/consents') });
}

export function hasActiveConsent(consents: Consent[] | undefined): boolean {
  return !!consents?.some((c) => c.revokedAt === null);
}

export function useSaveAccessibilityProfile() {
  const http = useHttp();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { profile: AccessibilityProfileInput; acceptedPolicyVersion?: number }) =>
      http<AccessibilityProfile>('/me/accessibility-profile', {
        method: 'PUT',
        body: { ...v.profile, acceptedPolicyVersion: v.acceptedPolicyVersion },
      }),
    onSuccess: (profile) => {
      qc.setQueryData(keys.profile, profile);
      void qc.invalidateQueries({ queryKey: keys.consents });
    },
  });
}

export function useRevokeAccessibilityProfile() {
  const http = useHttp();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => http<void>('/me/accessibility-profile', { method: 'DELETE' }),
    onSuccess: () => {
      qc.setQueryData(keys.profile, null);
      void qc.invalidateQueries({ queryKey: keys.consents });
    },
  });
}

/** Version de politica a enviar si el backend la pide (422 CONSENT_REQUIRED trae la vigente). */
export function policyVersionFrom(error: unknown): number | null {
  if (error instanceof ApiError && error.status === 422 && error.body.code === 'CONSENT_REQUIRED') {
    return Number(error.body.currentPolicyVersion ?? config.accessibilityPolicyVersion);
  }
  return null;
}

/** El backend rechazo las versiones aceptadas porque los textos cambiaron (422 LEGAL_VERSION_MISMATCH). */
export function isLegalVersionMismatch(error: unknown): boolean {
  return error instanceof ApiError && error.status === 422 && error.body.code === 'LEGAL_VERSION_MISMATCH';
}
