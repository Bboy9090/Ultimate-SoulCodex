import assert from "node:assert/strict";
import test from "node:test";
import { spawnSync } from "node:child_process";
import { calculateVerifiedAstrology } from "../server/services/astrology-production";
import { resolveCivilTimeStrict } from "../packages/core/compute/civil-time";
import { SWISS_EQUAL_HOUSE_FIXTURES } from "./fixtures/swiss-equal-house-fixtures";
import { SWISS_MEAN_NODE_FIXTURES } from "./fixtures/swiss-mean-node-fixtures";

// Independent reference: Python datetime + zoneinfo, system IANA tzdb 2026c.
// For each naive civil datetime we evaluated both fold=0/1, converted to UTC,
// and retained unique instants whose target-zone datetime round-tripped to
// the original civil fields. Values below are recorded results, not obtained
// from the application's resolver at test time.
const civilCases = [
  ["2023-03-12", "02:30", "UTC", "valid", ["2023-03-12T02:30:00.000Z"], [0]],
  ["2023-03-12", "02:30", "Asia/Kathmandu", "valid", ["2023-03-11T20:45:00.000Z"], [345]],
  ["2011-12-30", "12:00", "UTC", "valid", ["2011-12-30T12:00:00.000Z"], [0]],
  ["2011-12-30", "12:00", "Pacific/Apia", "nonexistent", [], []],
  ["2023-10-01", "02:15", "UTC", "valid", ["2023-10-01T02:15:00.000Z"], [0]],
  ["2023-10-01", "02:15", "Australia/Lord_Howe", "nonexistent", [], []],
  ["2023-04-02", "01:45", "Australia/Lord_Howe", "ambiguous",
    ["2023-04-01T14:45:00.000Z", "2023-04-01T15:15:00.000Z"], [660, 630]],
  ["2014-10-26", "01:30", "Europe/Moscow", "ambiguous",
    ["2014-10-25T21:30:00.000Z", "2014-10-25T22:30:00.000Z"], [240, 180]],
  ["1850-05-15", "09:30", "Africa/Cairo", "valid", ["1850-05-15T07:24:51.000Z"], [125.15]],
  ["2023-03-12", "02:30", "America/New_York", "nonexistent", [], []],
  ["2023-11-05", "01:30", "America/New_York", "ambiguous",
    ["2023-11-05T05:30:00.000Z", "2023-11-05T06:30:00.000Z"], [-240, -300]],
  ["1919-03-01", "00:00", "Europe/Paris", "valid", ["1919-03-01T00:00:00.000Z"], [0]],
  ["2020-02-29", "17:12:37", "Asia/Kathmandu", "valid", ["2020-02-29T11:27:37.000Z"], [345]],
  ["2023-02-29", "12:00", "UTC", "invalid", [], []],
  ["2023-01-01", "24:00", "UTC", "invalid", [], []],
  ["2023-01-01", "00:00", "Not/AZone", "invalid", [], []],
  // The supplied numeric offset is not an IANA zone. Do not falsely claim
  // standard-iana-tzdb provenance for it, even on runtimes accepting offsets.
  ["2023-01-01", "00:00", "+01:00", "invalid", [], []],
] as const;

