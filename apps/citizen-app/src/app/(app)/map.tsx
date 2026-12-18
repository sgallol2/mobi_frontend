import { useMemo, useState } from 'react';
import { FlatList, Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNetworkRoutes, useRouteGeoJson } from '@/api/queries';
import type { NetworkRoute, RouteStopFeature, WheelchairBoarding } from '@/api/types';
import RouteMap from '@/map/route-map';
import { AppText, Badge, Button, Card, ErrorState, Loading } from '@/ui/components';
import { useTheme } from '@/ui/theme';

const routeLabel = (r: NetworkRoute) => [r.shortName, r.longName].filter(Boolean).join(' · ') || r.routeId;

/** El color nunca va solo: cada estado de accesibilidad lleva su texto. */
const ACCESSIBILITY: Record<WheelchairBoarding, { tone: 'success' | 'danger' | 'warning'; label: string }> = {
  ACCESSIBLE: { tone: 'success', label: 'Accesible en silla de ruedas' },
  NOT_ACCESSIBLE: { tone: 'danger', label: 'No accesible en silla de ruedas' },
  UNKNOWN: { tone: 'warning', label: 'Accesibilidad sin confirmar' },
};

export default function MapScreen() {
  const t = useTheme();
  const routes = useNetworkRoutes();
  const [chosenRouteId, setRouteId] = useState<string>();
  const [selectedStopId, setSelectedStopId] = useState<string | null>(null);
  const [showList, setShowList] = useState(false);

  const list = routes.data?.routes ?? [];
  // Sin eleccion, la primera ruta (hoy la red solo tiene la 041).
  const routeId = chosenRouteId ?? list[0]?.routeId;

  const geo = useRouteGeoJson(routeId);
  const stops = useMemo(
    () => (geo.data?.features ?? []).filter((f): f is RouteStopFeature => f.properties.kind === 'stop'),
    [geo.data],
  );
  const selected = stops.find((s) => s.properties.stopId === selectedStopId) ?? null;

  const selectRoute = (id: string) => {
    setRouteId(id);
    setSelectedStopId(null);
  };

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={{ flex: 1, backgroundColor: t.c.background }}>
      <View style={{ paddingHorizontal: t.spacing.lg, paddingVertical: t.spacing.md, gap: t.spacing.sm }}>
        <AppText variant="display">Mapa</AppText>
        {list.length > 1 ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.sm }} accessibilityRole="radiogroup">
            {list.map((r) => (
              <Button
                key={r.routeId}
                label={routeLabel(r)}
                variant={r.routeId === routeId ? 'primary' : 'secondary'}
                onPress={() => selectRoute(r.routeId)}
              />
            ))}
          </View>
        ) : geo.data ? (
          <AppText muted>Ruta {routeLabel(geo.data.route)}</AppText>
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
          <View style={{ flex: 1, borderTopWidth: t.border, borderBottomWidth: t.border, borderColor: t.c.border }}>
            <RouteMap
              geojson={geo.data}
              selectedStopId={selectedStopId}
              highContrast={t.highContrast}
              onSelectStop={async (id) => setSelectedStopId(id)}
              dom={{ style: { flex: 1 }, scrollEnabled: false }}
            />
          </View>

          <View style={{ padding: t.spacing.lg, gap: t.spacing.md, maxHeight: '45%' }}>
            {selected ? (
              <StopDetails stop={selected} total={stops.length} onClose={() => setSelectedStopId(null)} />
            ) : (
              <AppText muted accessibilityLiveRegion="polite">
                Toca un paradero en el mapa o búscalo en la lista.
              </AppText>
            )}
            <Button
              label={showList ? 'Ocultar lista de paraderos' : `Ver lista de paraderos (${stops.length})`}
              variant="ghost"
              onPress={() => setShowList((v) => !v)}
            />
            {showList ? (
              <FlatList
                data={stops}
                keyExtractor={(s) => s.properties.stopId}
                renderItem={({ item }) => (
                  <StopRow
                    stop={item}
                    selected={item.properties.stopId === selectedStopId}
                    onPress={() => setSelectedStopId(item.properties.stopId)}
                  />
                )}
              />
            ) : null}
          </View>
        </>
      )}
    </SafeAreaView>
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
      <Badge tone={a11y.tone} label={a11y.label} />
      <Button label="Cerrar" variant="ghost" onPress={onClose} />
    </Card>
  );
}

function StopRow({ stop, selected, onPress }: { stop: RouteStopFeature; selected: boolean; onPress: () => void }) {
  const t = useTheme();
  const p = stop.properties;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={`Paradero ${p.sequence}, ${p.name}. ${ACCESSIBILITY[p.wheelchairBoarding].label}`}
      style={{
        minHeight: t.touch,
        flexDirection: 'row',
        alignItems: 'center',
        gap: t.spacing.md,
        paddingVertical: t.spacing.sm,
        borderBottomWidth: t.border,
        borderColor: t.c.border,
        backgroundColor: selected ? t.c.primarySoft : 'transparent',
      }}
    >
      <AppText bold style={{ minWidth: 28, textAlign: 'right' }}>
        {p.sequence}
      </AppText>
      <AppText style={{ flex: 1 }}>{p.name}</AppText>
    </Pressable>
  );
}
