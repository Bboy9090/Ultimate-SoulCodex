import assert from 'node:assert/strict';
import test from 'node:test';
import * as Astronomy from 'astronomy-engine';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import BirthMomentPanel from '../client/src/components/BirthMomentPanel';
import { calculateBirthMomentCycle, stageFromPhaseAngle } from '../packages/astrology/birth-moment-cycle';

const Astro: typeof Astronomy = (Astronomy as any).default ?? Astronomy;
const DAY_MS = 86_400_000;
const MINUTE_MS = 60_000;

// Independent public reference (US Naval Observatory, primary phases, UTC,
// published to the minute). These are astronomical events, not user profiles.
// https://aa.usno.navy.mil/calculated/moon/phases?date=2024-4-05&format=p&nump=5&submit=Get+Data
const primaryPhases = [
  ['2024-04-08T18:21:00Z', 0, 'Waning Crescent', 'Waxing Crescent'],
  ['2024-04-15T19:13:00Z', 90, 'Waxing Crescent', 'Waxing Gibbous'],
  ['2024-04-23T23:49:00Z', 180, 'Waxing Gibbous', 'Waning Gibbous'],
  ['2024-05-01T11:27:00Z', 270, 'Waning Gibbous', 'Waning Crescent'],
  ['2024-05-08T03:22:00Z', 0, 'Waning Crescent', 'Waxing Crescent'],
] as const;

test('phase interval follows the unrounded directional angle, not the nearest marker', () => {
  const cases = [
    [0, 'Near New Moon'], [0.005, 'Near New Moon'], [0.02, 'Waxing Crescent'],
    [71.2, 'Waxing Crescent'], [89.98, 'Waxing Crescent'], [90, 'Near First Quarter'],
    [90.02, 'Waxing Gibbous'], [179.98, 'Waxing Gibbous'], [180, 'Near Full Moon'],
    [180.02, 'Waning Gibbous'], [270, 'Near Last Quarter'], [270.02, 'Waning Crescent'],
    [343.2, 'Waning Crescent'], [359.995, 'Near New Moon'],
  ] as const;
  for (const [angle, expected] of cases) assert.equal(stageFromPhaseAngle(angle), expected, String(angle));
  for (const angle of [-0.1, 360, Infinity, NaN, null, '10', true]) {
    assert.throws(() => stageFromPhaseAngle(angle as number), RangeError);
  }
});

test('engine phase events agree with independent USNO UTC references and change stage in the expected direction', () => {
  for (const [reference, target, before, after] of primaryPhases) {
    const at = new Date(reference);
    const event = Astro.SearchMoonPhase(target, new Date(at.getTime() - 60 * MINUTE_MS), 0.1);
    assert.ok(event, reference);
    assert.ok(Math.abs(event.date.getTime() - at.getTime()) <= 2 * MINUTE_MS, reference);
    const earlier = new Date(at.getTime() - 60 * MINUTE_MS);
    const later = new Date(at.getTime() + 60 * MINUTE_MS);
    assert.equal(calculateBirthMomentCycle(earlier, Astro.MoonPhase(earlier)).stage, before);
    assert.equal(calculateBirthMomentCycle(later, Astro.MoonPhase(later)).stage, after);
  }
});

test('lunar age derives from the preceding actual conjunction and resets at the next one', () => {
  for (const [timestamp, previous] of [
    ['2024-04-09T00:00:00Z', primaryPhases[0][0]],
    ['2024-04-24T12:00:00Z', primaryPhases[0][0]],
    ['2024-05-07T12:00:00Z', primaryPhases[0][0]],
    ['2024-05-08T12:00:00Z', primaryPhases[4][0]],
  ]) {
    const instant = new Date(timestamp);
    const result = calculateBirthMomentCycle(instant, Astro.MoonPhase(instant)).lunarAge;
    assert.equal(result.status, 'calculated');
    if (result.status !== 'calculated') throw new Error('Expected real lunar age');
    assert.equal(result.source, 'astronomy-engine.SearchMoonPhase');
    assert.equal(result.calculationContract, 'SOUL-BIRTH-MOMENT-LUNAR-AGE-v1');
    assert.ok(Math.abs(Date.parse(result.previousNewMoonUtc) - Date.parse(previous)) <= 2 * MINUTE_MS);
    assert.ok(Math.abs(result.daysSinceNewMoon - (instant.getTime() - Date.parse(previous)) / DAY_MS) <= 2 / 1440);
    assert.ok(Date.parse(result.previousNewMoonUtc) < instant.getTime());
  }
});

