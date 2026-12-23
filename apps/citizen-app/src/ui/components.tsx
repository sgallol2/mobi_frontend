import { ReactNode, useState } from 'react';
import {
  AccessibilityActionEvent,
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleProp,
  Switch,
  Text,
  TextInput,
  TextInputProps,
  TextStyle,
  View,
  ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Icon, IconName } from './icon';
import { useTheme } from './theme';

/**
 * Componentes base. Reglas de accesibilidad que todos cumplen:
 * - area tactil >= 48 dp, texto que escala con el tamano de letra del sistema;
 * - rol y estado expuestos al lector de pantalla (button, radio, checkbox, switch, adjustable);
 * - el color nunca es el unico indicador (siempre hay texto).
 */

type TextVariant = 'display' | 'title' | 'bodyLarge' | 'body' | 'caption';

export function AppText({
  variant = 'body',
  muted,
  bold,
  color,
  style,
  children,
  ...rest
}: {
  variant?: TextVariant;
  muted?: boolean;
  bold?: boolean;
  color?: string;
  style?: StyleProp<TextStyle>;
  children: ReactNode;
  accessibilityRole?: 'header' | 'text' | 'alert';
  accessibilityLiveRegion?: 'polite' | 'assertive';
}) {
  const t = useTheme();
  const heading = variant === 'display' || variant === 'title';
  return (
    <Text
      accessibilityRole={heading ? 'header' : undefined}
      {...rest}
      style={[
        {
          color: color ?? (muted ? t.c.textMuted : t.c.text),
          fontSize: t.type.fontSize[variant],
          lineHeight: t.type.lineHeight[variant],
          fontFamily: heading
            ? t.type.fontFamily.heading
            : bold
              ? t.type.fontFamily.semibold
              : variant === 'caption'
                ? t.type.fontFamily.medium
                : t.type.fontFamily.body,
        },
        style,
      ]}
    >
      {children}
    </Text>
  );
}

