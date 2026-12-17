import { createContext, ReactNode, useCallback, useContext, useMemo, useState } from 'react';
import type { AcceptedLegalVersions, AccessibilityProfileInput } from '@/api/types';

/**
 * Lo que la persona responde ANTES de tener cuenta. Vive solo en memoria: no se guarda en el
 * dispositivo ni se envia al backend hasta que la cuenta existe y la sesion esta abierta
 * (no se tratan datos sensibles de alguien sin cuenta). Si cierra la app a mitad de camino,
 * al iniciar sesion se le vuelven a pedir los pasos (ver RegistrationGate).
 */
export type RegistrationDraft = {
  legal: AcceptedLegalVersions | null;
  /** undefined = aun no responde; null = eligio no compartirlo. */
  accessibility: { profile: AccessibilityProfileInput; acceptedPolicyVersion: number } | null | undefined;
  /** Para iniciar sesion automaticamente tras confirmar el correo. Se borra al usarse. */
  credentials: { email: string; password: string } | null;
};

const EMPTY: RegistrationDraft = { legal: null, accessibility: undefined, credentials: null };

type Ctx = {
  draft: RegistrationDraft;
  update(patch: Partial<RegistrationDraft>): void;
  reset(): void;
};

const DraftContext = createContext<Ctx | null>(null);

export function RegistrationDraftProvider({ children }: { children: ReactNode }) {
  const [draft, setDraft] = useState<RegistrationDraft>(EMPTY);
  const update = useCallback((patch: Partial<RegistrationDraft>) => setDraft((d) => ({ ...d, ...patch })), []);
  const reset = useCallback(() => setDraft(EMPTY), []);
  const value = useMemo(() => ({ draft, update, reset }), [draft, update, reset]);
  return <DraftContext.Provider value={value}>{children}</DraftContext.Provider>;
}

export function useRegistrationDraft(): Ctx {
  const ctx = useContext(DraftContext);
  if (!ctx) throw new Error('useRegistrationDraft debe usarse dentro de <RegistrationDraftProvider>');
  return ctx;
}
