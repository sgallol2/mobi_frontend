import { useIsFocused } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNetworkRoutes, usePlaceAtPoint, useRouteGeoJson, useVehiclePositions } from '@/api/queries';
import type { NetworkRoute, RouteStopFeature, WheelchairBoarding } from '@/api/types';
import {
  formatAge,
  LiveVehicle,
  MapSelection,
  STALE_AFTER_S,
  vehiclesGeoJson,
  vehiclesOfRoute,
} from '@/map/live-vehicles';
import RouteMap from '@/map/route-map';
import { Endpoint, EndpointKind, EndpointRow, placeName, PlacePicker, TappedPointCard } from '@/map/trip-endpoints';
import { AppText, Badge, Button, Card, ErrorState, Loading } from '@/ui/components';
import { Icon, IconName } from '@/ui/icon';
import { useTheme } from '@/ui/theme';

const routeLabel = (r: NetworkRoute) => [r.shortName, r.longName].filter(Boolean).join(' · ') || r.routeId;

/** El color nunca va solo: cada estado de accesibilidad lleva su texto. */
const ACCESSIBILITY: Record<WheelchairBoarding, { tone: 'success' | 'danger' | 'neutral'; label: string }> = {
  ACCESSIBLE: { tone: 'success', label: 'Accesible en silla de ruedas' },
  NOT_ACCESSIBLE: { tone: 'danger', label: 'No accesible en silla de ruedas' },
  UNKNOWN: { tone: 'neutral', label: 'Accesibilidad sin confirmar' },
};

const busName = (v: LiveVehicle) => (v.label ? `Bus ${v.label}` : 'Bus sin placa');

type ListMode = 'none' | 'stops' | 'vehicles';

