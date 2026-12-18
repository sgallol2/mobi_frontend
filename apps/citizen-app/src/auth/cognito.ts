import { config } from '@/config';

/**
 * Cliente minimo de la API de Cognito (Identity Provider) con fetch: sin modulos nativos,
 * asi la app corre en Expo Go.
 *
 * Usa el flujo USER_PASSWORD_AUTH, que el app client solo habilita en desarrollo
 * (`enable_dev_auth_flow` en infra/cognito). Para el piloto se reemplaza este archivo por
 * Amplify Auth (flujo SRP) en un development build; el resto de la app solo conoce
 * las funciones exportadas aqui, a traves de auth-context.
 */

export type Tokens = {
  accessToken: string;
  idToken: string;
  /** Instante (ms) en que vence el access token. */
  expiresAt: number;
};

export class CognitoError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

const MESSAGES: Record<string, string> = {
  NotAuthorizedException: 'Correo o contraseña incorrectos.',
  UserNotFoundException: 'Correo o contraseña incorrectos.',
  UserNotConfirmedException: 'Tu cuenta aún no está confirmada. Revisa el código que llegó a tu correo.',
  UsernameExistsException: 'Ya existe una cuenta con ese correo.',
  InvalidPasswordException:
    'La contraseña debe tener al menos 10 caracteres, con mayúsculas, minúsculas y números.',
  CodeMismatchException: 'El código no es correcto.',
  ExpiredCodeException: 'El código venció. Pide uno nuevo.',
  LimitExceededException: 'Demasiados intentos. Espera unos minutos e inténtalo de nuevo.',
  TooManyRequestsException: 'Demasiados intentos. Espera unos minutos e inténtalo de nuevo.',
  InvalidParameterException: 'Revisa los datos ingresados.',
};

async function call<T>(operation: string, body: Record<string, unknown>): Promise<T> {
  if (!config.cognito.clientId) {
    throw new CognitoError('Config', 'Falta EXPO_PUBLIC_COGNITO_CLIENT_ID en .env.local.');
  }
  let res: Response;
  try {
    res = await fetch(`https://cognito-idp.${config.cognito.region}.amazonaws.com/`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-amz-json-1.1',
        'X-Amz-Target': `AWSCognitoIdentityProviderService.${operation}`,
      },
      body: JSON.stringify({ ClientId: config.cognito.clientId, ...body }),
    });
  } catch {
    throw new CognitoError('Network', 'Sin conexión. Revisa tu internet.');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const code = String(data.__type ?? 'Unknown').split('#').pop()!;
    throw new CognitoError(code, MESSAGES[code] ?? data.message ?? 'No se pudo completar la operación.');
  }
  return data as T;
}

type AuthResult = {
  AuthenticationResult: { AccessToken: string; IdToken: string; RefreshToken?: string; ExpiresIn: number };
};

function toTokens(r: AuthResult['AuthenticationResult']): Tokens {
  return { accessToken: r.AccessToken, idToken: r.IdToken, expiresAt: Date.now() + r.ExpiresIn * 1000 };
}

export async function signIn(email: string, password: string) {
  const r = await call<AuthResult>('InitiateAuth', {
    AuthFlow: 'USER_PASSWORD_AUTH',
    AuthParameters: { USERNAME: email, PASSWORD: password },
  });
  return { tokens: toTokens(r.AuthenticationResult), refreshToken: r.AuthenticationResult.RefreshToken! };
}

export async function refresh(refreshToken: string): Promise<Tokens> {
  const r = await call<AuthResult>('InitiateAuth', {
    AuthFlow: 'REFRESH_TOKEN_AUTH',
    AuthParameters: { REFRESH_TOKEN: refreshToken },
  });
  return toTokens(r.AuthenticationResult);
}

export function signUp(email: string, password: string) {
  return call('SignUp', {
    Username: email,
    Password: password,
    UserAttributes: [{ Name: 'email', Value: email }],
  });
}

export function confirmSignUp(email: string, code: string) {
  return call('ConfirmSignUp', { Username: email, ConfirmationCode: code });
}

export function resendCode(email: string) {
  return call('ResendConfirmationCode', { Username: email });
}

/** Invalida el refresh token en Cognito. Si falla (sin red) la sesion local se borra igual. */
export async function revoke(refreshToken: string) {
  await call('RevokeToken', { Token: refreshToken }).catch(() => undefined);
}
