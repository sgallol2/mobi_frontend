import { Redirect, useRouter } from 'expo-router';
import { AccessibilityStep } from '@/registration/accessibility-step';
import { useRegistrationDraft } from '@/registration/registration-draft';

/** Registro, paso 2: perfil de accesibilidad (opcional). */
export default function SignUpAccessibilityScreen() {
  const router = useRouter();
  const { draft, update } = useRegistrationDraft();
  if (!draft.legal) return <Redirect href="/sign-up" />;
  return (
    <AccessibilityStep
      progress="Crear cuenta · Paso 2 de 3"
      onContinue={(accessibility) => {
        update({ accessibility });
        router.push('/sign-up/account');
      }}
      onBack={() => router.back()}
    />
  );
}
