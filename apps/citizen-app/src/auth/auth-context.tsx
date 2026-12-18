import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import * as cognito from './cognito';
import { secureStorage } from './secure-storage';

const REFRESH_KEY = 'mobi.refreshToken';
const EMAIL_KEY = 'mobi.email';
/** Renueva el access token un minuto antes de que venza. */
const EXPIRY_MARGIN_MS = 60_000;

type Status = 'loading' | 'signedOut' | 'signedIn';

type AuthContextValue = {
  status: Status;
  email: string | null;
  signIn(email: string, password: string): Promise<void>;
  signOut(): Promise<void>;
  /** Access token vigente (lo renueva si hace falta). null si no hay sesion. */
  getAccessToken(opts?: { forceRefresh?: boolean }): Promise<string | null>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>('loading');
  const [email, setEmail] = useState<string | null>(null);
  const tokens = useRef<cognito.Tokens | null>(null);
  const refreshToken = useRef<string | null>(null);
  const inFlight = useRef<Promise<string | null> | null>(null);

  const clear = useCallback(async () => {
    tokens.current = null;
    refreshToken.current = null;
    await Promise.all([secureStorage.remove(REFRESH_KEY), secureStorage.remove(EMAIL_KEY)]);
    setEmail(null);
    setStatus('signedOut');
  }, []);

  const renew = useCallback(async (): Promise<string | null> => {
    if (!refreshToken.current) return null;
    // Varias peticiones pueden pedir token a la vez: una sola renovacion.
    inFlight.current ??= cognito
      .refresh(refreshToken.current)
      .then((t) => {
        tokens.current = t;
        return t.accessToken;
      })
      .catch(async (e) => {
        // Refresh token vencido o revocado: hay que volver a iniciar sesion.
        if (e instanceof cognito.CognitoError && e.code === 'NotAuthorizedException') await clear();
        return null;
      })
      .finally(() => {
        inFlight.current = null;
      });
    return inFlight.current;
  }, [clear]);

  const getAccessToken = useCallback<AuthContextValue['getAccessToken']>(
    async (opts) => {
      const t = tokens.current;
      if (t && !opts?.forceRefresh && t.expiresAt - EXPIRY_MARGIN_MS > Date.now()) return t.accessToken;
      return renew();
    },
    [renew],
  );

  // Al abrir la app: si hay refresh token guardado, se recupera la sesion.
  useEffect(() => {
    (async () => {
      const [saved, savedEmail] = await Promise.all([secureStorage.get(REFRESH_KEY), secureStorage.get(EMAIL_KEY)]);
      if (!saved) return setStatus('signedOut');
      refreshToken.current = saved;
      setEmail(savedEmail);
      // Sin red se entra igual; las pantallas mostraran el error de conexion.
      setStatus('signedIn');
      void renew();
    })();
  }, [renew]);

  const signIn = useCallback(async (mail: string, password: string) => {
    const result = await cognito.signIn(mail, password);
    tokens.current = result.tokens;
    refreshToken.current = result.refreshToken;
    await Promise.all([secureStorage.set(REFRESH_KEY, result.refreshToken), secureStorage.set(EMAIL_KEY, mail)]);
    setEmail(mail);
    setStatus('signedIn');
  }, []);

  const signOut = useCallback(async () => {
    const rt = refreshToken.current;
    await clear();
    if (rt) await cognito.revoke(rt);
  }, [clear]);

  const value = useMemo(
    () => ({ status, email, signIn, signOut, getAccessToken }),
    [status, email, signIn, signOut, getAccessToken],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth debe usarse dentro de <AuthProvider>');
  return ctx;
}