export default function MapScreen() {
  const t = useTheme();
  const focused = useIsFocused();
  const routes = useNetworkRoutes();
  const [chosenRouteId, setRouteId] = useState<string>();
  const [selection, setSelection] = useState<MapSelection>(null);
  const [listMode, setListMode] = useState<ListMode>('none');
  const [trip, setTrip] = useState<Partial<Record<EndpointKind, Endpoint>>>({});
  /** Extremo del viaje que se esta eligiendo; mientras tanto, tocar el mapa lo fija. */
  const [editing, setEditing] = useState<EndpointKind | null>(null);
  /** Punto tocado sin estar eligiendo un extremo: se muestra su direccion. */
  const [tapped, setTapped] = useState<Endpoint | null>(null);
  const originName = useEndpointName(trip.origin);
  const destinationName = useEndpointName(trip.destination);

  const list = routes.data?.routes ?? [];
  // Sin eleccion, la primera ruta (hoy la red solo tiene la 041).
  const routeId = chosenRouteId ?? list[0]?.routeId;

  const geo = useRouteGeoJson(routeId);
  const stops = useMemo(
    () => (geo.data?.features ?? []).filter((f): f is RouteStopFeature => f.properties.kind === 'stop'),
    [geo.data],
  );

  const positions = useVehiclePositions(focused && !!routeId);
  const vehicles = useMemo(
    () => (positions.data && routeId ? vehiclesOfRoute(positions.data, routeId) : []),
    [positions.data, routeId],
  );
  const vehiclesFc = useMemo(() => vehiclesGeoJson(vehicles), [vehicles]);
  const accessibleCount = vehicles.filter((v) => v.wheelchair === 'ACCESSIBLE').length;

  const selectedStop = selection?.kind === 'stop' ? stops.find((s) => s.properties.stopId === selection.id) : undefined;
  // Un bus que deja de reportar sale del feed: su tarjeta desaparece sola.
  const selectedVehicle = selection?.kind === 'vehicle' ? vehicles.find((v) => v.id === selection.id) : undefined;

  // La tarjeta del punto tocado ocupa el panel inferior completo; un paradero o bus elegido tiene prioridad.
  const tappedCard = selectedStop || selectedVehicle ? null : tapped;

  const selectRoute = (id: string) => {
    setRouteId(id);
    setSelection(null);
  };
  const toggleList = (mode: ListMode) => setListMode((m) => (m === mode ? 'none' : mode));
  const setEndpoint = (kind: EndpointKind, value: Endpoint | undefined) => {
    setTrip((current) => ({ ...current, [kind]: value }));
    setEditing(null);
    setTapped(null);
  };
  const onMapPress = (sel: MapSelection, lat: number, lon: number) => {
    // Cinco decimales (~1 m) bastan para nombrar el punto.
    const point = { lat: Number(lat.toFixed(5)), lon: Number(lon.toFixed(5)) };
    if (!editing) {
      setSelection(sel);
      setTapped(sel ? null : point);
      return;
    }
    const stop = sel?.kind === 'stop' ? stops.find((s) => s.properties.stopId === sel.id) : undefined;
    if (stop) {
      const [stopLon, stopLat] = stop.geometry.coordinates;
      setEndpoint(editing, { lat: stopLat, lon: stopLon, label: stop.properties.name });
    } else {
      setEndpoint(editing, point);
    }
  };

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={{ flex: 1, backgroundColor: t.c.background }}>
      <View style={{ paddingHorizontal: t.spacing.lg, paddingVertical: t.spacing.md, gap: t.spacing.sm }}>
        <AppText variant="display">Mapa</AppText>
        {list.length > 1 ? (
          // Una sola fila deslizable: apiladas, las rutas dejan al mapa sin espacio.
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            accessibilityRole="radiogroup"
            style={{ flexGrow: 0 }}
            contentContainerStyle={{ gap: t.spacing.sm, padding: t.spacing.xxs }}
          >
            {list.map((r) => (
              <Button
                key={r.routeId}
                label={routeLabel(r)}
                variant={r.routeId === routeId ? 'primary' : 'secondary'}
                onPress={() => selectRoute(r.routeId)}
              />
            ))}
          </ScrollView>
        ) : geo.data ? (
          <AppText muted>Ruta {routeLabel(geo.data.route)}</AppText>
        ) : null}
        {editing ? (
          <PlacePicker
            key={editing}
            kind={editing}
            near={trip[editing === 'origin' ? 'destination' : 'origin']}
            onPick={(p) => setEndpoint(editing, { lat: p.lat, lon: p.lon, label: p.label })}
            onClear={trip[editing] ? () => setEndpoint(editing, undefined) : undefined}
            onCancel={() => setEditing(null)}
          />
        ) : geo.data ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm }}>
            <View style={{ flex: 1, gap: t.spacing.sm }}>
              <EndpointRow kind="origin" value={originName} onPress={() => setEditing('origin')} />
              <EndpointRow kind="destination" value={destinationName} onPress={() => setEditing('destination')} />
            </View>
            {trip.origin || trip.destination ? (
              <Button
                label="Invertir"
                hint="Intercambia el origen y el destino"
                variant="ghost"
                onPress={() => setTrip({ origin: trip.destination, destination: trip.origin })}
              />
            ) : null}
          </View>
        ) : null}
        {geo.data && !editing && !tappedCard ? (
          <LiveSummary
            count={vehicles.length}
            accessible={accessibleCount}
            updatedAt={positions.dataUpdatedAt}
            error={positions.isError}
            loading={positions.isPending}
          />
        ) : null}
      </View>

      {routes.isError ? (
        <View style={{ padding: t.spacing.lg }}>
          <ErrorState error={routes.error} onRetry={() => routes.refetch()} />
        </View>
      ) : geo.isError ? (
        <View style={{ padding: t.spacing.lg }}>
          <ErrorState error={geo.error} onRetry={() => geo.refetch()} />
        </View>
      ) : routes.isSuccess && list.length === 0 ? (
        <View style={{ padding: t.spacing.lg }}>
          <Card>
            <AppText>El servidor todavía no tiene cargada la red de transporte.</AppText>
          </Card>
        </View>
      ) : !geo.data ? (
        <Loading label="Cargando la ruta…" />
      ) : (
        <>
          <View style={{ flex: 1, minHeight: 180, borderTopWidth: t.border, borderBottomWidth: t.border, borderColor: t.c.border }}>
            <RouteMap
              geojson={geo.data}
              vehicles={vehiclesFc}
              selectedKind={selection?.kind ?? null}
              selectedId={selection?.id ?? null}
              highContrast={t.highContrast}
              originLat={trip.origin?.lat ?? null}
              originLon={trip.origin?.lon ?? null}
              destinationLat={trip.destination?.lat ?? null}
              destinationLon={trip.destination?.lon ?? null}
              pinLat={editing ? null : (tapped?.lat ?? null)}
              pinLon={editing ? null : (tapped?.lon ?? null)}
              onSelect={async (sel, lat, lon) => onMapPress(sel, lat, lon)}
              dom={{ style: { flex: 1 }, scrollEnabled: false }}
            />
          </View>

          {editing ? null : tappedCard ? (
            // Desplazable por si la letra del sistema es grande o la pantalla pequena.
            <ScrollView style={{ flexGrow: 0, flexShrink: 1, maxHeight: '45%' }} contentContainerStyle={{ padding: t.spacing.md }}>
              <TappedPointCard point={tappedCard} onUse={setEndpoint} onClose={() => setTapped(null)} />
            </ScrollView>
          ) : (
            <View style={{ padding: t.spacing.lg, gap: t.spacing.sm, maxHeight: '45%' }}>
              {selectedStop ? (
                <StopDetails stop={selectedStop} total={stops.length} onClose={() => setSelection(null)} />
              ) : selectedVehicle ? (
                <VehicleDetails vehicle={selectedVehicle} onClose={() => setSelection(null)} />
              ) : (
                <AppText muted>Toca el mapa para ver una dirección, o un paradero o un bus.</AppText>
              )}
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.sm }}>
                <Button
                  label={listMode === 'stops' ? 'Ocultar paraderos' : `Paraderos (${stops.length})`}
                  variant="ghost"
                  onPress={() => toggleList('stops')}
                />
                <Button
                  label={listMode === 'vehicles' ? 'Ocultar buses' : `Buses en vivo (${vehicles.length})`}
                  variant="ghost"
                  onPress={() => toggleList('vehicles')}
                />
              </View>
              {listMode === 'stops' ? (
                <FlatList
                  data={stops}
                  keyExtractor={(s) => s.properties.stopId}
                  renderItem={({ item }) => (
                    <ListRow
                      lead={String(item.properties.sequence)}
                      title={item.properties.name}
                      a11yLabel={`Paradero ${item.properties.sequence}, ${item.properties.name}. ${ACCESSIBILITY[item.properties.wheelchairBoarding].label}`}
                      selected={selection?.kind === 'stop' && selection.id === item.properties.stopId}
                      onPress={() => setSelection({ kind: 'stop', id: item.properties.stopId })}
                    />
                  )}
                />
              ) : listMode === 'vehicles' ? (
                <FlatList
                  data={vehicles}
                  keyExtractor={(v) => v.id}
                  ListEmptyComponent={<AppText muted>No hay buses de esta ruta reportando en este momento.</AppText>}
                  renderItem={({ item }) => (
                    <ListRow
                      icon={item.wheelchair === 'ACCESSIBLE' ? 'accessible' : 'bus'}
                      title={`${busName(item)} · ${formatAge(item.ageS)}`}
                      a11yLabel={`${busName(item)}. ${ACCESSIBILITY[item.wheelchair].label}. Último reporte ${formatAge(item.ageS)}`}
                      selected={selection?.kind === 'vehicle' && selection.id === item.id}
                      onPress={() => setSelection({ kind: 'vehicle', id: item.id })}
                    />
                  )}
                />
              ) : null}
            </View>
          )}
        </>
      )}
    </SafeAreaView>
  );
}

