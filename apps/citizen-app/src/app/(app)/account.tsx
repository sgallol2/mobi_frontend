import { View } from 'react-native';
import { useConsents, useMe, useUpdateLanguage } from '@/api/queries';
import type { Language, Role } from '@/api/types';
import { useAuth } from '@/auth/auth-context';
import { AppText, Badge, Banner, Button, Card, ChoiceGroup, ErrorState, Loading, Screen } from '@/ui/components';
import { confirmAction } from '@/ui/confirm';
import { formatDate } from '@/ui/format';
import { useTheme } from '@/ui/theme';

const ROLE_LABEL: Record<Role, string> = { citizen: 'Ciudadano', reviewer: 'Revisor', admin: 'Administrador' };

export default function AccountScreen() {
  const t = useTheme();
  const { email, signOut } = useAuth();
  const me = useMe();
  const consents = useConsents();
  const language = useUpdateLanguage();

  const onSignOut = async () => {
    if (await confirmAction('Cerrar sesión', '¿Quieres cerrar sesión en este dispositivo?', 'Cerrar sesión')) {
      await signOut();
    }
  };

  return (
    <Screen title="Mi cuenta">
      <Card>
        <AppText variant="title">Datos</AppText>
        {me.isPending ? (
          <Loading />
        ) : me.isError ? (
          <ErrorState error={me.error} onRetry={() => me.refetch()} />
        ) : (
          <View style={{ gap: t.spacing.sm }}>
            <View>
              <AppText variant="caption" muted>
                Correo
              </AppText>
              <AppText>{email}</AppText>
            </View>
            <View style={{ gap: t.spacing.xs }}>
              <AppText variant="caption" muted>
                Tipo de cuenta
              </AppText>
              <Badge label={ROLE_LABEL[me.data.role]} />
            </View>
            <View>
              <AppText variant="caption" muted>
                Miembro desde
              </AppText>
              <AppText>{formatDate(me.data.createdAt)}</AppText>
            </View>
          </View>
        )}
      </Card>

      {me.data ? (
        <Card>
          <ChoiceGroup<Language>
            label="Idioma"
            options={[
              { value: 'es', label: 'Español' },
              { value: 'en', label: 'English' },
            ]}
            value={language.variables ?? me.data.language}
            onChange={(v) => language.mutate(v)}
          />
          <AppText variant="caption" muted>
            Por ahora la app solo está en español; el idioma se guarda para próximas versiones.
          </AppText>
          {language.isError ? <Banner tone="danger">No se pudo cambiar el idioma.</Banner> : null}
        </Card>
      ) : null}

      <Card>
        <AppText variant="title">Consentimientos</AppText>
        {consents.isPending ? (
          <Loading />
        ) : consents.isError ? (
          <ErrorState error={consents.error} onRetry={() => consents.refetch()} />
        ) : consents.data.length === 0 ? (
          <AppText muted>Aún no has dado ningún consentimiento.</AppText>
        ) : (
          consents.data.map((c) => (
            <View
              key={c.consentId}
              accessible
              style={{ gap: t.spacing.xs, paddingTop: t.spacing.sm, borderTopWidth: t.border, borderColor: t.c.border }}
            >
              <AppText bold>Datos de accesibilidad · versión {c.policyVersion}</AppText>
              <AppText muted>Aceptado el {formatDate(c.grantedAt)}</AppText>
              {c.revokedAt ? (
                <Badge tone="neutral" label={`Retirado el ${formatDate(c.revokedAt)}`} />
              ) : (
                <Badge tone="success" label="Vigente" />
              )}
            </View>
          ))
        )}
      </Card>

      <Button label="Cerrar sesión" variant="secondary" onPress={onSignOut} />
    </Screen>
  );
}
