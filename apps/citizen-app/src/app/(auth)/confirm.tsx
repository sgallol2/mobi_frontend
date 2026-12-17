import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { useAuth } from '@/auth/auth-context';
import { confirmSignUp, resendCode } from '@/auth/cognito';
import { useRegistrationDraft } from '@/registration/registration-draft';
import { AppText, Banner, Button, Card, Screen, TextField } from '@/ui/components';

export default function ConfirmScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ email?: string }>();
  const { signIn } = useAuth();
  const { draft, update } = useRegistrationDraft();
  const [email, setEmail] = useState(params.email ?? '');
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setError(null);
    setNotice(null);
    if (!email || code.trim().length < 6) return setError('Escribe tu correo y el código de 6 dígitos.');
    setBusy(true);
    try {
      await confirmSignUp(email, code.trim());
      const creds = draft.credentials;
      if (creds && creds.email === email) {
        // Recien registrada: entra sola y la app termina el registro (RegistrationGate).
        update({ credentials: null });
        try {
          await signIn(creds.email, creds.password);
          return;
        } catch {
          // Si falla, que inicie sesion a mano.
        }
      }
      router.replace('/sign-in');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo confirmar la cuenta.');
    } finally {
      setBusy(false);
    }
  };

  const resend = async () => {
    setError(null);
    try {
      await resendCode(email);
      setNotice('Te enviamos un código nuevo.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo reenviar el código.');
    }
  };

  return (
    <Screen title="Confirma tu correo" subtitle="Escribe el código que te enviamos. Puede tardar un par de minutos.">
      <Card>
        {error ? <Banner tone="danger">{error}</Banner> : null}
        {notice ? <Banner tone="success">{notice}</Banner> : null}
        {params.email ? (
          <AppText>
            Código enviado a <AppText bold>{email}</AppText>
          </AppText>
        ) : (
          <TextField
            label="Correo electrónico"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            inputMode="email"
          />
        )}
        <TextField
          label="Código de confirmación"
          value={code}
          onChangeText={setCode}
          keyboardType="number-pad"
          inputMode="numeric"
          autoComplete="one-time-code"
          textContentType="oneTimeCode"
          maxLength={6}
          onSubmitEditing={submit}
        />
        <Button label="Confirmar" onPress={submit} loading={busy} />
        <Button label="Reenviar código" variant="ghost" onPress={resend} />
      </Card>
      <Button label="Volver a iniciar sesión" variant="ghost" onPress={() => router.replace('/sign-in')} />
    </Screen>
  );
}