test('ambiguous age at a calculated new-moon boundary is explicitly withheld', () => {
  const event = Astro.SearchMoonPhase(0, new Date('2024-04-08T17:00:00Z'), 1);
  assert.ok(event);
  const result = calculateBirthMomentCycle(event.date, Astro.MoonPhase(event.date));
  assert.equal(result.stage, 'Near New Moon');
  assert.deepEqual(result.lunarAge, { status: 'unavailable', reason: 'near_new_moon_boundary' });
  assert.throws(() => calculateBirthMomentCycle(new Date('invalid'), 15), RangeError);
});

function renderPanel(data: unknown): string {
  const client = new QueryClient();
  client.setQueryData(['/api/profiles', 'synthetic', 'birth-moment'], data);
  try {
    return renderToStaticMarkup(createElement(QueryClientProvider, { client },
      createElement(BirthMomentPanel, { profileId: 'synthetic' })));
  } finally { client.clear(); }
}

const instant = new Date('2024-05-07T12:00:00Z');
const phaseAngle = Astro.MoonPhase(instant);
const sampleFacts = {
  utcInstant: instant.toISOString(),
  timezoneProvenance: { kind: 'explicit_iso_offset', suppliedOffset: 'Z' },
  civilTimeProvenance: { ianaTimezone: 'UTC', localTimestamp: '2024-05-07T12:00:00',
    conversionMethod: 'standard-iana-tzdb', runtimeTzdbVersion: null },
  moonPhase: 'New Moon', // closest 45° marker, not the actual phase interval
  illuminationPercent: Math.round(Astro.Illumination(Astro.Body.Moon, instant).phase_fraction * 100),
  elongationDegrees: phaseAngle,
  calculationContract: 'SOUL-BIRTH-MOMENT-LUNAR-v1', source: 'astronomy-engine',
};
test('actual profile panel renders a waning crescent separately from the New Moon marker and exposes age provenance', () => {
  const lunarCycle = calculateBirthMomentCycle(instant, phaseAngle);
  const html = renderPanel({ status: 'verified_calculation', astronomicalFacts: { ...sampleFacts, lunarCycle }, symbolicInterpretation: null });
  assert.match(html, /Waning Crescent · 1% illuminated \(rounded\)/);
  assert.match(html, /Nearest standard lunar phase marker/);
  assert.match(html, /not an exact phase event/);
  assert.match(html, /Lunar age: 28\.74 days/);
  assert.match(html, /2024-04-08 18:21 UTC/);
  assert.match(html, /SOUL-BIRTH-MOMENT-LUNAR-AGE-v1/);
  assert.match(html, /aria-current="step"/);
  assert.match(html, /not a personality diagnosis/);
});

test('older server payload and unavailable birth inputs never show invented stage or lunar age', () => {
  const old = renderPanel({ status: 'verified_calculation', astronomicalFacts: sampleFacts, symbolicInterpretation: null });
  assert.match(old, /Lunar cycle stage unavailable/);
  assert.match(old, /Lunar age unavailable; no estimate has been substituted/);
  assert.doesNotMatch(old, /Lunar age: [0-9]/);
  const unknown = renderPanel({ status: 'unavailable', reason: 'birth_time_unknown', astronomicalFacts: null, symbolicInterpretation: null });
  assert.match(unknown, /No exact birth time was saved/);
  assert.doesNotMatch(unknown, /Lunar age:|% illuminated|aria-current="step"/);
});
