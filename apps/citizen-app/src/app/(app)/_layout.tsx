import { Redirect, Tabs } from 'expo-router';
import { ReactNode } from 'react';
import { useAccessibilityProfile, useMe } from '@/api/queries';
import { needsRegistration } from '@/api/types';
import { useAuth } from '@/auth/auth-context';
import { RegistrationGate } from '@/registration/registration-gate';
import { Button, ErrorState, Loading, Screen } from '@/ui/components';
import { ThemeProvider, useTheme } from '@/ui/theme';

/** El alto contraste del perfil se aplica a toda la app autenticada. */
function ProfileTheme({ children }: { children: ReactNode }) {
  const { data: profile } = useAccessibilityProfile();
  return <ThemeProvider highContrast={!!profile?.highContrast}>{children}</ThemeProvider>;
}

function AppTabs() {
  const t = useTheme();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: t.c.primary,
        tabBarInactiveTintColor: t.c.textMuted,
        tabBarStyle: { backgroundColor: t.c.surface, borderTopColor: t.c.border, borderTopWidth: t.border, minHeight: 64 },
        // Sin iconos hasta tener identidad de marca: etiquetas grandes y legibles.
        tabBarIconStyle: { display: 'none' },
        tabBarLabelStyle: { fontSize: 16, fontWeight: '700' },
        tabBarItemStyle: { justifyContent: 'center' },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Inicio', tabBarAccessibilityLabel: 'Inicio' }} />
      <Tabs.Screen name="map" options={{ title: 'Mapa', tabBarAccessibilityLabel: 'Mapa de rutas' }} />
      <Tabs.Screen name="accessibility" options={{ title: 'Accesibilidad', tabBarAccessibilityLabel: 'Mi accesibilidad' }} />
      <Tabs.Screen name="account" options={{ title: 'Cuenta', tabBarAccessibilityLabel: 'Mi cuenta' }} />
    </Tabs>
  );
}

/** Sesion abierta: hasta completar el registro (citizen) no se muestra la app. */
function SignedInApp() {
  const { signOut } = useAuth();
  const me = useMe();
  if (me.isPending) return <Loading />;
  if (me.isError) {
    return (
      <Screen title="MOBI">
        <ErrorState error={me.error} onRetry={() => me.refetch()} />
        <Button label="Cerrar sesión" variant="ghost" onPress={() => void signOut()} />
      </Screen>
    );
  }
  if (needsRegistration(me.data)) return <RegistrationGate />;
  return (
    <ProfileTheme>
      <AppTabs />
    </ProfileTheme>
  );
}

export default function AppLayout() {
  const { status } = useAuth();
  if (status === 'loading') return <Loading />;
  if (status === 'signedOut') return <Redirect href="/sign-in" />;
  return <SignedInApp />;
}
