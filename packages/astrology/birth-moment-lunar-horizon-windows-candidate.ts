import * as Astronomy from 'astronomy-engine';
import { calculateLunarEclipseContactsCandidate, type LunarEclipseContactsCandidate } from './birth-moment-lunar-eclipse-contacts-candidate';
import { validObserver, type EclipseObserver, type Selection } from './birth-moment-local-eclipse-candidate';

const Astro: typeof Astronomy = (Astronomy as any).default ?? Astronomy;
const DAY_MS = 86_400_000;
const MINUTE_MS = 60_000;
const MAX_LATITUDE = 55;
const BAND = 1;
const ROOT_ALTITUDE_TOLERANCE = 0.02;
const SEARCH_PAD_MS = MINUTE_MS;
const PROBE_STEP_MS = 5 * MINUTE_MS;

export const LUNAR_HORIZON_WINDOWS_CONTRACT = 'SOUL-BIRTH-MOMENT-LUNAR-HORIZON-WINDOWS-CANDIDATE-v1' as const;

type Contacts = Extract<LunarEclipseContactsCandidate, {status: 'calculated_candidate'}>;
type HorizonBand = 'above_plus_one_degree' | 'within_one_degree_of_horizon' | 'below_minus_one_degree';
type Interval = { beginUtc: string; endUtc: string };
type Segment = Interval & { band: HorizonBand };
type PhaseWindow = {
  segments: Segment[];
  aboveThresholdDurationMs: number;
  nearHorizonDurationMs: number;
  belowThresholdDurationMs: number;
};
type LocalWindows =
  | { status: 'unavailable'; reason: 'observer_missing' | 'invalid_observer' | 'latitude_outside_candidate_scope' | 'horizon_window_calculation_failed' }
  | {
      status: 'calculated_candidate';
      model: 'geometric_topocentric_moon_center_without_refraction_or_terrain';
      thresholdDegrees: 1;
      latitudeLimitDegrees: 55;
      observer: EclipseObserver;
      phases: { penumbral: PhaseWindow; partial: PhaseWindow | null; total: PhaseWindow | null };
      moonAtBirth: { utc: string; geometricCenterAltitudeDegrees: number; band: HorizonBand } | null;
    };

export type LunarHorizonWindowsCandidate =
  | Extract<LunarEclipseContactsCandidate, {status: 'unavailable'}>
  | {
      status: 'calculated_candidate';
      calculationContract: typeof LUNAR_HORIZON_WINDOWS_CONTRACT;
      scope: 'global_contacts_with_optional_geometric_local_windows';
      contacts: Contacts;
      localWindows: LocalWindows;
    };

type NumericSegment = { start: number; end: number; band: HorizonBand };

function altitude(ms: number, site: Astronomy.Observer): number {
  const equator = Astro.Equator(Astro.Body.Moon, new Date(ms), site, true, true);
  // No atmospheric refraction argument: unlike the earlier apparent
  // point-sample receipt, this is the geometric Moon center.
  const result = Astro.Horizon(new Date(ms), site, equator.ra, equator.dec).altitude;
  if (!Number.isFinite(result) || Math.abs(result) > 90) throw new RangeError('invalid_center_altitude');
  return result;
}

function band(value: number): HorizonBand {
  if (value > BAND) return 'above_plus_one_degree';
  if (value < -BAND) return 'below_minus_one_degree';
  return 'within_one_degree_of_horizon';
}

function phaseWindow(range: Interval, all: NumericSegment[]): PhaseWindow {
  const start = Date.parse(range.beginUtc), end = Date.parse(range.endUtc);
  const clipped = all.map(s => ({start: Math.max(s.start, start), end: Math.min(s.end, end), band: s.band}))
    .filter(s => s.start < s.end);
  if (!clipped.length || clipped[0].start !== start || clipped[clipped.length - 1].end !== end ||
      clipped.some((s, i) => i > 0 && s.start !== clipped[i - 1].end)) {
    throw new RangeError('incomplete_phase_window');
  }
  const duration = (state: HorizonBand) => clipped.filter(s => s.band === state).reduce((n,s) => n+s.end-s.start,0);
  return {
    segments: clipped.map(s => ({beginUtc: new Date(s.start).toISOString(), endUtc: new Date(s.end).toISOString(), band: s.band})),
    aboveThresholdDurationMs: duration('above_plus_one_degree'),
    nearHorizonDurationMs: duration('within_one_degree_of_horizon'),
    belowThresholdDurationMs: duration('below_minus_one_degree'),
  };
}