/** Pantalla con margenes seguros y desplazamiento. Las pantallas con tabs no repiten el borde inferior. */
export function Screen({ children, title, subtitle }: { children: ReactNode; title?: string; subtitle?: string }) {
  const t = useTheme();
  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={{ flex: 1, backgroundColor: t.c.background }}>
      <ScrollView
        contentContainerStyle={{ padding: t.spacing.lg, gap: t.spacing.xl, paddingBottom: t.spacing.xxl }}
        keyboardShouldPersistTaps="handled"
      >
        {title ? (
          <View style={{ gap: t.spacing.xs }}>
            <AppText variant="display">{title}</AppText>
            {subtitle ? <AppText muted>{subtitle}</AppText> : null}
          </View>
        ) : null}
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const t = useTheme();
  return (
    <View
      style={[
        {
          backgroundColor: t.c.surface,
          borderColor: t.c.border,
          borderWidth: t.border,
          borderRadius: t.radius.lg,
          padding: t.spacing.lg,
          gap: t.spacing.sm,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost';

export function Button({
  label,
  onPress,
  variant = 'primary',
  loading,
  disabled,
  hint,
}: {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  loading?: boolean;
  disabled?: boolean;
  hint?: string;
}) {
  const t = useTheme();
  const [focused, setFocused] = useState(false);
  const inactive = disabled || loading;
  const palette = {
    primary: { bg: t.c.primary, pressed: t.c.primaryPressed, fg: t.c.onPrimary, border: t.c.primary },
    secondary: { bg: t.c.surface, pressed: t.c.primarySoft, fg: t.c.primary, border: t.c.primary },
    danger: { bg: t.c.surface, pressed: t.c.background, fg: t.c.errorText, border: t.c.errorText },
    ghost: { bg: 'transparent', pressed: t.c.primarySoft, fg: t.c.primary, border: 'transparent' },
  }[variant];
  // Cargando conserva sus colores; desactivado usa los grises del manual.
  const off = disabled && !loading;
  const filled = variant === 'primary';
  const fg = off ? t.c.onDisabled : palette.fg;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={hint}
      accessibilityState={{ disabled: !!inactive, busy: !!loading }}
      disabled={inactive}
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={({ pressed }) => ({
        minHeight: variant === 'ghost' ? t.touch : t.buttonHeight,
        paddingHorizontal: t.spacing.lg,
        borderRadius: t.radius.md,
        borderWidth: variant === 'ghost' ? 0 : Math.max(t.border, 1.5),
        borderColor: off ? (filled ? t.c.disabled : t.c.borderStrong) : palette.border,
        backgroundColor: off && filled ? t.c.disabled : pressed ? palette.pressed : palette.bg,
        outlineStyle: 'solid',
        outlineWidth: focused ? 2 : 0,
        outlineColor: t.c.focus,
        outlineOffset: 2,
        alignItems: 'center',
        justifyContent: 'center',
        flexDirection: 'row',
        gap: t.spacing.sm,
      })}
    >
      {loading ? <ActivityIndicator color={fg} /> : null}
      <AppText bold color={fg}>
        {label}
      </AppText>
    </Pressable>
  );
}

export function TextField({
  label,
  error,
  hint,
  ...input
}: { label: string; error?: string | null; hint?: string } & TextInputProps) {
  const t = useTheme();
  const [focused, setFocused] = useState(false);
  return (
    <View style={{ gap: t.spacing.xs }}>
      <AppText bold>{label}</AppText>
      {hint ? <AppText variant="caption" muted>{hint}</AppText> : null}
      <TextInput
        accessibilityLabel={label}
        accessibilityHint={hint}
        placeholderTextColor={t.c.textMuted}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        {...input}
        style={{
          minHeight: t.touch,
          paddingHorizontal: t.spacing.md,
          borderRadius: t.radius.md,
          borderWidth: focused ? 2 : t.border,
          borderColor: error ? t.c.errorText : focused ? t.c.focus : t.c.borderStrong,
          backgroundColor: t.c.surface,
          color: t.c.text,
          fontSize: t.type.fontSize.bodyLarge,
          fontFamily: t.type.fontFamily.body,
        }}
      />
      {error ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.spacing.xs }}>
          <Icon name="error" color={t.c.errorText} size={18} />
          <AppText variant="caption" color={t.c.errorText} style={{ flex: 1 }} accessibilityLiveRegion="polite">
            {error}
          </AppText>
        </View>
      ) : null}
    </View>
  );
}

type Tone = 'info' | 'success' | 'warning' | 'danger' | 'neutral';

export function Banner({ tone = 'info', title, children }: { tone?: Tone; title?: string; children?: ReactNode }) {
  const t = useTheme();
  const map = {
    info: { bg: t.c.primarySoft, edge: t.c.primary },
    success: { bg: t.c.successSoft, edge: t.c.success },
    warning: { bg: t.c.warningSoft, edge: t.c.warning },
    danger: { bg: t.c.dangerSoft, edge: t.c.errorText },
    neutral: { bg: t.c.surfaceMuted, edge: t.c.borderStrong },
  }[tone];
  return (
    <View
      accessibilityRole={tone === 'danger' ? 'alert' : undefined}
      style={{
        backgroundColor: map.bg,
        borderLeftWidth: 4,
        borderColor: map.edge,
        borderWidth: t.highContrast ? t.border : 0,
        borderLeftColor: map.edge,
        borderRadius: t.radius.md,
        padding: t.spacing.md,
        gap: t.spacing.xs,
      }}
    >
      {title ? (
        <AppText bold>
          {title}
        </AppText>
      ) : null}
      {typeof children === 'string' ? <AppText>{children}</AppText> : children}
    </View>
  );
}

/** Estado: circulo de color con icono, y siempre texto al lado. El color solo refuerza. */
export function Badge({ tone = 'info', label, icon }: { tone?: Tone; label: string; icon?: IconName }) {
  const t = useTheme();
  const map = {
    info: { bg: t.c.primarySoft, icon: 'info' },
    success: { bg: t.c.success, icon: 'check' },
    warning: { bg: t.c.warning, icon: 'schedule' },
    danger: { bg: t.c.danger, icon: 'close' },
    neutral: { bg: t.c.neutral, icon: 'question' },
  } as const;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm, flexShrink: 1 }}>
      <View
        style={{
          width: 28,
          height: 28,
          borderRadius: t.radius.pill,
          backgroundColor: map[tone].bg,
          borderColor: t.c.border,
          borderWidth: t.highContrast ? t.border : 0,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Icon name={icon ?? map[tone].icon} color={t.c.onStatus} size={18} />
      </View>
      <AppText variant="caption" style={{ flexShrink: 1 }}>
        {label}
      </AppText>
    </View>
  );
}

export function SwitchRow({
  label,
  description,
  value,
  onChange,
}: {
  label: string;
  description?: string;
  value: boolean;
  onChange: (v: boolean) => void;
}) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityHint={description}
      accessibilityState={{ checked: value }}
      onPress={() => onChange(!value)}
      style={{ minHeight: t.touch, flexDirection: 'row', alignItems: 'center', gap: t.spacing.md }}
    >
      <View style={{ flex: 1, gap: t.spacing.xxs }}>
        <AppText bold>{label}</AppText>
        {description ? <AppText variant="caption" muted>{description}</AppText> : null}
      </View>
      {/* El Pressable ya anuncia el interruptor: el Switch se oculta al lector para no repetirlo. */}
      <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        <Switch
          value={value}
          onValueChange={onChange}
          trackColor={{ true: t.c.primary, false: t.c.borderStrong }}
          thumbColor={t.c.surface}
        />
      </View>
    </Pressable>
  );
}

