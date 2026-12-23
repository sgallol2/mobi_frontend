/**
 * Tokens de diseno compartidos por citizen-app (React Native) y admin-panel (Vue).
 *
 * Fuente: Manual de Marca Mobi (negocio/). Texto normal >= 4.5:1 sobre su fondo (WCAG AA);
 * el esquema `highContrast` apunta a AAA (>= 7:1) en el texto.
 *
 * Los colores de estado (success, warning, danger, neutral) son FONDOS: nunca se usan como color
 * de letra. Encima va `onStatus`. Para texto o bordes de error existe `errorText`.
 *
 * Solo valores planos (numeros y cadenas) para que cualquier framework los consuma:
 * React Native los usa tal cual; en Vue se pueden volcar a variables CSS.
 */

export type ColorScheme = {
  background: string;
  surface: string;
  surfaceMuted: string;
  border: string;
  /** Borde de controles que hay que distinguir del fondo (campos, opciones). */
  borderStrong: string;
  text: string;
  textMuted: string;
  primary: string;
  primaryPressed: string;
  onPrimary: string;
  primarySoft: string;
  disabled: string;
  onDisabled: string;
  success: string;
  successSoft: string;
  warning: string;
  warningSoft: string;
  danger: string;
  dangerSoft: string;
  neutral: string;
  onStatus: string;
  errorText: string;
  focus: string;
};

export const colors: { default: ColorScheme; highContrast: ColorScheme } = {
  default: {
    background: '#FAFAFA',
    surface: '#FFFFFF',
    surfaceMuted: '#E9E6EF',
    border: '#BFBCC4',
    borderStrong: '#737077',
    text: '#222222',
    textMuted: '#68656C',
    primary: '#340458',
    primaryPressed: '#22003E',
    onPrimary: '#FFFFFF',
    primarySoft: '#E9E6EF',
    disabled: '#E9E6EF',
    onDisabled: '#737077',
    success: '#91D34F',
    successSoft: '#CEF4B1',
    warning: '#FFD83D',
    warningSoft: '#FFF0BB',
    danger: '#FF823D',
    dangerSoft: '#FFD6C3',
    neutral: '#BFBCC4',
    onStatus: '#222222',
    errorText: '#AF4C09',
    focus: '#340458',
  },
  highContrast: {
    background: '#FFFFFF',
    surface: '#FFFFFF',
    surfaceMuted: '#FFFFFF',
    border: '#000000',
    borderStrong: '#000000',
    text: '#000000',
    textMuted: '#1D1D1B',
    primary: '#22003E',
    primaryPressed: '#000000',
    onPrimary: '#FFFFFF',
    primarySoft: '#FFFFFF',
    disabled: '#FFFFFF',
    onDisabled: '#4A474E',
    success: '#CEF4B1',
    successSoft: '#FFFFFF',
    warning: '#FFF0BB',
    warningSoft: '#FFFFFF',
    danger: '#FFB18B',
    dangerSoft: '#FFFFFF',
    neutral: '#E9E6EF',
    onStatus: '#000000',
    errorText: '#6E2F05',
    focus: '#000000',
  },
};

/** Escala de espaciado en px (dp en movil). */
export const spacing = { xxs: 2, xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

export const radius = { sm: 6, md: 14, lg: 16, pill: 999 } as const;

/** Tamanos base: en movil escalan con el tamano de letra del sistema (no se bloquea). */
export const typography = {
  fontSize: { caption: 14, body: 16, bodyLarge: 18, title: 22, display: 28 },
  lineHeight: { caption: 20, body: 22, bodyLarge: 26, title: 28, display: 34 },
  /** Cada grosor es una familia: React Native no combina fontWeight con fuentes cargadas. */
  fontFamily: {
    heading: 'PlusJakartaSans_700Bold',
    body: 'Inter_400Regular',
    medium: 'Inter_500Medium',
    semibold: 'Inter_600SemiBold',
  },
} as const;

/** Area tactil minima (WCAG 2.5.5 / guias de Android e iOS). */
export const touchTarget = { min: 48 } as const;

export const buttonHeight = 56;

/** Grosor del borde en el esquema de alto contraste y del indicador de foco. */
export const borderWidth = { default: 1, highContrast: 2, focus: 3 } as const;