/** Texto del extremo elegido; para un punto del mapa, el nombre que devuelve el geocodificador. */
function useEndpointName(endpoint: Endpoint | undefined) {
  const lookup = usePlaceAtPoint(endpoint && !endpoint.label ? endpoint : undefined);
  if (!endpoint) return undefined;
  if (endpoint.label) return endpoint.label;
  if (lookup.data?.place) return `Cerca de ${placeName(lookup.data.place)}`;
  return lookup.isLoading ? 'Buscando el nombre…' : `Punto en el mapa (${endpoint.lat}, ${endpoint.lon})`;
}

function LiveSummary(props: { count: number; accessible: number; updatedAt: number; error: boolean; loading: boolean }) {
  if (props.loading) return <AppText muted>Buscando buses en vivo…</AppText>;
  if (props.error && !props.updatedAt) return <Badge tone="warning" label="No se pudieron cargar los buses en vivo" />;
  const time = new Date(props.updatedAt).toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' });
  const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
  return (
    <AppText muted>
      {plural(props.count, 'bus en vivo', 'buses en vivo')} · {plural(props.accessible, 'accesible', 'accesibles')} ·
      actualizado {time}
      {props.error ? ' (sin conexión, datos anteriores)' : ''}
    </AppText>
  );
}

function StopDetails({ stop, total, onClose }: { stop: RouteStopFeature; total: number; onClose: () => void }) {
  const t = useTheme();
  const p = stop.properties;
  const a11y = ACCESSIBILITY[p.wheelchairBoarding];
  return (
    <Card style={{ padding: t.spacing.md, gap: t.spacing.sm }}>
      <View accessible accessibilityLiveRegion="polite" style={{ gap: t.spacing.xs }}>
        <AppText variant="caption" muted>
          Paradero {p.sequence} de {total}
          {p.code ? ` · Código ${p.code}` : ''}
        </AppText>
        <AppText variant="title">{p.name}</AppText>
        {p.desc ? <AppText muted>{p.desc}</AppText> : null}
      </View>
      <Badge tone={a11y.tone} label={a11y.label} icon={a11y.tone === 'success' ? 'accessible' : undefined} />
      <Button label="Cerrar" variant="ghost" onPress={onClose} />
    </Card>
  );
}

