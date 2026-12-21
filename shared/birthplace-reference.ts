// Explicit, qualified aliases only. City reference points are not birth-site
// coordinates. Never match a substring or infer a country from an unqualified city.
const places = [
  ["New York City, New York, USA", "40.7128", "-74.0060", "America/New_York", ["new york city new york", "new york new york", "new york city ny", "nyc new york"]],
  ["Manhattan, New York, USA", "40.7831", "-73.9712", "America/New_York", ["manhattan new york", "manhattan ny"]],
  ["Bronx, New York, USA", "40.8448", "-73.8648", "America/New_York", ["bronx new york", "bronx ny", "the bronx new york"]],
  ["Brooklyn, New York, USA", "40.6782", "-73.9442", "America/New_York", ["brooklyn new york", "brooklyn ny"]],
  ["Philadelphia, Pennsylvania, USA", "39.9526", "-75.1652", "America/New_York", ["philadelphia pennsylvania"]],
  ["Los Angeles, California, USA", "34.0522", "-118.2437", "America/Los_Angeles", ["los angeles california", "los angeles ca"]],
  ["Chicago, Illinois, USA", "41.8781", "-87.6298", "America/Chicago", ["chicago illinois", "chicago il"]],
  ["Miami, Florida, USA", "25.7617", "-80.1918", "America/New_York", ["miami florida", "miami fl"]],
  ["San Juan, Puerto Rico", "18.4655", "-66.1057", "America/Puerto_Rico", ["san juan puerto rico"]],
  ["La Vega, Dominican Republic", "19.2221", "-70.5296", "America/Santo_Domingo", ["la vega dominican republic"]],
  ["Santo Domingo, Dominican Republic", "18.4861", "-69.9312", "America/Santo_Domingo", ["santo domingo dominican republic"]],
  ["London, United Kingdom", "51.5074", "-0.1278", "Europe/London", ["london united kingdom", "london england", "london uk"]],
  ["Paris, France", "48.8566", "2.3522", "Europe/Paris", ["paris france"]],
  ["Tokyo, Japan", "35.6762", "139.6503", "Asia/Tokyo", ["tokyo japan"]],
] as const;

export function normalizeBirthplace(value: string): string {
  return value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

export interface BirthplaceReference { normalizedPlace: string; lat: string; lng: string; timezone: string }

export function qualifiedBirthplaceReference(value: string): BirthplaceReference | null {
  const query = normalizeBirthplace(value);
  for (const [normalizedPlace, lat, lng, timezone, aliases] of places) {
    const canonical = normalizeBirthplace(normalizedPlace);
    // A country suffix may be omitted only for an explicitly listed alias.
    if (query === canonical || aliases.some(alias =>
      query === alias || (canonical.endsWith(" usa") && (query === alias + " usa" || query === alias + " united states"))
    )) return { normalizedPlace, lat, lng, timezone };
  }
  return null;
}