function geometricSegments(start: number, end: number, site: Astronomy.Observer): NumericSegment[] {
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start || end - start >= DAY_MS / 2) {
    throw new RangeError('invalid_event_window');
  }
  const roots: number[] = [];
  // Search both thresholds in both directions; include padding to avoid
  // missing a crossing close to the start/end contact. Never manufacture
  // moonrise/set from a threshold root.
  for (const threshold of [-BAND, BAND]) {
    for (const direction of [-1, 1]) {
      let cursor = start - SEARCH_PAD_MS;
      const finish = end + SEARCH_PAD_MS;
      let count = 0;
      while (cursor < finish) {
        const root = Astro.SearchAltitude(Astro.Body.Moon, site, direction, new Date(cursor),
          (finish - cursor)/DAY_MS, threshold);
        if (!root) break;
        const ms = root.date.getTime();
        if (!Number.isFinite(ms) || ms < cursor || ms > finish + 1000 || ++count > 4 ||
            Math.abs(altitude(ms, site) - threshold) > ROOT_ALTITUDE_TOLERANCE) {
          throw new RangeError('invalid_altitude_root');
        }
        // Directional bracket rejects spurious/tangential roots.
        if ((altitude(ms - 20_000, site) - threshold) * direction >= 0 ||
            (altitude(ms + 20_000, site) - threshold) * direction <= 0) {
          throw new RangeError('unbracketed_altitude_root');
        }
        if (ms > start && ms < end) roots.push(ms);
        cursor = ms + 1000;
      }
    }
  }
  const points = [start, ...roots.sort((a,b) => a-b), end];
  const segments: NumericSegment[] = [];
  for (let i = 1; i < points.length; i++) {
    const a = points[i-1], b = points[i];
    if (!(a < b)) throw new RangeError('duplicate_altitude_root');
    const state = band(altitude((a+b)/2, site));
    // Consistency probes, not a proof of arbitrary-latitude root coverage.
    // Near threshold, use the numerically verified root as the boundary.
    const probes = Math.max(1, Math.ceil((b-a)/PROBE_STEP_MS));
    for (let j = 0; j < probes; j++) {
      const value = altitude(a + (b-a)*(j+0.5)/probes, site);
      if (band(value) !== state &&
          Math.min(Math.abs(value-BAND), Math.abs(value+BAND)) > ROOT_ALTITUDE_TOLERANCE) {
        throw new RangeError('missed_altitude_crossing');
      }
    }
    if (segments.length && segments[segments.length-1].band === state) throw new RangeError('nontransitioning_root');
    segments.push({start:a,end:b,band:state});
  }
  return segments;
}

/** Inspect-only observer-specific, model-geometric phase windows.
 * A band is neither observed visibility nor a moonrise/set timestamp.
 * Restrict latitude conservatively: near culmination/tangency the engine
 * explicitly warns SearchAltitude can be unreliable. Preserve global
 * contact evidence if the location is unknown, unsupported or calculation fails.
 */
export function calculateLunarHorizonWindowsCandidate(
  birth: Date,
  observer?: EclipseObserver | null,
  selection: Selection = 'nearest',
): LunarHorizonWindowsCandidate {
  const contacts = calculateLunarEclipseContactsCandidate(birth, observer, selection);
  if (contacts.status === 'unavailable') return contacts;
  let localWindows: LocalWindows;
  if (observer == null) localWindows = {status:'unavailable',reason:'observer_missing'};
  else if (!validObserver(observer)) localWindows = {status:'unavailable',reason:'invalid_observer'};
  else if (Math.abs(observer.latitude) > MAX_LATITUDE) localWindows = {status:'unavailable',reason:'latitude_outside_candidate_scope'};
  else {
    try {
      const site = new Astro.Observer(observer.latitude, observer.longitude, observer.elevationMeters);
      const {penumbral, partial, total} = contacts.phases;
      const start = Date.parse(penumbral.beginUtc), end = Date.parse(penumbral.endUtc);
      const segments = geometricSegments(start, end, site);
      const epoch = birth.getTime();
      const value = epoch >= start && epoch <= end ? altitude(epoch,site) : null;
      localWindows = {
        status:'calculated_candidate', model:'geometric_topocentric_moon_center_without_refraction_or_terrain',
        thresholdDegrees:BAND, latitudeLimitDegrees:MAX_LATITUDE,
        observer:{latitude:observer.latitude,longitude:observer.longitude,elevationMeters:observer.elevationMeters},
        phases:{penumbral:phaseWindow(penumbral,segments),partial:partial ? phaseWindow(partial,segments):null,
          total:total ? phaseWindow(total,segments):null},
        moonAtBirth:value === null ? null : {utc:birth.toISOString(),geometricCenterAltitudeDegrees:value,band:band(value)},
      };
    } catch {
      localWindows = {status:'unavailable',reason:'horizon_window_calculation_failed'};
    }
  }
  return {status:'calculated_candidate',calculationContract:LUNAR_HORIZON_WINDOWS_CONTRACT,
    scope:'global_contacts_with_optional_geometric_local_windows',contacts,localWindows};
}
