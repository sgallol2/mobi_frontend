import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

/**
 * Almacen de la sesion. En el celular usa el llavero (iOS) / Keystore (Android).
 * expo-secure-store no existe en web: alli se usa localStorage, SOLO para la vista previa
 * en el navegador durante el desarrollo.
 *
 * Solo se guardan el refresh token y el correo. El access token vive en memoria y se pide
 * de nuevo al abrir la app.
 */
const isWeb = Platform.OS === 'web';

export const secureStorage = {
  get(key: string): Promise<string | null> {
    return isWeb ? Promise.resolve(localStorage.getItem(key)) : SecureStore.getItemAsync(key);
  },
  async set(key: string, value: string): Promise<void> {
    if (isWeb) localStorage.setItem(key, value);
    else await SecureStore.setItemAsync(key, value);
  },
  async remove(key: string): Promise<void> {
    if (isWeb) localStorage.removeItem(key);
    else await SecureStore.deleteItemAsync(key);
  },
};
