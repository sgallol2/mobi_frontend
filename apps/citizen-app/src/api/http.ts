import { config } from '@/config';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly body: Record<string, unknown>,
  ) {
    super(typeof body.message === 'string' ? body.message : `Error ${status}`);
  }
}

/** Sin respuesta del servidor (backend apagado, IP equivocada, firewall). */
export class NetworkError extends Error {
  constructor() {
    super(`No se pudo conectar con el servidor (${config.apiUrl}).`);
  }
}

type TokenGetter = (opts?: { forceRefresh?: boolean }) => Promise<string | null>;

/** Crea la funcion de peticiones con el token de la sesion. Reintenta una vez tras un 401. */
export function createHttp(getAccessToken: TokenGetter) {
  return async function http<T>(path: string, init: { method?: string; body?: unknown; auth?: boolean } = {}) {
    const send = async (forceRefresh: boolean) => {
      const headers: Record<string, string> = { Accept: 'application/json' };
      if (init.body !== undefined) headers['Content-Type'] = 'application/json';
      if (init.auth !== false) {
        const token = await getAccessToken({ forceRefresh });
        if (token) headers.Authorization = `Bearer ${token}`;
      }
      try {
        return await fetch(`${config.apiUrl}${path}`, {
          method: init.method ?? 'GET',
          headers,
          body: init.body === undefined ? undefined : JSON.stringify(init.body),
        });
      } catch {
        throw new NetworkError();
      }
    };

    let res = await send(false);
    if (res.status === 401 && init.auth !== false) res = await send(true);
    if (res.status === 204) return undefined as T;
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new ApiError(res.status, body);
    return body as T;
  };
}

export type Http = ReturnType<typeof createHttp>;