test("strict civil instants and unknown-time range counts are independent of the host timezone", async (suite) => {
  for (const host of ["UTC", "America/New_York", "Pacific/Apia", "Australia/Lord_Howe"]) {
    await suite.test(host, () => {
      // An isolated process ensures the timezone actually changes, rather
      // than only passing another argument into the same runtime.
      const run = spawnSync(process.execPath, [
        "--import", "tsx", "--input-type=module", "-e", `
          import assert from "node:assert/strict";
          import { resolveCivilTimeStrict } from "./packages/core/compute/civil-time.ts";
          import { enumerateCivilInstants } from "./server/services/unknown-time-range.ts";
          assert.equal(new Intl.DateTimeFormat().resolvedOptions().timeZone,
            ${JSON.stringify(host)});
          for (const [date, time, zone, status, instants, offsets] of ${JSON.stringify(civilCases)}) {
            const actual = resolveCivilTimeStrict(date, time, zone);
            const label = date + " " + time + " " + zone;
            assert.equal(actual.status, status, label);
            assert.equal(actual.utc?.toISOString() ?? null, status === "valid" ? instants[0] : null, label);
            assert.deepEqual(actual.candidates, instants, label);
            assert.deepEqual(actual.candidateUtcOffsetsMinutes, offsets, label);
            assert.equal(actual.conversionMethod, "standard-iana-tzdb");
          }
          // Independent tzdb civil-day counts: UTC has 1440 real minute
          // instants on these dates even though the device zone may skip
          // time. Samoa skips an entire civil day; Lord Howe changes by
          // 30 minutes, including both folds on fall-back.
          for (const [date, zone, valid, nonexistent, ambiguous, count] of [
            ["2023-03-12", "UTC", 1440, 0, 0, 1440],
            ["2011-12-30", "UTC", 1440, 0, 0, 1440],
            ["2011-12-30", "Pacific/Apia", 0, 1440, 0, 0],
            ["2023-10-01", "Australia/Lord_Howe", 1410, 30, 0, 1410],
            ["2023-04-02", "Australia/Lord_Howe", 1440, 0, 30, 1470],
          ]) {
            const actual = enumerateCivilInstants(date, zone);
            const label = date + " " + zone;
            assert.equal(actual.validLocalMinutes, valid, label);
            assert.equal(actual.nonexistentLocalMinutes, nonexistent, label);
            assert.equal(actual.ambiguousLocalMinutes, ambiguous, label);
            assert.equal(actual.invalidLocalMinutes, 0, label);
            assert.equal(actual.samples.length, count, label);
            assert.equal(new Set(actual.samples.map(sample => sample.utcIso)).size, count, label);
          }
        `,
      ], {
        env: { ...process.env, TZ: host },
        encoding: "utf8",
        cwd: process.cwd(),
        timeout: 45_000,
      });
      assert.ifError(run.error);
      assert.equal(run.status, 0, run.stderr || run.stdout);
    });
  }
});

// The civil inputs below were independently back-converted from the exact
// retained Swiss Ephemeris 2.10.03 UT fixture instants with Python zoneinfo
// 2026c. Do not derive input times through production code. This exercises the
// production local-clock -> UTC -> governed angle/house/node path rather than
// invoking the deterministic calculators with already-normalized UT.
const swissCivilInputs = [
  ["bobby-bronx", "1990-09-17", "11:11", "America/New_York"],
  ["nyc-dst-spring", "2024-03-10", "03:30", "America/New_York"],
  ["nyc-dst-fall", "2024-11-03", "01:30", "America/New_York"],
  ["london-summer", "2001-06-21", "12:00", "Europe/London"],
  ["london-winter", "1985-12-21", "23:45", "Europe/London"],
  ["sydney-summer", "1999-01-15", "06:20", "Australia/Sydney"],
  ["sydney-winter", "2010-07-01", "18:05", "Australia/Sydney"],
  ["tokyo", "1975-04-03", "14:32", "Asia/Tokyo"],
  ["san-juan", "1991-04-23", "08:15", "America/Puerto_Rico"],
  ["cape-town", "1968-08-09", "22:40", "Africa/Johannesburg"],
  ["delhi-leap-day", "2000-02-29", "05:45", "Asia/Kolkata"],
  ["kathmandu-quarter-hour-zone", "2020-02-29", "17:12", "Asia/Kathmandu"],
  ["adelaide-half-hour-zone", "1988-10-29", "06:30", "Australia/Adelaide"],
  ["honolulu", "1944-06-06", "04:00", "Pacific/Honolulu"],
  ["anchorage-high-latitude", "2015-09-23", "00:15", "America/Anchorage"],
  ["reykjavik-high-latitude", "1950-03-20", "12:00", "Atlantic/Reykjavik"],
  ["buenos-aires-year-edge", "2008-12-31", "23:59", "America/Argentina/Buenos_Aires"],
  ["nairobi-equatorial", "1993-07-26", "09:00", "Africa/Nairobi"],
  ["apia-date-line", "2012-01-01", "00:10", "Pacific/Apia"],
  ["kiritimati-utc-plus-14", "2026-08-03", "23:28", "Pacific/Kiritimati"],
  ["pago-pago-utc-minus-11", "2026-08-03", "23:28", "Pacific/Pago_Pago"],
  ["berlin-1900", "1900-01-01", "12:00", "Europe/Berlin"],
  ["cairo-1850", "1850-05-15", "09:30", "Africa/Cairo"],
  ["los-angeles-2100", "2099-12-31", "21:45", "America/Los_Angeles"],
] as const;

