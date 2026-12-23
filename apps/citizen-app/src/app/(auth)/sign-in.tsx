import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useAuth } from '@/auth/auth-context';
import { CognitoError } from '@/auth/cognito';
import { AppText, Banner, Button, Card, Screen, TextField } from '@/ui/components';
import { useTheme } from '@/ui/theme';

export default function SignInScreen() {
  const t = useTheme();
  const router = useRouter();
  const { signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setError(null);
    if (!email.trim() || !password) return setError('Escribe tu correo y tu contraseña.');
    setBusy(true);
    try {
      await signIn(email.trim().toLowerCase(), password);
    } catch (e) {
      if (e instanceof CognitoError && e.code === 'UserNotConfirmedException') {
        router.push({ pathname: '/confirm', params: { email: email.trim().toLowerCase() } });
      } else {
        setError(e instanceof Error ? e.message : 'No se pudo iniciar sesión.');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen title="MOBI" subtitle="Planea tus viajes en transporte público según tus necesidades de movilidad.">
      <Card>
        <AppText variant="title">Iniciar sesión</AppText>
        {error ? <Banner tone="danger">{error}</Banner> : null}
        <TextField
          label="Correo electrónico"
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          textContentType="emailAddress"
          inputMode="email"
        />
        <TextField
          label="Contraseña"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoComplete="current-password"
          textContentType="password"
          onSubmitEditing={submit}
        />
        <Button label="Iniciar sesión" onPress={submit} loading={busy} />
      </Card>
      <View style={{ alignItems: 'center', gap: t.spacing.xs }}>
        <AppText muted>¿No tienes cuenta?</AppText>
        <Button label="Crear una cuenta" variant="ghost" onPress={() => router.push('/sign-up')} />
      </View>
    </Screen>
  );
}