export function Checkbox({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityState={{ checked }}
      aria-checked={checked} // react-native-web no traduce accessibilityState a aria-checked
      onPress={() => onChange(!checked)}
      style={{ minHeight: t.touch, flexDirection: 'row', alignItems: 'center', gap: t.spacing.md }}
    >
      <View
        style={{
          width: 26,
          height: 26,
          borderRadius: t.radius.sm,
          borderWidth: 2,
          borderColor: checked ? t.c.primary : t.c.text,
          backgroundColor: checked ? t.c.primary : t.c.surface,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {checked ? <AppText bold color={t.c.onPrimary}>✓</AppText> : null}
      </View>
      <AppText style={{ flex: 1 }}>{label}</AppText>
    </Pressable>
  );
}

export function ChoiceGroup<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: Array<{ value: T; label: string; description?: string }>;
  value: T | null;
  onChange: (v: T) => void;
}) {
  const t = useTheme();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={{ gap: t.spacing.sm }}>
      <AppText bold>{label}</AppText>
      {options.map((o) => {
        const selected = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="radio"
            accessibilityLabel={o.description ? `${o.label}. ${o.description}` : o.label}
            accessibilityState={{ checked: selected }}
            onPress={() => onChange(o.value)}
            style={{
              minHeight: t.touch,
              flexDirection: 'row',
              alignItems: 'center',
              gap: t.spacing.md,
              padding: t.spacing.md,
              borderRadius: t.radius.md,
              borderWidth: selected ? 2 : t.border,
              borderColor: selected ? t.c.primary : t.c.borderStrong,
              backgroundColor: selected ? t.c.primarySoft : t.c.surface,
            }}
          >
            <View
              style={{
                width: 22,
                height: 22,
                borderRadius: 11,
                borderWidth: 2,
                borderColor: selected ? t.c.primary : t.c.text,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {selected ? <View style={{ width: 11, height: 11, borderRadius: 6, backgroundColor: t.c.primary }} /> : null}
            </View>
            <View style={{ flex: 1 }}>
              <AppText bold={selected}>{o.label}</AppText>
              {o.description ? <AppText variant="caption" muted>{o.description}</AppText> : null}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

/**
 * Selector numerico con botones - y +. Para el lector de pantalla es un control "ajustable":
 * se cambia deslizando arriba/abajo (iOS) o con las acciones de volumen (Android).
 */
export function Stepper({
  label,
  description,
  value,
  min,
  max,
  step,
  format,
  onChange,
}: {
  label: string;
  description?: string;
  value: number;
  min: number;
  max: number;
  step: number;
  format: (v: number) => string;
  onChange: (v: number) => void;
}) {
  const t = useTheme();
  const clamp = (v: number) => Math.min(max, Math.max(min, Math.round(v / step) * step));
  const dec = () => onChange(clamp(value - step));
  const inc = () => onChange(clamp(value + step));
  const onAction = (e: AccessibilityActionEvent) => (e.nativeEvent.actionName === 'increment' ? inc() : dec());
  const btn = (text: string, onPress: () => void, disabled: boolean, a11y: string) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={a11y}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={{
        width: t.touch,
        height: t.touch,
        borderRadius: t.radius.md,
        borderWidth: Math.max(t.border, 1.5),
        borderColor: t.c.primary,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: disabled ? 0.4 : 1,
      }}
    >
      <AppText variant="title" color={t.c.primary}>
        {text}
      </AppText>
    </Pressable>
  );
  return (
    <View style={{ gap: t.spacing.xs }}>
      <View
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={label}
        accessibilityHint={description}
        accessibilityValue={{ text: format(value) }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={onAction}
      >
        <AppText bold>{label}</AppText>
        {description ? <AppText variant="caption" muted>{description}</AppText> : null}
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.spacing.md }}>
        {btn('−', dec, value <= min, `Disminuir ${label}`)}
        <AppText variant="bodyLarge" bold style={{ flex: 1, textAlign: 'center' }}>
          {format(value)}
        </AppText>
        {btn('+', inc, value >= max, `Aumentar ${label}`)}
      </View>
    </View>
  );
}

export function Loading({ label = 'Cargando…' }: { label?: string }) {
  const t = useTheme();
  return (
    <View accessibilityLabel={label} style={{ padding: t.spacing.xl, alignItems: 'center', gap: t.spacing.sm }}>
      <ActivityIndicator color={t.c.primary} size="large" />
      <AppText muted>{label}</AppText>
    </View>
  );
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const message = error instanceof Error ? error.message : 'Ocurrió un error inesperado.';
  return (
    <Banner tone="danger" title="No se pudo cargar">
      <AppText>{message}</AppText>
      {onRetry ? <Button label="Reintentar" variant="ghost" onPress={onRetry} /> : null}
    </Banner>
  );
}
