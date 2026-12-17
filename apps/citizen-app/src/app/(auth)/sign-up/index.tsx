import { useRouter } from 'expo-router';
import { TermsStep } from '@/registration/terms-step';
import { useRegistrationDraft } from '@/registration/registration-draft';

/** Registro, paso 1: terminos y politica de datos (obligatorios). */
export default function SignUpTermsScreen() {
  const router = useRouter();
  const { update } = useRegistrationDraft();
  return (
    <TermsStep
      progress="Crear cuenta · Paso 1 de 3"
      onContinue={(legal) => {
        update({ legal });
        router.push('/sign-up/accessibility');
      }}
      onBack={() => router.back()}
    />
  );
}
