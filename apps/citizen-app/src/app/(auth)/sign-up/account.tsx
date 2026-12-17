import { Redirect, useRouter } from 'expo-router';
import { useState } from 'react';
import { signUp } from '@/auth/cognito';
import { useRegistrationDraft } from '@/registration/registration-draft';
import { AppText, Banner, Button, Card, Screen, TextField } from '@/ui/components';

/** Misma politica que el user pool (infra/cognito): 10+ caracteres, mayuscula, minuscula y numero. */
function passwordProblem(p: string): string | null {
  if (p.length < 10) return 'Debe tener al menos 10 caracteres.';
  if (!/[a-z]/.test(p) || !/[A-Z]/.test(p)) return 'Debe tener mayúsculas y minúsculas.';
  if (!/[0-9]/.test(p)) return 'Debe tener al menos un número.';
  return null;
}

/** Registro, paso 3: correo y contrasena (cuenta en Cognito). */
export default function SignUpAccountScreen() {
  const router = useRouter();
  const { draft, update } = useRegistrationDraft();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<{ email?: string; password?: string; confirm?: string; form?: string }>({});
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    const mail = email.trim().toLowerCase();
    const next: typeof errors = {};
    if (!/^\S+@\S+\.\S+$/.test(mail)) next.email = 'Escribe un correo válido.';
    const problem = passwordProblem(password);
    if (problem) next.password = problem;
    if (confirm !== password) next.confirm = 'Las contraseñas no coinciden.';
    setErrors(next);
    if (Object.keys(next).length) return;

    setBusy(true);
    try {
      await signUp(mail, password);
      // Solo en memoria: permite entrar sin volver a escribirla tras confirmar el correo.
      update({ credentials: { email: mail, password } });
      router.replace({ pathname: '/confirm', params: { email: mail } });
    } catch (e) {
      setErrors({ form: e instanceof Error ? e.message : 'No se pudo crear la cuenta.' });
    } finally {
      setBusy(false);
    }
  };

  // Se llega aqui solo despues de los pasos 1 y 2.
  if (!draft.legal || draft.accessibility === undefined) return <Redirect href="/sign-up" />;

  return (
    <Screen
      title="Crear cuenta"
      subtitle="Crear cuenta · Paso 3 de 3. Te enviaremos un código a tu correo para confirmarla."
    >
      <Card>
        {errors.form ? <Banner tone="danger">{errors.form}</Banner> : null}
        <TextField
          label="Correo electrónico"
          value={email}
          onChangeText={setEmail}
          error={errors.email}
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          inputMode="email"
        />
        <TextField
          label="Contraseña"
          hint="Mínimo 10 caracteres, con mayúsculas, minúsculas y números."
          value={password}
          onChangeText={setPassword}
          error={errors.password}
          secureTextEntry
          autoComplete="new-password"
          textContentType="newPassword"
        />
        <TextField
          label="Repite la contraseña"
          value={confirm}
          onChangeText={setConfirm}
          error={errors.confirm}
          secureTextEntry
          autoComplete="new-password"
          onSubmitEditing={submit}
        />
        <Button label="Crear cuenta" onPress={submit} loading={busy} />
      </Card>
      <AppText muted style={{ textAlign: 'center' }}>
        ¿Ya tienes cuenta?
      </AppText>
      <Button label="Iniciar sesión" variant="ghost" onPress={() => router.replace('/sign-in')} />
    </Screen>
  );
}
