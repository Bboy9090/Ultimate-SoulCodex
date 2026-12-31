import assert from 'node:assert/strict';
import test from 'node:test';
import { calculateLunarEclipseContactsCandidate } from '../packages/astrology/birth-moment-lunar-eclipse-contacts-candidate';
import { calculateLocalEclipseCandidate } from '../packages/astrology/birth-moment-local-eclipse-candidate';

const nyc = { latitude: 40 + 43/60, longitude: -74 - 1/60, elevationMeters: 8 };
const tokyo = { latitude: 35 + 41/60, longitude: 139 + 42/60, elevationMeters: 44 };
// Independent worldwide UTC contact references, not engine-generated fixtures.
// See docs/BIRTH_MOMENT_LUNAR_ECLIPSE_CONTACTS_CANDIDATE.md.
const cases = [
  {
    date: '1987-10-07', kind: 'penumbral', peak: '04:01:32',
    penumbral: ['01:54:46', '06:08:17'],
    partial: null,
    total: null,
    phase: 'penumbral_only',
  },
  {
    date: '1990-02-09', kind: 'total', peak: '19:11:08',
    penumbral: ['16:21:18', '22:00:58'],
    partial: ['17:28:56', '20:53:11'],
    total: ['18:49:57', '19:32:10'],
    phase: 'total_umbral',
  },
  {
    date: '1992-12-09', kind: 'total', peak: '23:44:06',
    penumbral: ['20:56:57', '1992-12-10T02:31:09Z'],
    partial: ['21:59:45', '1992-12-10T01:28:29Z'],
    total: ['23:07:11', '1992-12-10T00:21:02Z'],
    phase: 'total_umbral',
  },
  {
    date: '2022-11-08', kind: 'total', peak: '10:59:13',
    penumbral: ['08:02:18', '13:56:15'],
    partial: ['09:09:17', '12:49:06'],
    total: ['10:16:44', '11:41:40'],
    phase: 'total_umbral',
  },
  {
    date: '2024-09-18', kind: 'partial', peak: '02:44:17',
    penumbral: ['00:41:07', '04:47:27'],
    partial: ['02:12:57', '03:15:38'],
    total: null,
    phase: 'partial_umbral',
  },
  {
    date: '2024-03-25', kind: 'penumbral', peak: '07:12:51',
    penumbral: ['04:53:16', '09:32:27'],
    partial: null,
    total: null,
    phase: 'penumbral_only',
  },
] as const;
function withinTwoMinutes(actual: string, reference: string) {
  assert.ok(Math.abs(Date.parse(actual) - Date.parse(reference)) <= 120_000,
    `${actual} differs from independent reference ${reference}`);
}

for (const f of cases) {
  test(`independent ${f.kind} global lunar contacts: ${f.date}`, () => {
    const utc = (clock: string) => clock.includes('T') ? clock : `${f.date}T${clock}Z`;
    const result = calculateLunarEclipseContactsCandidate(new Date(utc(f.peak)));
    assert.equal(result.status, 'calculated_candidate');
    if (result.status !== 'calculated_candidate') throw new Error('missing lunar contacts');
    assert.equal(result.scope, 'global_geometric_contacts');
    assert.equal(result.globalPeak.peakKind, f.kind);
    assert.equal(result.contactMethod, 'engine_symmetric_semidurations_minutes');
    assert.equal(result.birthPhase, f.phase);
    withinTwoMinutes(result.calculatedMaximumUtc, utc(f.peak));
    for (const phase of ['penumbral', 'partial', 'total'] as const) {
      const ref = f[phase];
      const got: { beginUtc: string; endUtc: string } | null = result.phases[phase];
      if (ref === null) { assert.equal(got, null); continue; }
      assert.ok(got);
      withinTwoMinutes(got.beginUtc, utc(ref[0]));
      withinTwoMinutes(got.endUtc, utc(ref[1]));
      assert.ok(Date.parse(got.beginUtc) < Date.parse(result.calculatedMaximumUtc));
      assert.ok(Date.parse(got.endUtc) > Date.parse(result.calculatedMaximumUtc));
    }
    assert.deepEqual(result.localHorizon, { status: 'unavailable', reason: 'observer_missing' });
    if (f.kind === 'total') assert.equal(result.umbralObscurationFractionAtMaximum, 1);
    if (f.kind === 'penumbral') assert.equal(result.umbralObscurationFractionAtMaximum, 0);
    if (f.kind === 'partial') {
      assert.ok(result.umbralObscurationFractionAtMaximum > 0 && result.umbralObscurationFractionAtMaximum < 1);
    }
  });
}

