/** Presentation geometry only. Never use marker positions as chart coordinates. */
export const PLANET_MARKER_MIN_SEPARATION = 68;
export type MarkerPoint = { x: number; y: number };
export type PlanetMarker = { key: string; anchor: MarkerPoint; marker: MarkerPoint; displaced: boolean };

export function planetaryPoint(longitude: number, radius = 132): MarkerPoint {
  const radians = ((longitude - 90) * Math.PI) / 180;
  return { x: 180 + radius * Math.cos(radians), y: 180 + radius * Math.sin(radians) };
}

const distance = (a: MarkerPoint, b: MarkerPoint) => Math.hypot(a.x - b.x, a.y - b.y);
// 21 legal, mutually separated positions within the wheel's outer area. They
// are controls, not longitudes. This also handles a ten-planet conjunction.
const grid = [44, 112, 180, 248, 316].flatMap(x => [44, 112, 180, 248, 316].map(y => ({ x, y })))
  .filter(p => distance(p, { x: 180, y: 180 }) <= 153);
const ring = [132, 69].flatMap(radius => Array.from({ length: 24 }, (_, i) => planetaryPoint(i * 15, radius)));

export function layoutPlanetaryMarkers(placements: ReadonlyArray<{ key: string; longitude: number | null }>): PlanetMarker[] {
  const anchors = placements.flatMap(p => typeof p.longitude === "number" && Number.isFinite(p.longitude) && p.longitude >= 0 && p.longitude < 360
    ? [{ key: p.key, anchor: planetaryPoint(p.longitude) }] : []);
  const place = (gridOnly: boolean): PlanetMarker[] | null => {
    const result: PlanetMarker[] = [];
    for (const { key, anchor } of anchors) {
      const candidates = gridOnly ? grid : [anchor, ...ring, ...grid];
      const marker = [...candidates].sort((a, b) => distance(a, anchor) - distance(b, anchor))
        .find(p => result.every(other => distance(p, other.marker) >= PLANET_MARKER_MIN_SEPARATION - 1e-8));
      if (!marker) return null;
      result.push({ key, anchor, marker, displaced: distance(marker, anchor) > 1e-6 });
    }
    return result;
  };
  // Reserve a full spaced grid if the greedy local ring placement cannot fit.
  // The canonical chart has at most ten planets; never overlap unsupported extras.
  return place(false) ?? place(true) ?? [];
}
