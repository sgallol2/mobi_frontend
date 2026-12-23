import { borderWidth, buttonHeight, colors, ColorScheme, radius, spacing, touchTarget, typography } from '@mobi/design-tokens';
import { createContext, ReactNode, useContext, useMemo } from 'react';

export type Theme = {
  c: ColorScheme;
  highContrast: boolean;
  border: number;
  spacing: typeof spacing;
  radius: typeof radius;
  type: typeof typography;
  touch: number;
  buttonHeight: number;
};

function buildTheme(highContrast: boolean): Theme {
  return {
    c: highContrast ? colors.highContrast : colors.default,
    highContrast,
    border: highContrast ? borderWidth.highContrast : borderWidth.default,
    spacing,
    radius,
    type: typography,
    touch: touchTarget.min,
    buttonHeight,
  };
}

const ThemeContext = createContext<Theme>(buildTheme(false));

/** El esquema de alto contraste se activa desde el perfil de accesibilidad (highContrast). */
export function ThemeProvider({ highContrast, children }: { highContrast: boolean; children: ReactNode }) {
  const theme = useMemo(() => buildTheme(highContrast), [highContrast]);
  return <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>;
}

export const useTheme = () => useContext(ThemeContext);
