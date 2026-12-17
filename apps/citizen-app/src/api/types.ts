/**
 * Tipos de las respuestas del backend, escritos a mano a partir de los DTOs de mobi_backend
 * (docs/contract.md). Cuando el backend exponga OpenAPI, Orval los generara.
 */

export type Role = 'citizen' | 'reviewer' | 'admin';
export type Language = 'es' | 'en';

export type Me = {
  userId: string;
  role: Role;
  language: Language;
  roleUpdatedAt: string | null;
  /** null = la persona ciudadana aun no acepta terminos y politica de datos. */
  registeredAt: string | null;
  createdAt: string;
};

/** Valores provisionales del backend (accessibility-constraints.vo.ts). */
export const MOBILITY_MODES = ['walking', 'wheelchair', 'walking_aid', 'other'] as const;
export type MobilityMode = (typeof MOBILITY_MODES)[number];
export const RANGES = {
  maxSlopePct: { min: 0, max: 30, step: 1 },
  maxWalkM: { min: 0, max: 5000, step: 100 },
  transferTimeFactor: { min: 1, max: 3, step: 0.25 },
} as const;

export type AccessibilityProfileInput = {
  mobilityMode: MobilityMode;
  stepFreeRequired: boolean;
  maxSlopePct: number | null;
  maxWalkM: number | null;
  transferTimeFactor: number;
  audioGuidance: boolean;
  highContrast: boolean;
};

export type AccessibilityProfile = AccessibilityProfileInput & {
  userId: string;
  updatedAt: string | null;
};

export type Consent = {
  consentId: string;
  purpose: string;
  policyVersion: number;
  grantedAt: string;
  revokedAt: string | null;
};

/** GET /legal/documents (publico). */
export type LegalDocuments = {
  termsOfService: { version: number };
  personalDataPolicy: { version: number };
};

export type AcceptedLegalVersions = { acceptedTermsVersion: number; acceptedDataPolicyVersion: number };

export function needsRegistration(me: Me): boolean {
  return me.role === 'citizen' && me.registeredAt === null;
}