function VehicleDetails({ vehicle: v, onClose }: { vehicle: LiveVehicle; onClose: () => void }) {
  const t = useTheme();
  const a11y = ACCESSIBILITY[v.wheelchair];
  const stale = !(v.ageS < STALE_AFTER_S);
  return (
    <Card style={{ padding: t.spacing.md, gap: t.spacing.sm }}>
      {/* Sin live region: la tarjeta se actualiza con cada refresco y el lector la repetiria sin parar. */}
      <View accessible style={{ gap: t.spacing.xs }}>
        <AppText variant="caption" muted>
          Bus en vivo
        </AppText>
        <AppText variant="title">{busName(v)}</AppText>
        <AppText muted>
          Último reporte {formatAge(v.ageS)}
          {v.speedKmh !== null ? ` · ${v.speedKmh} km/h` : ''}
        </AppText>
      </View>
      <Badge tone={a11y.tone} label={a11y.label} icon={a11y.tone === 'success' ? 'accessible' : undefined} />
      {stale ? <Badge tone="neutral" label="Sin reportes recientes: la posición puede no ser la actual" /> : null}
      <Button label="Cerrar" variant="ghost" onPress={onClose} />
    </Card>
  );
}

function ListRow(props: { lead?: string; icon?: IconName; title: string; a11yLabel: string; selected: boolean; onPress: () => void }) {
  const t = useTheme();
  return (
    <Pressable
      onPress={props.onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: props.selected }}
      accessibilityLabel={props.a11yLabel}
      style={{
        minHeight: t.touch,
        flexDirection: 'row',
        alignItems: 'center',
        gap: t.spacing.md,
        paddingVertical: t.spacing.sm,
        borderBottomWidth: t.border,
        borderColor: t.c.border,
        backgroundColor: props.selected ? t.c.primarySoft : 'transparent',
      }}
    >
      {props.icon ? (
        <View style={{ minWidth: 28, alignItems: 'flex-end' }}>
          <Icon name={props.icon} color={t.c.primary} />
        </View>
      ) : (
        <AppText bold style={{ minWidth: 28, textAlign: 'right' }}>
          {props.lead}
        </AppText>
      )}
      <AppText style={{ flex: 1 }}>{props.title}</AppText>
    </Pressable>
  );
}
