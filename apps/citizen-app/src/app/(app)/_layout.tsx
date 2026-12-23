import { Redirect, Tabs } from 'expo-router';
import { ReactNode } from 'react';
import { View } from 'react-native';
import { useAccessibilityProfile, useMe } from '@/api/queries';
import { needsRegistration } from '@/api/types';
import { useAuth } from '@/auth/auth-context';
import { RegistrationGate } from '@/registration/registration-gate';
import { Button, ErrorState, Loading, Screen } from '@/ui/components';
import { Icon, IconName } from '@/ui/icon';
import { ThemeProvider, useTheme } from '@/ui/theme';

/** El alto contraste del perfil se aplica a toda la app autenticada. */
function ProfileTheme({ children }: { children: ReactNode }) {
  const { data: profile } = useAccessibilityProfile();
  return <ThemeProvider highContrast={!!profile?.highContrast}>{children}</ThemeProvider>;
}

function AppTabs() {
  const t = useTheme();
  // La pestana activa se distingue por icono relleno, fondo y color, no solo por color.
  const tabIcon = (idle: IconName, active: IconName) =>
    function TabIcon({ focused }: { focused: boolean }) {
      return (
        <View
          style={{
            paddingHorizontal: t.spacing.lg,
            borderRadius: t.radius.pill,
            backgroundColor: focused ? t.c.surfaceMuted : 'transparent',
          }}
        >
          <Icon name={focused ? active : idle} color={focused ? t.c.primary : t.c.textMuted} />
        </View>
      );
    };
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: t.c.primary,
        tabBarInactiveTintColor: t.c.textMuted,
        tabBarStyle: { backgroundColor: t.c.surface, borderTopColor: t.c.border, borderTopWidth: t.border, minHeight: 72 },
        // El contenedor por defecto es cuadrado y recortaria el fondo de la pestana activa.
        tabBarIconStyle: { width: 56, height: 28 },
        // El margen negativo anula el relleno de la pestana para que "Accesibilidad" quepa a 14.
        tabBarLabelStyle: { fontSize: 14, fontFamily: t.type.fontFamily.semibold, marginHorizontal: -5, alignSelf: 'stretch', textAlign: 'center', maxWidth: '120%' },
        tabBarItemStyle: { justifyContent: 'center' },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Inicio', tabBarAccessibilityLabel: 'Inicio', tabBarIcon: tabIcon('home', 'homeFill') }} />
      <Tabs.Screen name="map" options={{ title: 'Mapa', tabBarAccessibilityLabel: 'Mapa de rutas', tabBarIcon: tabIcon('map', 'mapFill') }} />
      <Tabs.Screen name="accessibility" options={{ title: 'Accesibilidad', tabBarAccessibilityLabel: 'Mi accesibilidad', tabBarIcon: tabIcon('accessible', 'accessibleFill') }} />
      <Tabs.Screen name="account" options={{ title: 'Cuenta', tabBarAccessibilityLabel: 'Mi cuenta', tabBarIcon: tabIcon('account', 'accountFill') }} />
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
