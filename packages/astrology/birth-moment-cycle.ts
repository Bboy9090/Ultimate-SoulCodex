import * as Astronomy from 'astronomy-engine';

const Astro: typeof Astronomy = (Astronomy as any).default ?? Astronomy;
const DAY_MS = 86_400_000;
export const BIRTH_MOMENT_AGE_CONTRACT = 'SOUL-BIRTH-MOMENT-LUNAR-AGE-v1' as const;

// A small, explicitly disclosed angular band avoids calling an approximate
// phase event exact. It is a presentation convention, not an ephemeris error bound.
export const LUNAR_BOUNDARY_BAND_DEGREES = 0.01;

export type LunarCycleStage =
  | 'Near New Moon' | 'Waxing Crescent' | 'Near First Quarter' | 'Waxing Gibbous'
  | 'Near Full Moon' | 'Waning Gibbous' | 'Near Last Quarter' | 'Waning Crescent';

export type BirthMomentCycle = {
  stage: LunarCycleStage;
  boundaryBandDegrees: number;
  lunarAge:
    | {
        status: 'calculated';
        daysSinceNewMoon: number;
        previousNewMoonUtc: string;
        calculationContract: typeof BIRTH_MOMENT_AGE_CONTRACT;
        source: 'astronomy-engine.SearchMoonPhase';
      }
    | { status: 'unavailable'; reason: 'near_new_moon_boundary' | 'phase_search_failed' };
};

/** Describe the interval between phase events, not the nearest 45° marker. */
export function stageFromPhaseAngle(angle: number): LunarCycleStage {
  if (!Number.isFinite(angle) || angle < 0 || angle >= 360) {
    throw new RangeError('birth_moment_phase_angle_invalid');
  }
  const band = LUNAR_BOUNDARY_BAND_DEGREES;
  if (angle <= band || 360 - angle <= band) return 'Near New Moon';
  if (Math.abs(angle - 90) <= band) return 'Near First Quarter';
  if (Math.abs(angle - 180) <= band) return 'Near Full Moon';
  if (Math.abs(angle - 270) <= band) return 'Near Last Quarter';
  if (angle < 90) return 'Waxing Crescent';
  if (angle < 180) return 'Waxing Gibbous';
  if (angle < 270) return 'Waning Gibbous';
  return 'Waning Crescent';
}

/**
 * Lunar age is elapsed UTC time since the previous calculated geocentric
 * longitude conjunction. Search the real ephemeris, never a mean lunation.
 * Close to the new-moon boundary the age wraps discontinuously, so withhold
 * age instead of deciding which cycle a near-boundary instant belongs to.
 */
export function calculateBirthMomentCycle(instant: Date, phaseAngle: number): BirthMomentCycle {
  if (!(instant instanceof Date) || !Number.isFinite(instant.getTime())) {
    throw new RangeError('birth_moment_instant_invalid');
  }
  const stage = stageFromPhaseAngle(phaseAngle);
  const context = { stage, boundaryBandDegrees: LUNAR_BOUNDARY_BAND_DEGREES };
  if (stage === 'Near New Moon') {
    return { ...context, lunarAge: { status: 'unavailable', reason: 'near_new_moon_boundary' } };
  }
  try {
    const previous = Astro.SearchMoonPhase(0, instant, -35);
    if (previous) {
      const days = (instant.getTime() - previous.date.getTime()) / DAY_MS;
      const previousAngle = Astro.MoonPhase(previous.date);
      if (Number.isFinite(days) && days > 0 && days <= 35 &&
          Number.isFinite(previousAngle) &&
          stageFromPhaseAngle(previousAngle) === 'Near New Moon') {
        return {
          ...context,
          lunarAge: {
            status: 'calculated',
            daysSinceNewMoon: days,
            previousNewMoonUtc: previous.date.toISOString(),
            calculationContract: BIRTH_MOMENT_AGE_CONTRACT,
            source: 'astronomy-engine.SearchMoonPhase',
          },
        };
      }
    }
  } catch {
    // An unavailable age is explicit; keep the independently calculated phase.
  }
  return { ...context, lunarAge: { status: 'unavailable', reason: 'phase_search_failed' } };
}
