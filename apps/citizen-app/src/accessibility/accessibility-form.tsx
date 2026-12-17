import { AccessibilityProfileInput, MobilityMode, RANGES } from '@/api/types';
import { AppText, Card, Checkbox, ChoiceGroup, Stepper, SwitchRow } from '@/ui/components';

/**
 * Formulario del perfil de accesibilidad. Lo usan el registro (antes de tener cuenta) y la
 * pantalla "Mi accesibilidad".
 */

export const MOBILITY_OPTIONS: Array<{ value: MobilityMode; label: string; description: string }> = [
  { value: 'walking', label: 'Camino sin ayudas', description: 'Me desplazo a pie sin apoyo.' },
  { value: 'wheelchair', label: 'Silla de ruedas', description: 'Necesito rutas sin escalones.' },
  { value: 'walking_aid', label: 'Con ayuda para caminar', description: 'Bastón, muletas o andador.' },
  { value: 'other', label: 'Otra', description: 'Otra forma de movilidad.' },
];

/** Valores por defecto del backend cuando un campo se omite (PUT = reemplazo completo). */
const DEFAULTS: Omit<AccessibilityProfileInput, 'mobilityMode'> = {
  stepFreeRequired: false,
  maxSlopePct: null,
  maxWalkM: null,
  transferTimeFactor: 1,
  audioGuidance: false,
  highContrast: false,
};

/** Valores iniciales al activar un limite que estaba en "sin limite". */
const LIMIT_START = { maxSlopePct: 8, maxWalkM: 500 };

/** Perfil en edicion: el modo puede faltar hasta que la persona lo elija. */
export type ProfileDraft = Omit<AccessibilityProfileInput, 'mobilityMode'> & { mobilityMode: MobilityMode | null };

export const emptyProfileDraft = (): ProfileDraft => ({ ...DEFAULTS, mobilityMode: null });

/** El borrador listo para enviar, o null si falta el modo de movilidad. */
export function toProfileInput(d: ProfileDraft): AccessibilityProfileInput | null {
  return d.mobilityMode ? { ...d, mobilityMode: d.mobilityMode } : null;
}

export function AccessibilityFields({ value, onChange }: { value: ProfileDraft; onChange: (v: ProfileDraft) => void }) {
  const set = <K extends keyof ProfileDraft>(key: K, v: ProfileDraft[K]) => onChange({ ...value, [key]: v });
  return (
    <>
      <Card>
        <ChoiceGroup
          label="¿Cómo te desplazas?"
          options={MOBILITY_OPTIONS}
          value={value.mobilityMode}
          onChange={(v) => set('mobilityMode', v)}
        />
      </Card>

      <Card>
        <AppText variant="title">Recorridos</AppText>
        <SwitchRow
          label="Evitar escaleras y escalones"
          description="Solo rutas con rampas, ascensores o a nivel."
          value={value.stepFreeRequired}
          onChange={(v) => set('stepFreeRequired', v)}
        />
        <SwitchRow
          label="Limitar la pendiente"
          description="Evita calles demasiado empinadas."
          value={value.maxSlopePct !== null}
          onChange={(v) => set('maxSlopePct', v ? LIMIT_START.maxSlopePct : null)}
        />
        {value.maxSlopePct !== null ? (
          <Stepper
            label="Pendiente máxima"
            value={value.maxSlopePct}
            {...RANGES.maxSlopePct}
            format={(v) => `${v} %`}
            onChange={(v) => set('maxSlopePct', v)}
          />
        ) : null}
        <SwitchRow
          label="Limitar la distancia a pie"
          description="Máximo que quieres caminar en todo el viaje."
          value={value.maxWalkM !== null}
          onChange={(v) => set('maxWalkM', v ? LIMIT_START.maxWalkM : null)}
        />
        {value.maxWalkM !== null ? (
          <Stepper
            label="Distancia máxima a pie"
            value={value.maxWalkM}
            {...RANGES.maxWalkM}
            format={(v) => (v >= 1000 ? `${(v / 1000).toLocaleString('es-CO')} km` : `${v} m`)}
            onChange={(v) => set('maxWalkM', v)}
          />
        ) : null}
        <Stepper
          label="Tiempo para transbordos"
          description="Cuánto tiempo extra necesitas al cambiar de bus."
          value={value.transferTimeFactor}
          {...RANGES.transferTimeFactor}
          format={(v) => (v === 1 ? 'Normal' : `${v.toLocaleString('es-CO')} veces el normal`)}
          onChange={(v) => set('transferTimeFactor', v)}
        />
      </Card>

      <Card>
        <AppText variant="title">En la app</AppText>
        <SwitchRow
          label="Guía por audio"
          description="Instrucciones habladas durante el viaje."
          value={value.audioGuidance}
          onChange={(v) => set('audioGuidance', v)}
        />
        <SwitchRow
          label="Alto contraste"
          description="Colores más marcados en toda la app. Se aplica al guardar."
          value={value.highContrast}
          onChange={(v) => set('highContrast', v)}
        />
      </Card>
    </>
  );
}

/** Autorizacion expresa para tratar datos sensibles (Ley 1581 de 2012). */
export function SensitiveDataConsent({
  policyVersion,
  accepted,
  onChange,
}: {
  policyVersion: number;
  accepted: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <Card>
      <AppText variant="title">Tratamiento de tus datos</AppText>
      <AppText>
        Tus necesidades de accesibilidad son datos sensibles. Solo los usamos para planear tus viajes, no los
        compartimos y puedes borrarlos cuando quieras desde la pantalla "Mi accesibilidad".
      </AppText>
      {/* TODO: enlazar el texto completo de la politica cuando este aprobado (revision legal pendiente). */}
      <AppText variant="caption" muted>
        Política de datos de accesibilidad, versión {policyVersion}. Borrador pendiente de revisión legal.
      </AppText>
      <Checkbox label="Acepto el tratamiento de mis datos de accesibilidad" checked={accepted} onChange={onChange} />
    </Card>
  );
}