function delta(a: number, b: number): number {
  const raw = Math.abs(a - b) % 360;
  return Math.min(raw, 360 - raw);
}

const offlineReferences = {
  referenceFetcher: async () => { throw new Error("independent planet reference unavailable in offline regression"); },
  chironReferenceFetcher: async () => { throw new Error("independent Chiron reference unavailable in offline regression"); },
};

test("production angle, equal-house and mean-node evidence reconciles to retained Swiss Ephemeris reference fixtures", async (suite) => {
  assert.equal(swissCivilInputs.length, SWISS_EQUAL_HOUSE_FIXTURES.length);
  assert.equal(swissCivilInputs.length, SWISS_MEAN_NODE_FIXTURES.length);
  for (const [id, birthDate, birthTime, timezone] of swissCivilInputs) {
    await suite.test(id, async () => {
      const angle = SWISS_EQUAL_HOUSE_FIXTURES.find(row => row.id === id);
      const node = SWISS_MEAN_NODE_FIXTURES.find(row => row.id === id);
      assert.ok(angle && node);
      assert.equal(angle.inputTimestamp, node.inputTimestamp);
      const chart = await calculateVerifiedAstrology({
        birthDate, birthTime, timezone,
        latitude: angle.latitude, longitude: angle.longitude,
      }, offlineReferences);
      assert.equal(chart.verification.complete, false);
      assert.equal(chart.sun.sign, null);
      assert.equal(chart.moon.sign, null);
      assert.equal(chart.chiron, undefined);
      if (id === "nyc-dst-fall") {
        // The fixture's known UTC instant cannot disambiguate a user-entered
        // repeated local hour. No placement may be fabricated.
        assert.equal(chart.moon.internalCandidate, undefined);
        assert.equal(chart.rising.internalCandidate, undefined);
        assert.equal(chart.houses, undefined);
        assert.equal(chart.midheaven, undefined);
        assert.equal(chart.northNode, undefined);
        return;
      }
      const expectedUtc = new Date(angle.inputTimestamp).toISOString();
      if (id === "reykjavik-high-latitude") {
        // Some compact ICU tzdb distributions collapse Iceland's historical
        // rules. Independent reference proves this local clock is 13:00Z,
        // never 12:00Z. Detect the actual runtime's capability and require
        // explicit fail-closed on mismatch, not a changed Swiss fixture.
        const wallParts = new Intl.DateTimeFormat("en-GB", {
          timeZone: "Atlantic/Reykjavik", year: "numeric", month: "2-digit",
          day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit",
          hourCycle: "h23",
        }).formatToParts(new Date(expectedUtc));
        const wall = Object.fromEntries(wallParts.map(part => [part.type, part.value]));
        const observed = `${wall.year}-${wall.month}-${wall.day}T${wall.hour}:${wall.minute}:${wall.second}`;
        if (observed !== "1950-03-20T12:00:00") {
          const resolution = resolveCivilTimeStrict(birthDate, birthTime, timezone);
          assert.equal(resolution.status, "invalid");
          assert.equal(resolution.reason, "historical_timezone_data_unavailable");
          assert.deepEqual(resolution.candidates, []);
          const alias = resolveCivilTimeStrict(birthDate, birthTime, "Iceland");
          assert.equal(alias.status, "invalid");
          assert.equal(alias.reason, "historical_timezone_data_unavailable");
          assert.equal(chart.moon.internalCandidate, undefined);
          assert.equal(chart.rising.internalCandidate, undefined);
          assert.equal(chart.houses, undefined);
          assert.equal(chart.northNode, undefined);
          return;
        }
      }
      for (const placement of Object.values(chart.planets ?? {})) {
        assert.equal(placement.internalCandidate?.inputTimestamp, expectedUtc);
        assert.notEqual(placement.verificationStatus, "verified");
      }
      assert.ok(chart.rising.internalCandidate);
      assert.equal(chart.rising.verificationStatus, "verified");
      assert.equal(chart.rising.internalCandidate.inputTimestamp, expectedUtc);
      assert.ok(delta(chart.rising.internalCandidate.longitude, angle.expectedAscendantLongitude) <= 0.01);
      assert.equal(chart.midheaven?.verificationStatus, "verified");
      assert.ok(chart.midheaven && delta(chart.midheaven.longitude, angle.expectedMidheavenLongitude) <= 0.001);
      assert.equal(chart.houseSystem, "equal");
      assert.equal(chart.houses?.length, 12);
      for (const [i, house] of chart.houses!.entries()) {
        assert.equal(house.house, i + 1);
        assert.equal(house.verificationStatus, "verified");
        // Swiss E-house cusps are 30° intervals from its independently
        // recorded Ascendant; wrap is checked via circular distance.
        assert.ok(delta(house.longitude, (angle.expectedAscendantLongitude + 30 * i) % 360) <= 0.01);
      }
      assert.equal(chart.northNode?.verificationStatus, "verified");
      assert.ok(chart.northNode && delta(chart.northNode.longitude, node.expectedNorthNodeLongitude) <= 0.01);
      assert.equal(chart.southNode?.verificationStatus, "verified");
      assert.ok(chart.southNode && delta(chart.southNode.longitude, (node.expectedNorthNodeLongitude + 180) % 360) <= 0.01);
      assert.deepEqual(chart.planetaryHouses, {});
      assert.deepEqual(chart.aspects, []);
    });
  }
});

