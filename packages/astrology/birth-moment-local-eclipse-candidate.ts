import * as Astronomy from 'astronomy-engine';
import {
  calculateEclipsePeakCandidate,
  type EclipsePeak,
} from './birth-moment-eclipse-candidate';

const Astro: typeof Astronomy = (Astronomy as any).default ?? Astronomy;
const DAY_MS = 86_400_000;
// Presentation guard bands, not certified numerical or observer-position errors.
const CONTACT_GUARD_MS = 120_000;
const HORIZON_GUARD_DEGREES = 1;
export const LOCAL_ECLIPSE_CANDIDATE_CONTRACT = 'SOUL-BIRTH-MOMENT-LOCAL-ECLIPSE-CANDIDATE-v1' as const;

export type EclipseObserver = { latitude: number; longitude: number; elevationMeters: number };
export type Selection = 'nearest' | 'precedingOrAt' | 'following';
type HorizonState = 'center_above_model_horizon' | 'center_below_model_horizon' | 'near_model_horizon';
export type Contact = { utc: string; apparentCenterAltitudeDegrees: number; horizon: HorizonState };
type BirthContactRelation = 'before_contacts' | 'within_contacts' | 'after_contacts' | 'near_contact_boundary';
type Common = {
  status: 'calculated_candidate';
  calculationContract: typeof LOCAL_ECLIPSE_CANDIDATE_CONTRACT;
  source: 'astronomy-engine';
  observer: EclipseObserver;
  birthUtc: string;
  globalPeak: EclipsePeak;
  model: 'standard_refraction_no_terrain_or_weather';
};

export type LocalEclipseCandidate =
  | {
      status: 'unavailable';
      reason: 'invalid_observer' | 'invalid_selection' | 'global_peak_unavailable' |
        'equidistant_global_peaks' | 'local_calculation_failed';
    }
  | (Common & {
      scope: 'solar_no_matching_local_event';
    })
  | (Common & {
      scope: 'solar_local_contacts';
      localPeakKind: 'partial' | 'annular' | 'total';
      localPeak: Contact;
      partialBegin: Contact;
      partialEnd: Contact;
      centralPhase: { begin: Contact; end: Contact } | null;
      obscurationFractionAtLocalPeak: number;
      birthContactRelation: BirthContactRelation;
      sunAtBirth: Contact | null;
    })
  | (Common & {
      scope: 'lunar_global_peak_horizon_only';
      moonAtGlobalPeak: Contact;
    });

export function validObserver(observer: EclipseObserver | null | undefined): observer is EclipseObserver {
  return !!observer && Number.isFinite(observer.latitude) && Math.abs(observer.latitude) <= 90 &&
    Number.isFinite(observer.longitude) && Math.abs(observer.longitude) <= 180 &&
    Number.isFinite(observer.elevationMeters) && observer.elevationMeters >= -500 &&
    observer.elevationMeters <= 9000;
}

function horizon(altitude: number): HorizonState {
  if (!Number.isFinite(altitude) || altitude < -90 || altitude > 90) {
    throw new RangeError('invalid_model_altitude');
  }
  if (Math.abs(altitude) <= HORIZON_GUARD_DEGREES) return 'near_model_horizon';
  return altitude > 0 ? 'center_above_model_horizon' : 'center_below_model_horizon';
}

function contact(date: Date, altitude: number): Contact {
  return { utc: date.toISOString(), apparentCenterAltitudeDegrees: altitude, horizon: horizon(altitude) };
}
export function celestialContact(body: Astronomy.Body, date: Date, observer: Astronomy.Observer): Contact {
  const equator = Astro.Equator(body, date, observer, true, true);
  const horizontal = Astro.Horizon(date, observer, equator.ra, equator.dec, 'normal');
  return contact(date, horizontal.altitude);
}

/**
 * Inspect-only candidate. An actual global event is calculated from resolved
 * birth UTC; a caller cannot inject a global eclipse claim. The caller remains
 * responsible for coordinate provenance. Supply explicit observer elevation,
 * not an implicit 0.
 * Model altitude is not an observation, nor proof of weather/terrain visibility.
 * A local solar result is accepted only if it belongs to that global event.
 * Lunar output describes the Moon center at global maximum only, not the
 * visible portion of the eclipse or lunar contacts at birth.
 */
