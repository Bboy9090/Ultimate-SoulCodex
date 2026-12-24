import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import * as geoTz from "geo-tz";
import { qualifiedBirthplaceReference } from "../shared/birthplace-reference.ts";
import { resolveGeo } from "../server/geo/index.ts";
import { geocodeNominatim } from "../server/geo/nominatim.ts";
import { geocodeLocation } from "../geocoding.ts";

const createFlow = readFileSync(
  new URL("../client/src/pages/local-first-input-form.tsx", import.meta.url),
  "utf8",
);
const routeSource = readFileSync(
  new URL("../server/routes/location-resolution.ts", import.meta.url),
  "utf8",
);

test("coordinate-derived timezone resolution identifies known birth locations", () => {
  assert.ok(geoTz.find(40.7128, -74.006).includes("America/New_York"));
  assert.ok(geoTz.find(35.6762, 139.6503).includes("Asia/Tokyo"));
  assert.ok(geoTz.find(18.4655, -66.1057).includes("America/Puerto_Rico"));
});

test("create flow never substitutes the current device timezone for a remote birthplace", () => {
  assert.match(createFlow, /\/api\/location\/resolve/);
  assert.match(createFlow, /timezone:\s*""/);
  assert.match(createFlow, /Soul Codex will not substitute your current device timezone/);
  assert.doesNotMatch(createFlow, /nominatim\.openstreetmap\.org/);
  assert.doesNotMatch(createFlow, /browserTimezone/);
  assert.doesNotMatch(createFlow, /timezone:\s*browserTimezone/);
});

test("complete timed chart inputs are explained as verification-ready, not missing", () => {
  assert.match(createFlow, /data-testid="chart-input-readiness"/);
  assert.match(createFlow, /Chart calculation inputs are ready/);
  assert.match(createFlow, /calculate Moon and Rising candidates/);
  assert.match(createFlow, /city reference point is not an exact birth site/);
});

test("location resolution remains minimal-purpose and non-persistent", () => {
  assert.match(routeSource, /resolveGeo\(parsed\.data\.place, \{ qualifiedOnly: true \}\)/);
  assert.match(routeSource, /geoTz\.find\(geo\.lat, geo\.lon\)/);
  assert.match(routeSource, /persistedProfile:\s*false/);
  assert.match(routeSource, /aiGeneration:\s*false/);
  assert.match(routeSource, /birth_location_resolution_only/);
  assert.doesNotMatch(routeSource, /storage\./);
  assert.doesNotMatch(routeSource, /generateBiography|generateDailyGuidance|OpenAI/);
});

test("static geocoding rejects substring collisions and ambiguous qualified cities", () => {
  assert.equal(geocodeLocation("Glasgow, Scotland"), null);
  assert.equal(geocodeLocation("Camden, New Jersey"), null);
  assert.deepEqual(geocodeLocation("Bronx, New York"), {
    lat: "40.8448",
    lon: "-73.8648",
    location: "Bronx, New York",
  });
  assert.equal(geocodeLocation("Los Angeles, California")?.lat, "34.0522");
  assert.equal(geocodeLocation("LA")?.lat, "34.0522");
});

test("qualified city references reject conflicting regions and bare ambiguous names", () => {
  for (const place of ["San Juan, Argentina", "San Juan", "Paris, Texas", "Paris", "Los Angeles, Chile", "Bronx New York, Canada", "Bronx New York, 中国", "Santo Domingo, Ecuador", "Chicago, Wales", "constructor"]) {
    assert.equal(qualifiedBirthplaceReference(place), null, place);
  }
  assert.equal(qualifiedBirthplaceReference("San Juan, Puerto Rico")?.timezone, "America/Puerto_Rico");
  assert.equal(qualifiedBirthplaceReference("Chicago, IL, United States")?.timezone, "America/Chicago");
  assert.equal(qualifiedBirthplaceReference("Bronx, NY, USA")?.lat, "40.8448");
  assert.equal(geocodeLocation("Los Angeles, Chile"), null);
  assert.equal(geocodeLocation("New York, England"), null);
  assert.equal(geocodeLocation("constructor"), null);
});

test("strict server resolution bypasses legacy ambiguous cache and validates provider coordinates", async (t) => {
  const requests: URL[] = [];
  t.mock.method(globalThis, "fetch", async (input: string) => {
    const url = new URL(input);
    requests.push(url);
    const q = url.searchParams.get("q");
    if (q === "London") return Response.json([{ display_name: "London, Ontario, Canada", lat: "42.9849", lon: "-81.2453" }]);
    if (q === "San Juan, Argentina") return Response.json([{ display_name: "San Juan, Argentina", lat: "-31.5375", lon: "-68.5364" }]);
    return Response.json([{ display_name: "Invalid location", lat: "40junk", lon: "190" }]);
  });
  const legacy = await resolveGeo("London");
  assert.equal(legacy?.provider, "static");
  const strict = await resolveGeo("London", { qualifiedOnly: true });
  assert.equal(strict?.normalizedPlace, "London, Ontario, Canada");
  assert.equal(strict?.provider, "nominatim");
  const argentina = await resolveGeo("San Juan, Argentina", { qualifiedOnly: true });
  assert.equal(argentina?.lat, -31.5375);
  assert.equal(argentina?.lon, -68.5364);
  const puertoRico = await resolveGeo("San Juan, Puerto Rico", { qualifiedOnly: true });
  assert.equal(puertoRico?.lat, 18.4655);
  assert.equal(puertoRico?.provider, "static");
  await assert.rejects(geocodeNominatim("Invalid coordinates"), /Invalid coordinates/);
  assert.equal(requests.length, 3);
});
