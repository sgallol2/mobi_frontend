import type { RouteGeoJson } from '@/api/types';
import type { VehiclesGeoJson } from './live-vehicles';
import { bestAdvance, MAX_OFFSET_M, MeasuredLine, measureLine, pointAt, projectCandidates } from './route-progress';

type Position = [lon: number, lat: number];
type VehicleFeature = VehiclesGeoJson['features'][number];

/**
 * Los buses reportan cada ~1 minuto (eventos de puerta). Entre un reporte y el siguiente, el bus
 * se desliza desde donde se ve ahora hasta la posicion nueva: por el trazado de la ruta si ambas
 * caen sobre el, en linea recta si no, y sin animar si el salto no es creible.
 *
 * La animacion dura lo mismo que paso entre los dos reportes, con un tope: asi el movimiento llena
 * el hueco en vez de ser un salto corto, a cambio de mostrar la posicion con hasta ANIMATION_MAX_MS
 * de retraso.
 */
export const ANIMATION_MAX_MS = 20_000;
const ANIMATION_MIN_MS = 1_000;
/** Un salto en linea recta (fuera de la ruta) mas largo que esto no se anima. */
const MAX_STRAIGHT_M = 400;

type Motion =
  | { kind: 'still'; at: Position }
  | { kind: 'straight'; from: Position; to: Position; start: number; dur: number }
  | { kind: 'along'; line: MeasuredLine; from: number; advance: number; start: number; dur: number };

type Tracked = { motion: Motion; reportTs: number | null; feature: VehicleFeature };

const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

function distanceM(a: Position, b: Position): number {
  const mPerDegLon = 111_320 * Math.cos((a[1] * Math.PI) / 180);
  return Math.hypot((a[0] - b[0]) * mPerDegLon, (a[1] - b[1]) * 111_320);
}

export class VehicleAnimator {
  private lines: MeasuredLine[] = [];
  private tracked = new Map<string, Tracked>();

  constructor(private readonly reduceMotion: boolean) {}

  setRoute(route: RouteGeoJson) {
    this.lines = route.features.flatMap((f) =>
      f.geometry.type === 'LineString' && f.geometry.coordinates.length > 1 ? [measureLine(f.geometry.coordinates)] : [],
    );
  }

  /** Nuevas posiciones del backend. */
  update(fc: VehiclesGeoJson, now: number) {
    const next = new Map<string, Tracked>();
    for (const feature of fc.features) {
      const id = feature.properties.vehicleId;
      const to = feature.geometry.coordinates;
      const reportTs = feature.properties.reportTs;
      const prev = this.tracked.get(id);
      // Mismo reporte (la app consulta mas seguido de lo que el bus reporta): seguir como iba.
      if (prev && prev.reportTs === reportTs) {
        next.set(id, { ...prev, feature });
        continue;
      }
      let motion: Motion = { kind: 'still', at: to };
      if (prev && !this.reduceMotion && prev.reportTs !== null && reportTs !== null) {
        const dur = Math.min(ANIMATION_MAX_MS, Math.max(ANIMATION_MIN_MS, (reportTs - prev.reportTs) * 1000));
        motion = this.motionBetween(prev.motion, to, now, dur) ?? motion;
      }
      next.set(id, { motion, reportTs, feature });
    }
    this.tracked = next;
  }

  /** Posiciones a dibujar en `now`, y si alguna sigue en movimiento. */
  frame(now: number): { data: VehiclesGeoJson; moving: boolean } {
    let moving = false;
    const features = [...this.tracked.values()].map(({ motion, feature }) => {
      if (motion.kind !== 'still' && now < motion.start + motion.dur) moving = true;
      return { ...feature, geometry: { type: 'Point' as const, coordinates: this.positionOf(motion, now) } };
    });
    return { data: { type: 'FeatureCollection', features }, moving };
  }

  private motionBetween(prev: Motion, to: Position, start: number, dur: number): Motion | null {
    const from = this.positionOf(prev, start);
    let best: { line: MeasuredLine; from: number; advance: number } | null = null;
    for (const line of this.lines) {
      const toCands = projectCandidates(line, to, MAX_OFFSET_M);
      if (toCands.length === 0) continue;
      // Si ya venia por este trazado, se sabe en que pasada esta: partir de ahi.
      const fromCands =
        prev.kind === 'along' && prev.line === line
          ? [prev.from + prev.advance * this.progress(prev, start)]
          : projectCandidates(line, from, MAX_OFFSET_M);
      const b = bestAdvance(line, fromCands, toCands);
      if (b && (!best || b.advance < best.advance)) best = { line, ...b };
    }
    if (best) return { kind: 'along', line: best.line, from: best.from, advance: best.advance, start, dur };
    if (distanceM(from, to) <= MAX_STRAIGHT_M) return { kind: 'straight', from, to, start, dur };
    return null;
  }

  private progress(motion: Exclude<Motion, { kind: 'still' }>, now: number): number {
    return easeInOut(Math.min(1, Math.max(0, (now - motion.start) / motion.dur)));
  }

  private positionOf(motion: Motion, now: number): Position {
    if (motion.kind === 'still') return motion.at;
    const t = this.progress(motion, now);
    if (motion.kind === 'straight') {
      return [motion.from[0] + (motion.to[0] - motion.from[0]) * t, motion.from[1] + (motion.to[1] - motion.from[1]) * t];
    }
    return pointAt(motion.line, motion.from + motion.advance * t);
  }
}
