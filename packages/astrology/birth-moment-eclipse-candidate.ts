import * as Astronomy from 'astronomy-engine';

const Astro: typeof Astronomy = (Astronomy as any).default ?? Astronomy;
const DAY_MS = 86_400_000;
const WINDOW_DAYS = 400;
const MAX_EVENTS_PER_FAMILY = 12;
export const ECLIPSE_CANDIDATE_CONTRACT = 'SOUL-BIRTH-MOMENT-ECLIPSE-PEAK-CANDIDATE-v1' as const;

type Family = 'solar' | 'lunar';
type SolarPeakKind = 'partial' | 'annular' | 'total';
type LunarPeakKind = 'penumbral' | 'partial' | 'total';
type PeakClassification =
  | { family: 'solar'; peakKind: SolarPeakKind }
  | { family: 'lunar'; peakKind: LunarPeakKind };
export type EclipsePeak = PeakClassification & {
  peakUtc: string;
  daysFromBirth: number;
};
export type EclipsePeakCandidate =
  | { status: 'unavailable'; reason: 'invalid_instant' | 'outside_candidate_range' | 'search_failed' }
  | {
      status: 'calculated_candidate';
      calculationContract: typeof ECLIPSE_CANDIDATE_CONTRACT;
      source: 'astronomy-engine';
      birthUtc: string;
      scope: 'global_peak_only';
      precedingOrAt: EclipsePeak;
      following: EclipsePeak;
      nearest: 'precedingOrAt' | 'following' | 'equidistant';
    };

type EngineEvent = Astronomy.GlobalSolarEclipseInfo | Astronomy.LunarEclipseInfo;
type TimedPeak = { timestamp: number; classification: PeakClassification };

function readPeak(family: Family, event: EngineEvent): TimedPeak {
  const timestamp = event.peak.date.getTime();
  if (!Number.isFinite(timestamp)) throw new RangeError('invalid_eclipse_peak');
  const kind = event.kind;
  if (family === 'solar' && (kind === 'partial' || kind === 'annular' || kind === 'total')) {
    return { timestamp, classification: { family, peakKind: kind } };
  }
  if (family === 'lunar' && (kind === 'penumbral' || kind === 'partial' || kind === 'total')) {
    return { timestamp, classification: { family, peakKind: kind } };
  }
  throw new RangeError('invalid_eclipse_kind');
}

/** Use consecutive events, not a fixed eclipse-season or lunar-cycle estimate. */
function bracket(family: Family, target: number): [TimedPeak, TimedPeak] {
  const start = target - WINDOW_DAYS * DAY_MS;
  const end = target + WINDOW_DAYS * DAY_MS;
  const search = family === 'solar' ? Astro.SearchGlobalSolarEclipse : Astro.SearchLunarEclipse;
  const next = family === 'solar' ? Astro.NextGlobalSolarEclipse : Astro.NextLunarEclipse;
  let event: EngineEvent = search(new Date(start));
  let previous: TimedPeak | undefined;
  let lastTimestamp = start;
  for (let i = 0; i < MAX_EVENTS_PER_FAMILY; i++) {
    const peak = readPeak(family, event);
    if (peak.timestamp <= lastTimestamp || peak.timestamp > end) {
      throw new RangeError('unbracketed_or_unordered_eclipse');
    }
    if (peak.timestamp > target) {
      if (!previous) throw new RangeError('preceding_eclipse_missing');
      return [previous, peak];
    }
    previous = peak;
    lastTimestamp = peak.timestamp;
    event = next(event.peak);
  }
  throw new RangeError('eclipse_search_bound_exceeded');
}

function receipt(peak: TimedPeak, target: number): EclipsePeak {
  return {
    ...peak.classification,
    peakUtc: new Date(peak.timestamp).toISOString(),
    daysFromBirth: (peak.timestamp - target) / DAY_MS,
  };
}

/**
 * Candidate only, accepting an already resolved UTC instant (never a guessed
 * local date). The earlier and later of the closest peaks are retained.
 * Solar peakKind is the engine's classification at maximum, NOT a catalog
 * classification of the whole eclipse path; hybrid events may be "total".
 * Neither the peak nor its distance can establish birthplace visibility,
 * eclipse-in-progress status or spiritual significance.
 */
export function calculateEclipsePeakCandidate(instant: Date): EclipsePeakCandidate {
  if (!(instant instanceof Date) || !Number.isFinite(instant.getTime())) {
    return { status: 'unavailable', reason: 'invalid_instant' };
  }
  const year = instant.getUTCFullYear();
  if (year < 1900 || year > 2100) {
    return { status: 'unavailable', reason: 'outside_candidate_range' };
  }
  const target = instant.getTime();
  try {
    const [solarBefore, solarAfter] = bracket('solar', target);
    const [lunarBefore, lunarAfter] = bracket('lunar', target);
    const before = solarBefore.timestamp >= lunarBefore.timestamp ? solarBefore : lunarBefore;
    const after = solarAfter.timestamp <= lunarAfter.timestamp ? solarAfter : lunarAfter;
    const previousDistance = target - before.timestamp;
    const nextDistance = after.timestamp - target;
    return {
      status: 'calculated_candidate',
      calculationContract: ECLIPSE_CANDIDATE_CONTRACT,
      source: 'astronomy-engine',
      birthUtc: instant.toISOString(),
      scope: 'global_peak_only',
      precedingOrAt: receipt(before, target),
      following: receipt(after, target),
      nearest: previousDistance === nextDistance ? 'equidistant' :
        previousDistance < nextDistance ? 'precedingOrAt' : 'following',
    };
  } catch {
    return { status: 'unavailable', reason: 'search_failed' };
  }
}
