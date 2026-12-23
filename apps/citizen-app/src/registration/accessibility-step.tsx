import { useState } from 'react';
import { View } from 'react-native';
import {
  AccessibilityFields,
  emptyProfileDraft,
  ProfileDraft,
  SensitiveDataConsent,
  toProfileInput,
} from '@/accessibility/accessibility-form';
import { useAccessibilityPolicy } from '@/api/queries';
import { Banner, Button, ErrorState, Loading, Screen } from '@/ui/components';
import { useTheme } from '@/ui/theme';
import type { RegistrationDraft } from './registration-draft';

/**
 * Paso OPCIONAL del registro: son datos sensibles y ninguna actividad puede condicionarse a
 * entregarlos (Decreto 1377 de 2013, art. 6). Siempre se ofrece "Prefiero no compartirlo".
 */
export function AccessibilityStep({
  progress,
  onContinue,
  onBack,
}: {
  progress: string;
  onContinue: (answer: NonNullable<RegistrationDraft['accessibility']> | null) => void;
  onBack?: () => void;
}) {
  const t = useTheme();
  const policy = useAccessibilityPolicy();
  const [draft, setDraft] = useState<ProfileDraft>(emptyProfileDraft);
  const [accepted, setAccepted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = () => {
    const profile = toProfileInput(draft);
    if (!profile) return setError('Elige cómo te desplazas, o toca "Prefiero no compartirlo".');
    if (!accepted) return setError('Para guardar tu perfil debes aceptar el tratamiento de estos datos.');
    if (!policy.data) return;
    onContinue({ profile, acceptedPolicyVersion: policy.data.version });
  };

  return (
    <Screen
      title="Tu forma de moverte"
      subtitle={`${progress}. Es opcional: con esto te sugerimos rutas que se ajusten a ti. Puedes cambiarlo o borrarlo cuando quieras.`}
    >
      {policy.isPending ? (
        <Loading />
      ) : policy.isError ? (
        <ErrorState error={policy.error} onRetry={() => policy.refetch()} />
      ) : (
        <>
          <Button label="Prefiero no compartirlo" variant="secondary" onPress={() => onContinue(null)} />
          <AccessibilityFields value={draft} onChange={setDraft} />
          <SensitiveDataConsent policyVersion={policy.data.version} accepted={accepted} onChange={setAccepted} />
          {error ? <Banner tone="danger">{error}</Banner> : null}
          <View style={{ gap: t.spacing.sm }}>
            <Button label="Guardar y continuar" onPress={save} />
            <Button label="Prefiero no compartirlo" variant="ghost" onPress={() => onContinue(null)} />
            {onBack ? <Button label="Volver" variant="ghost" onPress={onBack} /> : null}
          </View>
        </>
      )}
    </Screen>
  );
}
