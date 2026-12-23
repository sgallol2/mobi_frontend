import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { ApiError } from '@/api/http';
import { MIN_SEARCH_LENGTH, usePlaceAtPoint, usePlaceSearch } from '@/api/queries';
import type { Place } from '@/api/types';
import { AppText, Button, Card, ErrorState, TextField } from '@/ui/components';
import { useTheme } from '@/ui/theme';

/** Origen y destino del viaje: se eligen buscando por nombre o tocando el mapa. */

export type EndpointKind = 'origin' | 'destination';

/** Un punto marcado en el mapa no trae `label`: su nombre se consulta aparte. */
export type Endpoint = { lat: number; lon: number; label?: string };

export const ENDPOINT_NAMES: Record<EndpointKind, string> = { origin: 'Origen', destination: 'Destino' };

const ATTRIBUTION = 'Lugares: © colaboradores de OpenStreetMap';

export function EndpointRow({
  kind,
  value,
  onPress,
}: {
  kind: EndpointKind;
  /** Texto del lugar elegido; sin elegir, undefined. */
  value: string | undefined;
  onPress: () => void;
}) {
  const t = useTheme();
  const letter = kind === 'origin' ? 'A' : 'B';
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${ENDPOINT_NAMES[kind]}: ${value ?? 'sin elegir'}`}
      accessibilityHint={value ? 'Cambiar el lugar' : 'Elegir un lugar'}
      style={{
        minHeight: t.touch,
        flexDirection: 'row',
        alignItems: 'center',
        gap: t.spacing.md,
        paddingHorizontal: t.spacing.md,
        borderRadius: t.radius.md,
        borderWidth: t.border,
        borderColor: t.c.borderStrong,
        backgroundColor: t.c.surface,
      }}
    >
      <AppText bold>{letter}</AppText>
      <AppText muted={!value} style={{ flex: 1 }}>
        {value ?? `Elegir ${ENDPOINT_NAMES[kind].toLowerCase()}`}
      </AppText>
    </Pressable>
  );
}

/** Direccion de un punto tocado en el mapa, para usarlo como origen o destino. */
export function TappedPointCard({
  point,
  onUse,
  onClose,
}: {
  point: Endpoint;
  onUse: (kind: EndpointKind, endpoint: Endpoint) => void;
  onClose: () => void;
}) {
  const t = useTheme();
  const lookup = usePlaceAtPoint(point);
  const place = lookup.data?.place;
  const title = place?.label ?? (lookup.isLoading ? 'Buscando la dirección…' : 'Punto en el mapa');
  // Sin direccion (o sin servicio) el punto sigue sirviendo: se muestran sus coordenadas.
  const detail = place ? place.context : `${point.lat}, ${point.lon}`;
  return (
    <Card style={{ padding: t.spacing.md, gap: t.spacing.sm }}>
      <View accessible accessibilityLiveRegion="polite" style={{ gap: t.spacing.xxs }}>
        <AppText variant="title">{title}</AppText>
        {detail ? <AppText muted>{detail}</AppText> : null}
        {place ? (
          <AppText variant="caption" muted>
            {ATTRIBUTION}
          </AppText>
        ) : null}
      </View>
      {/* Una sola fila: apilados, el ultimo boton quedaba bajo la barra de pestanas. */}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: t.spacing.sm }}>
        {(['origin', 'destination'] as const).map((kind) => (
          <Button
            key={kind}
            label={ENDPOINT_NAMES[kind]}
            hint={`Usar este punto como ${ENDPOINT_NAMES[kind].toLowerCase()}`}
            variant="secondary"
            onPress={() => onUse(kind, { ...point, label: place ? placeName(place) : undefined })}
          />
        ))}
        <Button label="Cerrar" variant="ghost" onPress={onClose} />
      </View>
    </Card>
  );
}

/** Nombre corto para las filas de origen y destino: via y barrio. */
export const placeName = (p: Place) => [p.label, p.context.split(', ')[0]].filter(Boolean).join(', ');

export function PlacePicker({
  kind,
  near,
  onPick,
  onClear,
  onCancel,
}: {
  kind: EndpointKind;
  /** El otro extremo del viaje, para priorizar lo cercano. */
  near?: Endpoint;
  onPick: (place: Place) => void;
  /** Solo si ya hay un lugar elegido. */
  onClear?: () => void;
  onCancel: () => void;
}) {
  const t = useTheme();
  const [text, setText] = useState('');
  const query = useDebounced(text.trim(), 300);
  const search = usePlaceSearch(query, near);
  const places = search.data?.places;
  const unavailable = search.error instanceof ApiError && search.error.status === 503;
  const longEnough = query.length >= MIN_SEARCH_LENGTH;

  return (
    <View style={{ gap: t.spacing.sm }}>
      <TextField
        label={ENDPOINT_NAMES[kind]}
        hint="Escribe una dirección o un sitio, o toca el punto en el mapa."
        value={text}
        onChangeText={setText}
        maxLength={100}
        autoFocus
        autoCorrect={false}
        returnKeyType="search"
      />

      {!longEnough ? null : unavailable ? (
        <AppText accessibilityLiveRegion="polite">
          La búsqueda de lugares no está disponible. Puedes marcar el punto en el mapa.
        </AppText>
      ) : search.isError ? (
        <ErrorState error={search.error} onRetry={() => search.refetch()} />
      ) : !places ? (
        <AppText muted>Buscando…</AppText>
      ) : places.length === 0 ? (
        <AppText muted accessibilityLiveRegion="polite">
          No encontramos ese lugar en el Valle de Aburrá.
        </AppText>
      ) : (
        <View>
          {places.map((p) => (
            <Pressable
              key={`${p.lat},${p.lon},${p.label}`}
              onPress={() => onPick(p)}
              accessibilityRole="button"
              accessibilityLabel={[p.label, p.context].filter(Boolean).join(', ')}
              style={{
                minHeight: t.touch,
                justifyContent: 'center',
                paddingVertical: t.spacing.xs,
                borderBottomWidth: t.border,
                borderColor: t.c.border,
              }}
            >
              <AppText bold>{p.label}</AppText>
              {p.context ? (
                <AppText variant="caption" muted>
                  {p.context}
                </AppText>
              ) : null}
            </Pressable>
          ))}
          <AppText variant="caption" muted>
            {ATTRIBUTION}
          </AppText>
        </View>
      )}

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.sm }}>
        <Button label="Cancelar" variant="ghost" onPress={onCancel} />
        {onClear ? <Button label={`Quitar ${ENDPOINT_NAMES[kind].toLowerCase()}`} variant="ghost" onPress={onClear} /> : null}
      </View>
    </View>
  );
}

/** Espera a que la persona deje de escribir antes de consultar. */
function useDebounced(value: string, ms: number) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(id);
  }, [value, ms]);
  return debounced;
}
