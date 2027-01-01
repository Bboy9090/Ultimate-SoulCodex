import assert from 'node:assert/strict';
import test from 'node:test';
import { calculateLocalEclipseCandidate, type EclipseObserver } from '../packages/astrology/birth-moment-local-eclipse-candidate';

// Published city-center coordinates/elevations and eclipse circumstances in
// docs/BIRTH_MOMENT_LOCAL_ECLIPSE_CANDIDATE.md. No personal birth records.
const dallas = { latitude: 32 + 47/60, longitude: -96 - 48/60, elevationMeters: 131 };
const nyc = { latitude: 40 + 43/60, longitude: -74 - 1/60, elevationMeters: 8 };
const tokyo = { latitude: 35 + 41/60, longitude: 139 + 42/60, elevationMeters: 44 };
const albuquerque = { latitude: 35 + 5/60, longitude: -106 - 39/60, elevationMeters: 1510 };
const exmouth = { latitude: -21 - 56/60, longitude: 114 + 8/60, elevationMeters: 10 };
const sample = [
  ['Dallas', dallas, '2024-04-08T18:42:00Z', 'total', '2024-04-08T17:23:00Z', '2024-04-08T20:02:00Z'],
  ['New York', nyc, '2024-04-08T19:25:00Z', 'partial', '2024-04-08T18:10:00Z', '2024-04-08T20:36:00Z'],
  ['Albuquerque', albuquerque, '2023-10-14T16:36:00Z', 'annular', '2023-10-14T15:13:00Z', '2023-10-14T18:09:00Z'],
  ['Exmouth', exmouth, '2023-04-20T03:30:00Z', 'total', '2023-04-20T02:04:00Z', '2023-04-20T05:02:00Z'],
] as const;

function nearTime(actual: string, expected: string) {
  assert.ok(Math.abs(Date.parse(actual) - Date.parse(expected)) <= 120_000, `${actual} differs from ${expected}`);
}

for (const [name, site, peak, kind, start, end] of sample) {
  test(`independent local maximum and partial contacts: ${name}`, () => {
    const actual = calculateLocalEclipseCandidate(new Date(peak), site);
    assert.equal(actual.status, 'calculated_candidate');
    if (actual.status !== 'calculated_candidate' || actual.scope !== 'solar_local_contacts') {
      throw new Error('missing local solar contacts');
    }
    assert.deepEqual(actual.observer, site);
    assert.equal(actual.localPeakKind, kind);
    assert.equal(actual.birthContactRelation, 'within_contacts');
    assert.equal(actual.localPeak.horizon, 'center_above_model_horizon');
    assert.equal(actual.sunAtBirth?.horizon, 'center_above_model_horizon');
    nearTime(actual.localPeak.utc, peak);
    nearTime(actual.partialBegin.utc, start);
    nearTime(actual.partialEnd.utc, end);
    assert.equal(actual.centralPhase === null, kind === 'partial');
    assert.ok(actual.obscurationFractionAtLocalPeak > 0 && actual.obscurationFractionAtLocalPeak <= 1);
    if (kind === 'total') assert.equal(actual.obscurationFractionAtLocalPeak, 1);
    else assert.ok(actual.obscurationFractionAtLocalPeak < 1);
    if (actual.centralPhase) {
      assert.ok(Date.parse(actual.centralPhase.begin.utc) < Date.parse(actual.localPeak.utc));
      assert.ok(Date.parse(actual.centralPhase.end.utc) > Date.parse(actual.localPeak.utc));
    }
  });
}

test('same global event, different location: do not substitute a later eclipse for Tokyo', () => {
  const time = new Date('2024-04-08T18:42:00Z');
  const a = calculateLocalEclipseCandidate(time, dallas);
  const b = calculateLocalEclipseCandidate(time, nyc);
  const c = calculateLocalEclipseCandidate(time, tokyo);
  assert.equal(a.status, 'calculated_candidate');
  assert.equal(b.status, 'calculated_candidate');
  assert.equal(c.status, 'calculated_candidate');
  if (a.status !== 'calculated_candidate' || b.status !== 'calculated_candidate' || c.status !== 'calculated_candidate') {
    throw new Error('missing local result');
  }
  assert.deepEqual(a.globalPeak, b.globalPeak);
  assert.deepEqual(a.globalPeak, c.globalPeak);
  assert.equal(c.scope, 'solar_no_matching_local_event');
  assert.ok(!('localPeak' in c) && !('birthContactRelation' in c));
});

