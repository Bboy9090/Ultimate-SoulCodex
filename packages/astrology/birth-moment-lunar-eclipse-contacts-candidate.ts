import * as Astronomy from 'astronomy-engine';
import { calculateEclipsePeakCandidate, type EclipsePeak } from './birth-moment-eclipse-candidate';
import {
  celestialContact,
  validObserver,
  type Contact,
  type EclipseObserver,
  type Selection,
} from './birth-moment-local-eclipse-candidate';

const Astro: typeof Astronomy = (Astronomy as any).default ?? Astronomy;
const DAY_MS = 86_400_000;
const MINUTE_MS = 60_000;
const CONTACT_GUARD_MS = 120_000;
export const LUNAR_ECLIPSE_CONTACTS_CONTRACT = 'SOUL-BIRTH-MOMENT-LUNAR-ECLIPSE-CONTACTS-CANDIDATE-v1' as const;

type LunarPeak = Extract<EclipsePeak, { family: 'lunar' }>;
type ContactInterval = { beginUtc: string; endUtc: string };
type ContactName = 'penumbral_begin' | 'partial_begin' | 'total_begin' | 'maximum' |
  'total_end' | 'partial_end' | 'penumbral_end';
type BirthPhase = 'before_event' | 'penumbral_only' | 'partial_umbral' | 'total_umbral' |
  'after_event' | 'near_contact_boundary';

type LocalHorizon =
  | { status: 'unavailable'; reason: 'observer_missing' | 'invalid_observer' | 'horizon_calculation_failed' }
  | {
      status: 'calculated_candidate';
      scope: 'contact_and_birth_samples_only';
      model: 'standard_refraction_no_terrain_or_weather';
      observer: EclipseObserver;
      samples: Array<{ event: ContactName } & Contact>;
      moonAtBirth: Contact | null;
    };

export type LunarEclipseContactsCandidate =
  | {
      status: 'unavailable';
      reason: 'invalid_selection' | 'global_peak_unavailable' | 'equidistant_global_peaks' |
        'selected_peak_not_lunar' | 'lunar_contacts_calculation_failed';
    }
  | {
      status: 'calculated_candidate';
      calculationContract: typeof LUNAR_ECLIPSE_CONTACTS_CONTRACT;
      source: 'astronomy-engine.SearchLunarEclipse';
      scope: 'global_geometric_contacts';
      contactMethod: 'engine_symmetric_semidurations_minutes';
      birthUtc: string;
      globalPeak: LunarPeak;
      calculatedMaximumUtc: string;
      phases: { penumbral: ContactInterval; partial: ContactInterval | null; total: ContactInterval | null };
      umbralObscurationFractionAtMaximum: number;
      birthPhase: BirthPhase;
      contactGuardSeconds: 120;
      localHorizon: LocalHorizon;
    };

type TimedContact = { event: ContactName; ms: number };
function interval(peak: number, duration: number): ContactInterval {
  return {
    beginUtc: new Date(peak - duration * MINUTE_MS).toISOString(),
    endUtc: new Date(peak + duration * MINUTE_MS).toISOString(),
  };
}

function localHorizon(
  observer: EclipseObserver | null | undefined,
  contacts: TimedContact[],
  birth: Date,
  sampleBirth: boolean,
): LocalHorizon {
  if (observer == null) return { status: 'unavailable', reason: 'observer_missing' };
  if (!validObserver(observer)) return { status: 'unavailable', reason: 'invalid_observer' };
  try {
    const site = new Astro.Observer(observer.latitude, observer.longitude, observer.elevationMeters);
    return {
      status: 'calculated_candidate',
      scope: 'contact_and_birth_samples_only',
      model: 'standard_refraction_no_terrain_or_weather',
      observer: { latitude: observer.latitude, longitude: observer.longitude, elevationMeters: observer.elevationMeters },
      samples: contacts.map(({ event, ms }) => ({
        event, ...celestialContact(Astro.Body.Moon, new Date(ms), site),
      })),
      moonAtBirth: sampleBirth ? celestialContact(Astro.Body.Moon, birth, site) : null,
    };
  } catch {
    // Failure of optional horizon calculation must not fabricate or erase
    // independently computed global eclipse timing.
    return { status: 'unavailable', reason: 'horizon_calculation_failed' };
  }
}

/**
 * Candidate only: the selected real global lunar eclipse provides the phase
 * sequence at Earth, not an observer's visible phase durations. Optional
 * topocentric horizon samples do not establish continuous visibility between
 * samples, moonrise/set contacts, weather, or spiritual meaning.
 */
