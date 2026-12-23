/**
 * Geometria para mover buses a lo largo del trazado de la ruta: medir el trazado, proyectar una
 * posicion sobre el (distancia recorrida) y volver de una distancia a un punto.
 * Proyeccion plana local: de sobra para una ruta urbana de pocos kilometros.
 */

type Position = [lon: number, lat: number];

const M_PER_DEG_LAT = 111_320;

export type MeasuredLine = {
  points: Position[];
  /** Distancia acumulada (m) hasta cada punto. */
  cumulative: number[];
  length: number;
  /** El trazado vuelve a su inicio (ruta circular): las distancias se cuentan en modulo `length`. */
  closed: boolean;
  /** Metros por grado de longitud a la latitud de la ruta. */
  mPerDegLon: number;
};

export function measureLine(points: Position[]): MeasuredLine {
  const lat0 = points.length ? points[0][1] : 0;
  const mPerDegLon = M_PER_DEG_LAT * Math.cos((lat0 * Math.PI) / 180);
  const cumulative = [0];
  for (let i = 1; i < points.length; i++) {
    const dx = (points[i][0] - points[i - 1][0]) * mPerDegLon;
    const dy = (points[i][1] - points[i - 1][1]) * M_PER_DEG_LAT;
    cumulative.push(cumulative[i - 1] + Math.hypot(dx, dy));
  }
  const length = cumulative[cumulative.length - 1] ?? 0;
  const first = points[0];
  const last = points[points.length - 1];
  const closed =
    !!first && !!last && Math.hypot((first[0] - last[0]) * mPerDegLon, (first[1] - last[1]) * M_PER_DEG_LAT) < 30;
  return { points, cumulative, length, closed, mPerDegLon };
}

/** Distancia recorrida (m) del punto del trazado mas cercano, y a cuantos metros queda de el. */
export function project(line: MeasuredLine, p: Position): { along: number; offset: number } {
  let best = { along: 0, offset: Infinity };
  const { points, cumulative, mPerDegLon } = line;
  for (let i = 1; i < points.length; i++) {
    const ax = points[i - 1][0] * mPerDegLon;
    const ay = points[i - 1][1] * M_PER_DEG_LAT;
    const dx = points[i][0] * mPerDegLon - ax;
    const dy = points[i][1] * M_PER_DEG_LAT - ay;
    const px = p[0] * mPerDegLon - ax;
    const py = p[1] * M_PER_DEG_LAT - ay;
    const len2 = dx * dx + dy * dy;
    const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, (px * dx + py * dy) / len2));
    const offset = Math.hypot(px - t * dx, py - t * dy);
    if (offset < best.offset) best = { along: cumulative[i - 1] + t * Math.sqrt(len2), offset };
  }
  return best;
}

/**
 * Todas las posiciones del trazado a menos de `maxOffset` metros del punto (una por tramo). En una
 * ruta que pasa dos veces por la misma calle (ida y vuelta), el punto mas cercano puede ser el de la
 * pasada equivocada: quien llama elige entre los candidatos.
 */
export function projectCandidates(line: MeasuredLine, p: Position, maxOffset: number): number[] {
  const out: number[] = [];
  const { points, cumulative, mPerDegLon } = line;
  for (let i = 1; i < points.length; i++) {
    const ax = points[i - 1][0] * mPerDegLon;
    const ay = points[i - 1][1] * M_PER_DEG_LAT;
    const dx = points[i][0] * mPerDegLon - ax;
    const dy = points[i][1] * M_PER_DEG_LAT - ay;
    const px = p[0] * mPerDegLon - ax;
    const py = p[1] * M_PER_DEG_LAT - ay;
    const len2 = dx * dx + dy * dy;
    const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, (px * dx + py * dy) / len2));
    if (Math.hypot(px - t * dx, py - t * dy) <= maxOffset) out.push(cumulative[i - 1] + t * Math.sqrt(len2));
  }
  return out;
}

/**
 * El avance hacia adelante mas corto (y creible) entre alguna posicion de `from` y alguna de `to`.
 * null si ninguna combinacion sirve (el bus parece retroceder o saltar demasiado).
 */
export function bestAdvance(line: MeasuredLine, from: number[], to: number[]): { from: number; advance: number } | null {
  let best: { from: number; advance: number } | null = null;
  for (const f of from) {
    for (const t of to) {
      const advance = forwardAdvance(line, f, t);
      if (advance !== null && (!best || advance < best.advance)) best = { from: f, advance };
    }
  }
  return best;
}

/** Punto del trazado a `along` metros del inicio (en una ruta circular, en modulo su longitud). */
export function pointAt(line: MeasuredLine, along: number): Position {
  const { points, cumulative, length } = line;
  if (points.length === 0) return [0, 0];
  if (points.length === 1) return points[0];
  const s = line.closed && length > 0 ? ((along % length) + length) % length : Math.max(0, Math.min(length, along));
  // Busqueda binaria del segmento que contiene s.
  let lo = 0;
  let hi = cumulative.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (cumulative[mid] <= s) lo = mid;
    else hi = mid;
  }
  const seg = cumulative[hi] - cumulative[lo];
  const t = seg === 0 ? 0 : (s - cumulative[lo]) / seg;
  return [
    points[lo][0] + (points[hi][0] - points[lo][0]) * t,
    points[lo][1] + (points[hi][1] - points[lo][1]) * t,
  ];
}

/** Mas alla de esto el bus no esta "sobre la ruta" y se mueve en linea recta. */
export const MAX_OFFSET_M = 60;
/** Avances mayores en un solo reporte no son creibles (o el bus dio la vuelta): salta sin animar. */
export const MAX_ANIMATED_ADVANCE_M = 3_000;

/**
 * Cuantos metros avanza el bus por la ruta entre dos proyecciones, o null si no se debe animar por
 * el trazado (retroceso, salto demasiado largo). En una ruta circular cruza el inicio sin problema.
 */
export function forwardAdvance(line: MeasuredLine, from: number, to: number): number | null {
  let delta = to - from;
  if (line.closed && line.length > 0) delta = ((delta % line.length) + line.length) % line.length;
  if (delta <= 0 || delta > MAX_ANIMATED_ADVANCE_M) return null;
  return delta;
}