test('a nearby global eclipse is not the same as birth during local contacts', () => {
  for (const [time, relation] of [
    ['2024-04-08T16:00:00Z', 'before_contacts'],
    ['2024-04-08T17:23:00Z', 'near_contact_boundary'],
    ['2024-04-08T18:42:00Z', 'within_contacts'],
    ['2024-04-08T21:00:00Z', 'after_contacts'],
  ] as const) {
    const actual = calculateLocalEclipseCandidate(new Date(time), dallas);
    if (actual.status !== 'calculated_candidate' || actual.scope !== 'solar_local_contacts') throw new Error('missing local contacts');
    assert.equal(actual.birthContactRelation, relation);
    if (relation === 'before_contacts' || relation === 'after_contacts') assert.equal(actual.sunAtBirth, null);
  }
});

test('lunar global maximum: Tokyo below horizon, New York above, without whole-event claims', () => {
  const instant = new Date('2024-03-25T07:12:52Z');
  const a = calculateLocalEclipseCandidate(instant, tokyo);
  const b = calculateLocalEclipseCandidate(instant, nyc);
  for (const result of [a, b]) {
    assert.equal(result.status, 'calculated_candidate');
    if (result.status !== 'calculated_candidate' || result.scope !== 'lunar_global_peak_horizon_only') throw new Error('missing lunar peak');
    assert.match(result.globalPeak.peakUtc, /^2024-03-25T07:12:/);
    assert.ok(!('localPeakKind' in result) && !('birthContactRelation' in result));
  }
  if (a.status !== 'calculated_candidate' || a.scope !== 'lunar_global_peak_horizon_only' ||
      b.status !== 'calculated_candidate' || b.scope !== 'lunar_global_peak_horizon_only') throw new Error('missing lunar peak');
  assert.equal(a.moonAtGlobalPeak.horizon, 'center_below_model_horizon');
  assert.ok(Math.abs(a.moonAtGlobalPeak.apparentCenterAltitudeDegrees - (-20.9)) < 1.5);
  assert.equal(b.moonAtGlobalPeak.horizon, 'center_above_model_horizon');
});

test('missing, nonfinite or out-of-range location and missing time fail closed', () => {
  const instant = new Date('2024-04-08T18:42:00Z');
  for (const site of [
    undefined, null, { ...nyc, latitude: NaN }, { ...nyc, latitude: 91 },
    { ...nyc, longitude: -181 }, { ...nyc, elevationMeters: Infinity },
    { latitude: nyc.latitude, longitude: nyc.longitude } as EclipseObserver,
  ]) {
    assert.deepEqual(calculateLocalEclipseCandidate(instant, site), { status: 'unavailable', reason: 'invalid_observer' });
  }
  assert.deepEqual(calculateLocalEclipseCandidate(new Date(NaN), nyc), { status: 'unavailable', reason: 'global_peak_unavailable' });
  assert.deepEqual(calculateLocalEclipseCandidate(new Date('1899-12-31T00:00:00Z'), nyc), { status: 'unavailable', reason: 'global_peak_unavailable' });
});

test('explicit prior/following selection respects global chronology instead of silently switching family', () => {
  const time = new Date('2024-04-01T00:00:00Z');
  const before = calculateLocalEclipseCandidate(time, nyc, 'precedingOrAt');
  const after = calculateLocalEclipseCandidate(time, nyc, 'following');
  assert.equal(before.status, 'calculated_candidate');
  assert.equal(after.status, 'calculated_candidate');
  if (before.status !== 'calculated_candidate' || after.status !== 'calculated_candidate') throw new Error('missing result');
  assert.equal(before.scope, 'lunar_global_peak_horizon_only');
  assert.equal(after.scope, 'solar_local_contacts');
  assert.ok(before.globalPeak.daysFromBirth < 0 && after.globalPeak.daysFromBirth > 0);
});

test('theoretical solar maximum below the horizon is not the visible maximum', () => {
  // Glasgow: public circumstances show sunset before partial eclipse ends.
  const glasgow = { latitude: 55 + 52/60, longitude: -4 - 15/60, elevationMeters: 24 };
  const actual = calculateLocalEclipseCandidate(new Date('2024-04-08T19:45:00Z'), glasgow);
  if (actual.status !== 'calculated_candidate' || actual.scope !== 'solar_local_contacts') throw new Error('missing local solar contacts');
  assert.equal(actual.localPeakKind, 'partial');
  assert.equal(actual.partialBegin.horizon, 'center_above_model_horizon');
  assert.equal(actual.localPeak.horizon, 'center_below_model_horizon');
  assert.equal(actual.partialEnd.horizon, 'center_below_model_horizon');
  assert.equal(actual.birthContactRelation, 'within_contacts');
  assert.equal(actual.sunAtBirth?.horizon, 'center_below_model_horizon');
  assert.ok(!('visibleAtBirth' in actual) && !('visibleMaximum' in actual));
});
