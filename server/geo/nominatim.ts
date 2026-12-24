export interface NominatimResult {
  normalizedPlace: string;
  lat: number;
  lon: number;
}

export async function geocodeNominatim(place: string): Promise<NominatimResult> {
  const url = new URL("https://nominatim.openstreetmap.org/search");
  url.searchParams.set("q", place);
  url.searchParams.set("format", "json");
  url.searchParams.set("limit", "1");
  url.searchParams.set("addressdetails", "0");

  const res = await fetch(url.toString(), {
    headers: {
      "User-Agent": "SoulCodex/1.0 (mystical identity app)",
      "Accept": "application/json",
    },
    signal: AbortSignal.timeout(8000),
  });

  if (!res.ok) {
    throw new Error(`Nominatim geocoding error: ${res.status}`);
  }

  const data = await res.json() as Array<{ display_name: string; lat: string; lon: string }>;

  if (!data?.length) {
    throw new Error(`No geocoding results for: ${place}`);
  }

  const first = data[0];
  const lat = typeof first.lat === "string" && first.lat.trim() ? Number(first.lat) : NaN;
  const lon = typeof first.lon === "string" && first.lon.trim() ? Number(first.lon) : NaN;

  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180
    || typeof first.display_name !== "string" || !first.display_name.trim()) {
    throw new Error(`Invalid coordinates from geocoder for: ${place}`);
  }

  return {
    normalizedPlace: first.display_name,
    lat,
    lon,
  };
}
