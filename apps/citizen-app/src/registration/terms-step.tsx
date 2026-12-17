import { useState } from 'react';
import { View } from 'react-native';
import { useLegalDocuments } from '@/api/queries';
import type { AcceptedLegalVersions } from '@/api/types';
import { AppText, Banner, Button, Card, Checkbox, ErrorState, Loading, Screen } from '@/ui/components';
import { useTheme } from '@/ui/theme';
import { LEGAL_TEXTS } from './legal-texts';

function LegalDocumentCard({ title, points, version }: { title: string; points: readonly string[]; version: number }) {
  const t = useTheme();
  return (
    <Card>
      <AppText variant="title">{title}</AppText>
      <View style={{ gap: t.spacing.sm }}>
        {points.map((p) => (
          <AppText key={p}>• {p}</AppText>
        ))}
      </View>
      <AppText variant="caption" muted>
        Versión {version}. Borrador pendiente de revisión legal.
      </AppText>
    </Card>
  );
}

/** Paso obligatorio: aceptar terminos y politica de datos (las versiones vienen del backend). */
export function TermsStep({
  progress,
  notice,
  onContinue,
  onBack,
  backLabel = 'Volver',
}: {
  progress: string;
  backLabel?: string;
  /** Aviso extra, p. ej. cuando los textos cambiaron y hay que aceptarlos de nuevo. */
  notice?: string;
  onContinue: (accepted: AcceptedLegalVersions) => void;
  onBack?: () => void;
}) {
  const t = useTheme();
  const docs = useLegalDocuments();
  const [terms, setTerms] = useState(false);
  const [data, setData] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const next = () => {
    if (!docs.data) return;
    if (!terms || !data) return setError('Para continuar debes aceptar ambos documentos.');
    onContinue({
      acceptedTermsVersion: docs.data.termsOfService.version,
      acceptedDataPolicyVersion: docs.data.personalDataPolicy.version,
    });
  };

  return (
    <Screen title="Antes de empezar" subtitle={progress}>
      {notice ? <Banner tone="warning">{notice}</Banner> : null}
      {docs.isPending ? (
        <Loading />
      ) : docs.isError ? (
        <ErrorState error={docs.error} onRetry={() => docs.refetch()} />
      ) : (
        <>
          <LegalDocumentCard {...LEGAL_TEXTS.termsOfService} version={docs.data.termsOfService.version} />
          <LegalDocumentCard {...LEGAL_TEXTS.personalDataPolicy} version={docs.data.personalDataPolicy.version} />
          <Card>
            {error ? <Banner tone="danger">{error}</Banner> : null}
            <Checkbox label="Acepto los términos y condiciones" checked={terms} onChange={setTerms} />
            <Checkbox
              label="Autorizo el tratamiento de mis datos personales según la política"
              checked={data}
              onChange={setData}
            />
          </Card>
          <View style={{ gap: t.spacing.sm }}>
            <Button label="Continuar" onPress={next} />
            {onBack ? <Button label={backLabel} variant="ghost" onPress={onBack} /> : null}
          </View>
        </>
      )}
    </Screen>
  );
}