export function calculateLunarEclipseContactsCandidate(
  birth: Date,
  observer?: EclipseObserver | null,
  selection: Selection = 'nearest',
): LunarEclipseContactsCandidate {
  if (selection !== 'nearest' && selection !== 'precedingOrAt' && selection !== 'following') {
    return { status: 'unavailable', reason: 'invalid_selection' };
  }
  const global = calculateEclipsePeakCandidate(birth);
  if (global.status !== 'calculated_candidate') return { status: 'unavailable', reason: 'global_peak_unavailable' };
  const side = selection === 'nearest' ? global.nearest : selection;
  if (side === 'equidistant') return { status: 'unavailable', reason: 'equidistant_global_peaks' };
  const selected = global[side];
  if (selected.family !== 'lunar') return { status: 'unavailable', reason: 'selected_peak_not_lunar' };
  try {
    const selectedMs = Date.parse(selected.peakUtc);
    const event = Astro.SearchLunarEclipse(new Date(selectedMs - DAY_MS));
    const peak = event.peak.date.getTime();
    const p = event.sd_penum, u = event.sd_partial, t = event.sd_total;
    const kind = event.kind;
    if (!Number.isFinite(peak) || Math.abs(peak - selectedMs) > CONTACT_GUARD_MS ||
        kind !== selected.peakKind ||
        ![p, u, t, event.obscuration].every(Number.isFinite) ||
        !(p > 0 && p < 720 && u >= 0 && t >= 0 && u < p && (t === 0 || t < u)) ||
        !(kind === 'penumbral' ? u === 0 && t === 0 && event.obscuration === 0 :
          kind === 'partial' ? u > 0 && t === 0 && event.obscuration > 0 && event.obscuration < 1 :
          kind === 'total' && u > 0 && t > 0 && event.obscuration === 1)) {
      throw new RangeError('invalid_lunar_eclipse_semidurations');
    }
    // The engine documents semi-durations in minutes; reconstructed symmetric
    // times are model estimates of contacts, not independent ingress/egress roots.
    const phases = {
      penumbral: interval(peak, p),
      partial: u > 0 ? interval(peak, u) : null,
      total: t > 0 ? interval(peak, t) : null,
    };
    const contacts: TimedContact[] = [{ event: 'penumbral_begin', ms: Date.parse(phases.penumbral.beginUtc) }];
    if (phases.partial) contacts.push({ event: 'partial_begin', ms: Date.parse(phases.partial.beginUtc) });
    if (phases.total) contacts.push({ event: 'total_begin', ms: Date.parse(phases.total.beginUtc) });
    contacts.push({ event: 'maximum', ms: peak });
    if (phases.total) contacts.push({ event: 'total_end', ms: Date.parse(phases.total.endUtc) });
    if (phases.partial) contacts.push({ event: 'partial_end', ms: Date.parse(phases.partial.endUtc) });
    contacts.push({ event: 'penumbral_end', ms: Date.parse(phases.penumbral.endUtc) });
    if (!contacts.every((c, i) => Number.isFinite(c.ms) && (i === 0 || c.ms > contacts[i - 1].ms))) {
      throw new RangeError('unordered_lunar_contacts');
    }
    const birthMs = birth.getTime();
    const start = contacts[0].ms, end = contacts[contacts.length - 1].ms;
    const inside = (range: ContactInterval | null) =>
      !!range && birthMs >= Date.parse(range.beginUtc) && birthMs <= Date.parse(range.endUtc);
    const near = contacts.some(c => c.event !== 'maximum' && Math.abs(c.ms - birthMs) <= CONTACT_GUARD_MS);
    const birthPhase: BirthPhase = near ? 'near_contact_boundary' :
      birthMs < start ? 'before_event' : birthMs > end ? 'after_event' :
      inside(phases.total) ? 'total_umbral' : inside(phases.partial) ? 'partial_umbral' : 'penumbral_only';
    return {
      status: 'calculated_candidate',
      calculationContract: LUNAR_ECLIPSE_CONTACTS_CONTRACT,
      source: 'astronomy-engine.SearchLunarEclipse',
      scope: 'global_geometric_contacts',
      contactMethod: 'engine_symmetric_semidurations_minutes',
      birthUtc: global.birthUtc,
      globalPeak: selected,
      calculatedMaximumUtc: new Date(peak).toISOString(),
      phases,
      umbralObscurationFractionAtMaximum: event.obscuration,
      birthPhase,
      contactGuardSeconds: 120,
      localHorizon: localHorizon(observer, contacts, birth, near || (birthMs >= start && birthMs <= end)),
    };
  } catch {
    return { status: 'unavailable', reason: 'lunar_contacts_calculation_failed' };
  }
}
