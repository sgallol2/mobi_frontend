import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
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
