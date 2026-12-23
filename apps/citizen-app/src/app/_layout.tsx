import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { PlusJakartaSans_700Bold } from '@expo-google-fonts/plus-jakarta-sans/700Bold';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ApiError } from '@/api/http';
import { AuthProvider, useAuth } from '@/auth/auth-context';
import { RegistrationDraftProvider } from '@/registration/registration-draft';

function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        // Los 4xx no se arreglan reintentando; los errores de red si.
        retry: (count, error) => !(error instanceof ApiError && error.status < 500) && count < 2,
      },
    },
  });
}

/** Al cerrar sesion se borra la cache para no mostrar datos de la persona anterior. */
function ClearCacheOnSignOut({ client }: { client: QueryClient }) {
  const { status } = useAuth();
  useEffect(() => {
    if (status === 'signedOut') client.clear();
  }, [status, client]);
  return null;
}

export default function RootLayout() {
  const [client] = useState(makeQueryClient);
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    PlusJakartaSans_700Bold,
  });
  // Si una fuente falla se sigue con la del sistema en vez de dejar la app en blanco.
  if (!fontsLoaded && !fontError) return null;
  return (
    <SafeAreaProvider>
      <QueryClientProvider client={client}>
        <AuthProvider>
          <ClearCacheOnSignOut client={client} />
          <StatusBar style="dark" />
          <RegistrationDraftProvider>
            <Stack screenOptions={{ headerShown: false }} />
          </RegistrationDraftProvider>
        </AuthProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
