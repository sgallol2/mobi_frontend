import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';
import { isLegalVersionMismatch, queryKeys, useCompleteRegistration, useSaveAccessibilityProfile } from '@/api/queries';
import type { AcceptedLegalVersions } from '@/api/types';
import { useAuth } from '@/auth/auth-context';
import { Button, ErrorState, Loading, Screen } from '@/ui/components';
import { AccessibilityStep } from './accessibility-step';
import { RegistrationDraft, useRegistrationDraft } from './registration-draft';
import { TermsStep } from './terms-step';

type Stage = 'terms' | 'accessibility' | 'submitting' | 'error';

/**
 * Se muestra en lugar de la app cuando la sesion esta abierta pero el registro no se ha completado.
 * - Si la persona acaba de llenar el registro (hay borrador en memoria), lo envia solo.
 * - Si no (cerro la app antes de confirmar el correo, o se registro en otro dispositivo),
 *   le vuelve a pedir los pasos.
 */
export function RegistrationGate() {
  const qc = useQueryClient();
  const { signOut } = useAuth();
  const { draft, reset } = useRegistrationDraft();
  const complete = useCompleteRegistration();
  const saveProfile = useSaveAccessibilityProfile();

  const [stage, setStage] = useState<Stage>(draft.legal ? 'submitting' : 'terms');
  const [legal, setLegal] = useState<AcceptedLegalVersions | null>(draft.legal);
  const [notice, setNotice] = useState<string | undefined>();
  const [error, setError] = useState<unknown>(null);

  const submit = useCallback(
    async (accepted: AcceptedLegalVersions, accessibility: RegistrationDraft['accessibility']) => {
      setStage('submitting');
      try {
        const me = await complete.mutateAsync(accepted);
        if (accessibility) {
          // El perfil es opcional: si falla, el registro sigue valido y en Inicio se invita a configurarlo.
          await saveProfile.mutateAsync(accessibility).catch(() => undefined);
        }
        reset();
        qc.setQueryData(queryKeys.me, me); // el layout pasa a la app
      } catch (e) {
        if (isLegalVersionMismatch(e)) {
          setNotice('Los términos o la política de datos cambiaron mientras te registrabas. Léelos y acéptalos de nuevo.');
          setLegal(null);
          setStage('terms');
        } else {
          setError(e);
          setStage('error');
        }
      }
    },
    [complete, saveProfile, reset, qc],
  );

  // Registro recien llenado: se envia una sola vez al abrir la sesion.
  const sent = useRef(false);
  useEffect(() => {
    if (draft.legal && !sent.current) {
      sent.current = true;
      void submit(draft.legal, draft.accessibility);
    }
  }, [draft.legal, draft.accessibility, submit]);

  if (stage === 'submitting') {
    return (
      <Screen>
        <Loading label="Terminando tu registro…" />
      </Screen>
    );
  }
  if (stage === 'error') {
    return (
      <Screen title="No pudimos terminar tu registro">
        <ErrorState
          error={error}
          onRetry={() => (legal ? void submit(legal, draft.accessibility) : setStage('terms'))}
        />
        <Button label="Cerrar sesión" variant="ghost" onPress={() => void signOut()} />
      </Screen>
    );
  }
  if (stage === 'terms') {
    return (
      <TermsStep
        progress="Paso 1 de 2: termina de crear tu cuenta"
        notice={notice}
        onContinue={(accepted) => {
          setLegal(accepted);
          setStage('accessibility');
        }}
        onBack={() => void signOut()}
        backLabel="Cerrar sesión"
      />
    );
  }
  return (
    <AccessibilityStep
      progress="Paso 2 de 2"
      onContinue={(answer) => legal && void submit(legal, answer)}
      onBack={() => setStage('terms')}
    />
  );
}
