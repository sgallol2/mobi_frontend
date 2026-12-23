import Constants from 'expo-constants';

/**
 * URL del backend. Sin EXPO_PUBLIC_API_URL se usa la IP del PC que corre `expo start`
 * (la misma que el celular ya alcanza para descargar el bundle) y el puerto 3000.
 * En el celular `localhost` es el propio celular, no el PC.
 */
function resolveApiUrl(): string {
  const fromEnv = process.env.EXPO_PUBLIC_API_URL;
  if (fromEnv) return fromEnv.replace(/\/$/, '');
  const host = Constants.expoConfig?.hostUri?.split(':')[0];
  return `http://${host ?? 'localhost'}:3000`;
}

export const config = {
  apiUrl: resolveApiUrl(),
  cognito: {
    region: process.env.EXPO_PUBLIC_COGNITO_REGION ?? 'us-east-1',
    clientId: process.env.EXPO_PUBLIC_COGNITO_CLIENT_ID ?? '',
  },
  accessibilityPolicyVersion: Number(process.env.EXPO_PUBLIC_ACCESSIBILITY_POLICY_VERSION ?? 1),
};