test('birth phase is distinct from a nearby eclipse; every contact boundary is guarded', () => {
  for (const [clock, wanted] of [
    ['07:00:00', 'before_event'], ['08:02:18', 'near_contact_boundary'],
    ['08:30:00', 'penumbral_only'], ['09:09:17', 'near_contact_boundary'],
    ['09:30:00', 'partial_umbral'], ['10:16:44', 'near_contact_boundary'],
    ['10:59:13', 'total_umbral'], ['11:41:40', 'near_contact_boundary'],
    ['12:00:00', 'partial_umbral'], ['12:49:06', 'near_contact_boundary'],
    ['13:30:00', 'penumbral_only'], ['13:56:15', 'near_contact_boundary'],
    ['15:00:00', 'after_event'],
  ] as const) {
    const result = calculateLunarEclipseContactsCandidate(new Date(`2022-11-08T${clock}Z`), nyc);
    if (result.status !== 'calculated_candidate' || result.localHorizon.status !== 'calculated_candidate') {
      throw new Error('missing contact receipt');
    }
    assert.equal(result.birthPhase, wanted, clock);
    if (wanted === 'before_event' || wanted === 'after_event') assert.equal(result.localHorizon.moonAtBirth, null);
    else assert.ok(result.localHorizon.moonAtBirth);
  }
});

test('same total lunar event, New York moon above horizon at maximum and below at end', () => {
  const result = calculateLunarEclipseContactsCandidate(new Date('2022-11-08T10:59:13Z'), nyc);
  if (result.status !== 'calculated_candidate' || result.localHorizon.status !== 'calculated_candidate') throw new Error('missing local receipt');
  assert.deepEqual(result.localHorizon.samples.map(c => c.event),
    ['penumbral_begin','partial_begin','total_begin','maximum','total_end','partial_end','penumbral_end']);
  const points = result.localHorizon.samples;
  const find = (event: string) => points.find(p => p.event === event);
  assert.equal(find('maximum')?.horizon, 'center_above_model_horizon');
  assert.equal(find('partial_end')?.horizon, 'center_below_model_horizon');
  assert.equal(find('penumbral_end')?.horizon, 'center_below_model_horizon');
  assert.ok(!('visibleDuration' in result.localHorizon) && !('visibleAtBirth' in result.localHorizon));
});

test('Tokyo maximum below horizon but penumbral end above; do not infer whole-event invisibility', () => {
  const birth = new Date('2024-03-25T07:12:51Z');
  const a = calculateLunarEclipseContactsCandidate(birth, tokyo);
  const b = calculateLunarEclipseContactsCandidate(birth, nyc);
  if (a.status !== 'calculated_candidate' || b.status !== 'calculated_candidate' ||
      a.localHorizon.status !== 'calculated_candidate' || b.localHorizon.status !== 'calculated_candidate') throw new Error('missing local receipts');
  assert.deepEqual(a.phases, b.phases);
  assert.deepEqual(a.globalPeak, b.globalPeak);
  assert.equal(a.localHorizon.samples.length, 3);
  assert.equal(a.localHorizon.samples[1].horizon, 'center_below_model_horizon');
  assert.equal(a.localHorizon.samples[2].horizon, 'center_above_model_horizon');
  const max = a.localHorizon.samples[1];
  assert.ok(Math.abs(max.apparentCenterAltitudeDegrees - (-20.9)) < 1.5);
  assert.equal(b.localHorizon.samples[1].horizon, 'center_above_model_horizon');
  const legacy = calculateLocalEclipseCandidate(birth, tokyo);
  if (legacy.status !== 'calculated_candidate' || legacy.scope !== 'lunar_global_peak_horizon_only') throw new Error('missing prior receipt');
  assert.ok(Math.abs(legacy.moonAtGlobalPeak.apparentCenterAltitudeDegrees - max.apparentCenterAltitudeDegrees) < 0.05);
});

test('missing or invalid location does not erase global evidence or manufacture local data', () => {
  const birth = new Date('2024-09-18T02:44:17Z');
  const a = calculateLunarEclipseContactsCandidate(birth);
  const b = calculateLunarEclipseContactsCandidate(birth, { ...nyc, latitude: NaN });
  if (a.status !== 'calculated_candidate' || b.status !== 'calculated_candidate') throw new Error('missing global result');
  assert.deepEqual(a.phases, b.phases);
  assert.deepEqual(a.localHorizon, { status: 'unavailable', reason: 'observer_missing' });
  assert.deepEqual(b.localHorizon, { status: 'unavailable', reason: 'invalid_observer' });
});

test('never silently switch solar selection to another lunar event; invalid date remains unavailable', () => {
  const birth = new Date('2024-04-08T18:17:20Z');
  assert.deepEqual(calculateLunarEclipseContactsCandidate(birth, nyc),
    { status: 'unavailable', reason: 'selected_peak_not_lunar' });
  const previous = calculateLunarEclipseContactsCandidate(new Date('2024-04-01T00:00:00Z'), nyc, 'precedingOrAt');
  if (previous.status !== 'calculated_candidate') throw new Error('missing explicitly selected lunar preceding event');
  assert.match(previous.globalPeak.peakUtc, /^2024-03-25T/);
  assert.deepEqual(calculateLunarEclipseContactsCandidate(new Date(NaN), nyc),
    { status: 'unavailable', reason: 'global_peak_unavailable' });
  assert.deepEqual(calculateLunarEclipseContactsCandidate(new Date('1899-12-31T00:00:00Z'), nyc),
    { status: 'unavailable', reason: 'global_peak_unavailable' });
});
