/**
 * Tokens de diseno compartidos por citizen-app (React Native) y admin-panel (Vue).
 *
 * PROVISIONALES: no hay identidad de marca todavia. Son una paleta neutra que cumple
 * WCAG AA (texto normal >= 4.5:1 sobre su fondo); el esquema `highContrast` apunta a AAA (>= 7:1).
 * Cuando llegue la marca solo deberia cambiar este archivo.
 *
 * Solo valores planos (numeros y cadenas) para que cualquier framework los consuma:
 * React Native los usa tal cual; en Vue se pueden volcar a variables CSS.
 */

export type ColorScheme = {
  background: string;
  surface: string;
  surfaceMuted: string;
  border: string;
  text: string;
  textMuted: string;
  primary: string;
  onPrimary: string;
  primarySoft: string;
  success: string;
  successSoft: string;
  warning: string;
  warningSoft: string;
  danger: string;
  dangerSoft: string;
  focus: string;
};

export const colors: { default: ColorScheme; highContrast: ColorScheme } = {
  default: {
    background: '#F6F7F9',
    surface: '#FFFFFF',
    surfaceMuted: '#EEF0F3',
    border: '#C9CED6',
    text: '#14181F',
    textMuted: '#4B5563',
    primary: '#1F4FD1',
    onPrimary: '#FFFFFF',
    primarySoft: '#E4EBFC',
    success: '#17663A',
    successSoft: '#E3F4EA',
    warning: '#8A4B00',
    warningSoft: '#FDF1DE',
    danger: '#B42318',
    dangerSoft: '#FDE8E6',
    focus: '#1F4FD1',
  },
  highContrast: {
    background: '#FFFFFF',
    surface: '#FFFFFF',
    surfaceMuted: '#FFFFFF',
    border: '#000000',
    text: '#000000',
    textMuted: '#1A1A1A',
    primary: '#0033A0',
    onPrimary: '#FFFFFF',
    primarySoft: '#FFFFFF',
    success: '#0B4D26',
    successSoft: '#FFFFFF',
    warning: '#5C3200',
    warningSoft: '#FFFFFF',
    danger: '#8A1A10',
    dangerSoft: '#FFFFFF',
    focus: '#000000',
  },
};

/** Escala de espaciado en px (dp en movil). */
export const spacing = { xxs: 2, xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

export const radius = { sm: 6, md: 10, lg: 16, pill: 999 } as const;

/** Tamanos base: en movil escalan con el tamano de letra del sistema (no se bloquea). */
export const typography = {
  fontSize: { caption: 13, body: 16, bodyLarge: 18, title: 22, display: 28 },
  lineHeight: { caption: 18, body: 22, bodyLarge: 26, title: 28, display: 34 },
  fontWeight: { regular: '400', medium: '500', bold: '700' },
} as const;

/** Area tactil minima (WCAG 2.5.5 / guias de Android e iOS). */
export const touchTarget = { min: 48 } as const;

/** Grosor del borde en el esquema de alto contraste y del indicador de foco. */
export const borderWidth = { default: 1, highContrast: 2, focus: 3 } as const;
