import { useEffect, useState } from 'react';
import { View } from 'react-native';
import {
  hasActiveConsent,
  policyVersionFrom,
  useAccessibilityProfile,
  useConsents,
  useMe,
  useRevokeAccessibilityProfile,
  useSaveAccessibilityProfile,
} from '@/api/queries';
import {
  AccessibilityFields,
  emptyProfileDraft,
  ProfileDraft,
  SensitiveDataConsent,
  toProfileInput,
} from '@/accessibility/accessibility-form';
import { config } from '@/config';
import { AppText, Banner, Button, ErrorState, Loading, Screen } from '@/ui/components';
import { confirmAction } from '@/ui/confirm';
import { useTheme } from '@/ui/theme';

export default function AccessibilityScreen() {
  const t = useTheme();
  const me = useMe();
  const profile = useAccessibilityProfile();
  const consents = useConsents();
  const save = useSaveAccessibilityProfile();
  const revoke = useRevokeAccessibilityProfile();

  const [draft, setDraft] = useState<ProfileDraft>(emptyProfileDraft);
  const [accepted, setAccepted] = useState(false);
  const [policyVersion, setPolicyVersion] = useState(config.accessibilityPolicyVersion);
  const [message, setMessage] = useState<{ tone: 'success' | 'danger' | 'warning'; text: string } | null>(null);

  // Carga el perfil guardado en el formulario.
  useEffect(() => {
    if (profile.data) {
      const { userId: _u, updatedAt: _d, ...rest } = profile.data;
      setDraft(rest);
    } else if (profile.data === null) {
      setDraft(emptyProfileDraft());
    }
  }, [profile.data]);

  if (me.isPending || profile.isPending || consents.isPending) {
    return (
      <Screen title="Mi accesibilidad">
        <Loading />
      </Screen>
    );
  }
  const loadError = me.error ?? profile.error ?? consents.error;
  if (loadError) {
    return (
      <Screen title="Mi accesibilidad">
        <ErrorState error={loadError} onRetry={() => [me, profile, consents].forEach((q) => q.refetch())} />
      </Screen>
    );
  }
  if (me.data?.role !== 'citizen') {
    return (
      <Screen title="Mi accesibilidad">
        <Banner tone="info">El perfil de accesibilidad es solo para cuentas ciudadanas.</Banner>
      </Screen>
    );
  }

  const needsConsent = !hasActiveConsent(consents.data);

  const submit = async () => {
    setMessage(null);
    const input = toProfileInput(draft);
    if (!input) return setMessage({ tone: 'danger', text: 'Elige cómo te desplazas.' });
    if (needsConsent && !accepted) {
      return setMessage({ tone: 'danger', text: 'Para guardar tu perfil debes aceptar el tratamiento de estos datos.' });
    }
    try {
      await save.mutateAsync({
        profile: input,
        acceptedPolicyVersion: needsConsent ? policyVersion : undefined,
      });
      setMessage({ tone: 'success', text: 'Perfil guardado.' });
    } catch (e) {
      const current = policyVersionFrom(e);
      if (current !== null) {
        // La politica cambio: se pide aceptar la version vigente.
        setPolicyVersion(current);
        setAccepted(false);
        setMessage({ tone: 'warning', text: `La política de datos cambió (versión ${current}). Léela y acéptala de nuevo.` });
      } else {
        setMessage({ tone: 'danger', text: e instanceof Error ? e.message : 'No se pudo guardar.' });
      }
    }
  };

  const remove = async () => {
    const ok = await confirmAction(
      'Borrar perfil',
      'Se borrarán tus necesidades de accesibilidad y se retirará tu consentimiento. Podrás crearlo de nuevo cuando quieras.',
      'Borrar',
    );
    if (!ok) return;
    try {
      await revoke.mutateAsync();
      setAccepted(false);
      setMessage({ tone: 'success', text: 'Perfil borrado y consentimiento retirado.' });
    } catch (e) {
      setMessage({ tone: 'danger', text: e instanceof Error ? e.message : 'No se pudo borrar.' });
    }
  };

  return (
    <Screen
      title="Mi accesibilidad"
      subtitle="Usamos esta información para sugerirte rutas que se ajusten a ti. Puedes cambiarla o borrarla cuando quieras."
    >
      {message ? (
        <Banner tone={message.tone}>
          <AppText accessibilityLiveRegion="polite">{message.text}</AppText>
        </Banner>
      ) : null}

      <AccessibilityFields value={draft} onChange={setDraft} />

      {needsConsent ? (
        <SensitiveDataConsent policyVersion={policyVersion} accepted={accepted} onChange={setAccepted} />
      ) : null}

      <View style={{ gap: t.spacing.sm }}>
        <Button label={profile.data ? 'Guardar cambios' : 'Guardar perfil'} onPress={submit} loading={save.isPending} />
        {profile.data ? (
          <Button
            label="Borrar perfil y retirar consentimiento"
            variant="danger"
            onPress={remove}
            loading={revoke.isPending}
          />
        ) : null}
      </View>
    </Screen>
  );
}
