import assert from 'node:assert/strict';
import test from 'node:test';
import { calculateEclipsePeakCandidate } from '../packages/astrology/birth-moment-eclipse-candidate';

const DAY = 86_400_000;
// Published worldwide UTC maximums: timeanddate.com eclipse pages in the
// qualification document. NASA independently classifies the 2023 hybrid.
const fixtures = [
  ['1999-08-11T11:03:05Z', 'solar', 'total'],
  ['2022-10-25T11:00:11Z', 'solar', 'partial'],
  ['2022-11-08T10:59:13Z', 'lunar', 'total'],
  ['2023-04-20T04:16:47Z', 'solar', 'total'],
  ['2024-03-25T07:12:52Z', 'lunar', 'penumbral'],
  ['2024-04-08T18:17:20Z', 'solar', 'total'],
  ['2024-09-18T02:44:17Z', 'lunar', 'partial'],
  ['2024-10-02T18:45:04Z', 'solar', 'annular'],
] as const;

for (const [utc, family, peakKind] of fixtures) {
  test(`independent global peak: ${utc} (${family}/${peakKind}) before and after`, () => {
    const expected = Date.parse(utc);
    for (const signedHour of [-1, 1]) {
      const birth = new Date(expected + signedHour * 3_600_000);
      const evidence = calculateEclipsePeakCandidate(birth);
      assert.equal(evidence.status, 'calculated_candidate');
      if (evidence.status !== 'calculated_candidate') throw new Error('missing candidate');
      assert.equal(evidence.scope, 'global_peak_only');
      assert.equal(evidence.birthUtc, birth.toISOString());
      const side = signedHour < 0 ? 'following' : 'precedingOrAt';
      assert.equal(evidence.nearest, side);
      const peak = evidence[side];
      assert.equal(peak.family, family);
      assert.equal(peak.peakKind, peakKind);
      assert.ok(Math.abs(Date.parse(peak.peakUtc) - expected) <= 120_000,
        `UTC mismatch: ${peak.peakUtc} vs ${utc}`);
      assert.equal(peak.daysFromBirth, (Date.parse(peak.peakUtc) - birth.getTime()) / DAY);
      assert.ok(evidence.precedingOrAt.daysFromBirth <= 0);
      assert.ok(evidence.following.daysFromBirth > 0);
      assert.ok(!('localVisibility' in evidence) && !('symbolicInterpretation' in evidence));
    }
  });
}

test('between known eclipse seasons, select bracketing events across both families', () => {
  const actual = calculateEclipsePeakCandidate(new Date('2024-07-01T00:00:00Z'));
  assert.equal(actual.status, 'calculated_candidate');
  if (actual.status !== 'calculated_candidate') throw new Error('missing candidate');
  assert.match(actual.precedingOrAt.peakUtc, /^2024-04-08T/);
  assert.match(actual.following.peakUtc, /^2024-09-18T/);
  assert.equal(actual.nearest, 'following');
});

test('same UTC instant expressed with different offsets produces identical candidate', () => {
  const first = calculateEclipsePeakCandidate(new Date('2024-04-08T17:00:00Z'));
  const second = calculateEclipsePeakCandidate(new Date('2024-04-08T13:00:00-04:00'));
  assert.equal(first.status, 'calculated_candidate');
  assert.deepEqual(first, second);
});

test('candidate range edges are bracketed without leaking into a false no-event result', () => {
  for (const value of ['1900-01-01T00:00:00Z', '2100-12-31T23:59:59Z']) {
    const actual = calculateEclipsePeakCandidate(new Date(value));
    assert.equal(actual.status, 'calculated_candidate');
    if (actual.status !== 'calculated_candidate') throw new Error('missing candidate');
    assert.ok(actual.precedingOrAt.daysFromBirth <= 0 && actual.precedingOrAt.daysFromBirth >= -400);
    assert.ok(actual.following.daysFromBirth > 0 && actual.following.daysFromBirth <= 400);
  }
});

test('invalid and unsupported instants cannot return fabricated eclipse evidence', () => {
  assert.deepEqual(calculateEclipsePeakCandidate(new Date(NaN)),
    { status: 'unavailable', reason: 'invalid_instant' });
  assert.deepEqual(calculateEclipsePeakCandidate(null as unknown as Date),
    { status: 'unavailable', reason: 'invalid_instant' });
  for (const value of ['1899-12-31T23:59:59Z', '2101-01-01T00:00:00Z']) {
    assert.deepEqual(calculateEclipsePeakCandidate(new Date(value)),
      { status: 'unavailable', reason: 'outside_candidate_range' });
  }
});
