import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { useAccessibilityProfile, useHealth, useMe } from '@/api/queries';
import { useAuth } from '@/auth/auth-context';
import { config } from '@/config';
import { AppText, Badge, Banner, Button, Card, ErrorState, Screen } from '@/ui/components';
import { useTheme } from '@/ui/theme';

export default function HomeScreen() {
  const t = useTheme();
  const router = useRouter();
  const { email } = useAuth();
  const me = useMe();
  const profile = useAccessibilityProfile();
  const health = useHealth();
  const isCitizen = me.data?.role === 'citizen';

  return (
    <Screen title="Hola" subtitle={email ?? undefined}>
      {me.isError ? <ErrorState error={me.error} onRetry={() => me.refetch()} /> : null}

      {isCitizen && profile.data === null ? (
        <Banner tone="info" title="Configura tu perfil de accesibilidad">
          <AppText>Así podremos sugerirte rutas que se ajusten a tu forma de moverte.</AppText>
          <Button label="Configurar ahora" variant="secondary" onPress={() => router.push('/accessibility')} />
        </Banner>
      ) : null}

      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: t.spacing.sm }}>
          <AppText variant="title">Planear un viaje</AppText>
          <Badge label="Próximamente" />
        </View>
        <AppText muted>
          Pronto podrás buscar rutas accesibles de un origen a un destino, con instrucciones paso a paso y por voz.
        </AppText>
      </Card>

      <View style={{ gap: t.spacing.xs }} accessible accessibilityLabel="Estado del servidor">
        <AppText variant="caption" muted>
          Servidor: {config.apiUrl}
        </AppText>
        {health.isSuccess ? (
          <Badge tone="success" label="Conectado" />
        ) : health.isError ? (
          <Badge tone="danger" label="Sin conexión con el servidor" />
        ) : (
          <Badge label="Comprobando conexión…" />
        )}
      </View>
    </Screen>
  );
}