test("explicit invalid birth times and invalid dates never become a verified noon chart", async () => {
  let referenceCalls = 0;
  const unexpectedReference = async () => {
    referenceCalls++;
    throw new Error("unexpected reference request");
  };
  const base = { birthDate: "2020-02-29", timezone: "Asia/Kathmandu", latitude: 27.7172, longitude: 85.324 };
  for (const input of [
    { ...base, birthTime: "invalid" },
    { ...base, birthTime: "17:2" },
    { ...base, birthTime: "17:12:60" },
    { ...base, birthTime: "24:00" },
    { ...base, birthTime: "17:12", timezone: "" },
    { ...base, birthTime: "17:12", birthDate: "2020-02-30" },
    { birthDate: "2020-02-30" },
  ]) {
    const chart = await calculateVerifiedAstrology(input, {
      referenceFetcher: unexpectedReference, chironReferenceFetcher: unexpectedReference,
    });
    assert.equal(chart.verification.complete, false);
    for (const placement of Object.values(chart.planets ?? {})) {
      assert.equal(placement.internalCandidate, undefined);
      assert.equal(placement.sign, null);
      assert.notEqual(placement.verificationStatus, "verified");
    }
    assert.equal(chart.rising.internalCandidate, undefined);
    assert.equal(chart.houses, undefined);
  }
  // Whitespace is an absent clock; even the retained date-only noon candidate
  // must not initiate a verification attempt.
  const unknown = await calculateVerifiedAstrology({ ...base, birthTime: " " }, {
    referenceFetcher: unexpectedReference, chironReferenceFetcher: unexpectedReference,
  });
  assert.equal(unknown.sun.sign, null);
  assert.equal(unknown.sun.internalCandidate?.inputTimestamp, "2020-02-29T06:15:00.000Z");
  assert.equal(unknown.moon.internalCandidate, undefined);
  assert.equal(unknown.houses, undefined);
  assert.equal(referenceCalls, 0);
});

test("seconds-bearing birth time reaches every candidate without noon substitution", async () => {
  const expectedUtc = "2020-02-29T11:27:37.000Z";
  const seen: string[] = [];
  const unavailableReference = async (_body: unknown, timestamp: string) => {
    seen.push(timestamp);
    throw new Error("offline reference");
  };
  const chart = await calculateVerifiedAstrology({
    birthDate: "2020-02-29", birthTime: "17:12:37", timezone: "Asia/Kathmandu",
    latitude: 27.7172, longitude: 85.324,
  }, { referenceFetcher: unavailableReference, chironReferenceFetcher: offlineReferences.chironReferenceFetcher });
  assert.equal(seen.length, 10);
  assert.ok(seen.every(timestamp => timestamp === expectedUtc));
  assert.equal(chart.rising.internalCandidate?.inputTimestamp, expectedUtc);
  for (const placement of Object.values(chart.planets ?? {})) {
    assert.equal(placement.internalCandidate?.inputTimestamp, expectedUtc);
    assert.equal(placement.sign, null);
  }
});