export function calculateLocalEclipseCandidate(
  birth: Date,
  observer: EclipseObserver | null | undefined,
  selection: Selection = 'nearest',
): LocalEclipseCandidate {
  if (!validObserver(observer)) return { status: 'unavailable', reason: 'invalid_observer' };
  if (selection !== 'nearest' && selection !== 'precedingOrAt' && selection !== 'following') {
    return { status: 'unavailable', reason: 'invalid_selection' };
  }
  const global = calculateEclipsePeakCandidate(birth);
  if (global.status !== 'calculated_candidate') {
    return { status: 'unavailable', reason: 'global_peak_unavailable' };
  }
  const side = selection === 'nearest' ? global.nearest : selection;
  if (side === 'equidistant') return { status: 'unavailable', reason: 'equidistant_global_peaks' };
  const peak = global[side];
  const common: Common = {
    status: 'calculated_candidate',
    calculationContract: LOCAL_ECLIPSE_CANDIDATE_CONTRACT,
    source: 'astronomy-engine',
    observer: { latitude: observer.latitude, longitude: observer.longitude, elevationMeters: observer.elevationMeters },
    birthUtc: global.birthUtc,
    globalPeak: peak,
    model: 'standard_refraction_no_terrain_or_weather',
  };
  try {
    const site = new Astro.Observer(observer.latitude, observer.longitude, observer.elevationMeters);
    const globalTime = new Date(peak.peakUtc);
    if (peak.family === 'lunar') {
      return {
        ...common,
        scope: 'lunar_global_peak_horizon_only',
        moonAtGlobalPeak: celestialContact(Astro.Body.Moon, globalTime, site),
      };
    }

    const globalMs = globalTime.getTime();
    // Local searches may return an entirely different eclipse years later.
    // One day on either side isolates this solar event, not a new lunation.
    const local = Astro.SearchLocalSolarEclipse(new Date(globalMs - DAY_MS), site);
    const localMs = local.peak.time.date.getTime();
    if (!Number.isFinite(localMs) || localMs <= globalMs - DAY_MS) {
      throw new RangeError('invalid_local_event_time');
    }
    if (localMs > globalMs + DAY_MS) {
      return { ...common, scope: 'solar_no_matching_local_event' };
    }

    const start = local.partial_begin.time.date.getTime();
    const end = local.partial_end.time.date.getTime();
    const kind = local.kind;
    if (!(globalMs - DAY_MS < start && start < localMs && localMs < end && end < globalMs + DAY_MS) ||
        !(kind === 'partial' || kind === 'annular' || kind === 'total') ||
        !Number.isFinite(local.obscuration) || local.obscuration <= 0 || local.obscuration > 1 ||
        (kind === 'total' ? local.obscuration !== 1 : local.obscuration >= 1)) {
      throw new RangeError('invalid_local_contacts');
    }
    let centralPhase: { begin: Contact; end: Contact } | null = null;
    if (kind !== 'partial') {
      const begin = local.total_begin;
      const finish = local.total_end;
      if (!begin || !finish ||
          !(start < begin.time.date.getTime() && begin.time.date.getTime() < localMs &&
            localMs < finish.time.date.getTime() && finish.time.date.getTime() < end)) {
        throw new RangeError('invalid_central_contacts');
      }
      centralPhase = { begin: contact(begin.time.date, begin.altitude), end: contact(finish.time.date, finish.altitude) };
    } else if (local.total_begin || local.total_end) {
      throw new RangeError('unexpected_central_contacts');
    }
    const birthMs = birth.getTime();
    const near = Math.abs(birthMs - start) <= CONTACT_GUARD_MS ||
      Math.abs(birthMs - end) <= CONTACT_GUARD_MS;
    const birthContactRelation: BirthContactRelation = near ? 'near_contact_boundary' :
      birthMs < start ? 'before_contacts' : birthMs > end ? 'after_contacts' : 'within_contacts';
    return {
      ...common,
      scope: 'solar_local_contacts',
      localPeakKind: kind,
      localPeak: contact(local.peak.time.date, local.peak.altitude),
      partialBegin: contact(local.partial_begin.time.date, local.partial_begin.altitude),
      partialEnd: contact(local.partial_end.time.date, local.partial_end.altitude),
      centralPhase,
      obscurationFractionAtLocalPeak: local.obscuration,
      birthContactRelation,
      sunAtBirth: birthContactRelation === 'within_contacts' || near
        ? celestialContact(Astro.Body.Sun, birth, site) : null,
    };
  } catch {
    return { status: 'unavailable', reason: 'local_calculation_failed' };
  }
}
