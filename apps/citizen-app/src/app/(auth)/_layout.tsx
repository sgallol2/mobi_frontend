import { Redirect, Stack } from 'expo-router';
import { useAuth } from '@/auth/auth-context';
import { Loading } from '@/ui/components';

export default function AuthLayout() {
  const { status } = useAuth();
  if (status === 'loading') return <Loading />;
  if (status === 'signedIn') return <Redirect href="/" />;
  return <Stack screenOptions={{ headerShown: false }} />;
}
