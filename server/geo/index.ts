import { qualifiedBirthplaceReference } from "../../shared/birthplace-reference";
import { geocodeLocation } from "../../geocoding";
import { geocodeNominatim } from "./nominatim";
import { getGeoCached, setGeoCached, type GeoResult } from "./cache";

export type { GeoResult };

export async function resolveGeo(place: string, options: { qualifiedOnly?: boolean } = {}): Promise<GeoResult | null> {
  if (!place) return null;

  // Keep the stricter confirmed-birthplace lane isolated from legacy static aliases.
  const cacheQuery = options.qualifiedOnly ? `qualified-birthplace:${place}` : place;
  const cached = getGeoCached(cacheQuery);
  if (cached) {
    console.log(`[GeoCache] HIT: ${place}`);
    return cached;
  }

  const qualified = qualifiedBirthplaceReference(place);
  const staticResult = qualified
    ? { location: qualified.normalizedPlace, lat: qualified.lat, lon: qualified.lng }
    : options.qualifiedOnly ? null : geocodeLocation(place);
  if (staticResult) {
    const result: GeoResult = {
      normalizedPlace: staticResult.location,
      lat: parseFloat(staticResult.lat),
      lon: parseFloat(staticResult.lon),
      provider: "static",
    };
    setGeoCached(cacheQuery, result);
    console.log(`[GeoCache] MISS → static DB: ${place}`);
    return result;
  }

  try {
    const nominatimResult = await geocodeNominatim(place);
    const result: GeoResult = {
      ...nominatimResult,
      provider: "nominatim",
    };
    setGeoCached(cacheQuery, result);
    console.log(`[GeoCache] MISS → Nominatim: ${place} → (${result.lat}, ${result.lon})`);
    return result;
  } catch (err) {
    console.warn(`[GeoCache] Nominatim fallback failed for "${place}":`, err);
    return null;
  }
}
