import { ATLAS_HOUSES, ATLAS_SIGNS, atlasSignMeaning, type AtlasSign } from "./astrologyAtlas";
import type { ChartPlacementReading } from "./chartPlacementReading";

/** Plain-language roles, not extra calculations or new personality claims. */
const ROLES = {
  sun: "Identity & direction", moon: "Emotional needs", rising: "First impressions & approach",
  mercury: "Thinking & communication", venus: "Affection & values", mars: "Drive & boundaries",
  jupiter: "Growth & opportunity", saturn: "Discipline & limits", uranus: "Freedom & change",
  neptune: "Imagination & ideals", pluto: "Power & transformation",
} as const;
export type CompactBody = keyof typeof ROLES;
export function compactPlacement(body: string, sign: string) {
  if (!Object.hasOwn(ROLES, body) || !ATLAS_SIGNS.includes(sign as AtlasSign)) return null;
  const style = atlasSignMeaning(sign as AtlasSign);
  const meaning: Record<CompactBody, string> = {
    sun: `Express identity through ${style.approach}.`,
    moon: `Explore emotional steadiness through ${style.gift}.`,
    rising: `Meet new situations with ${style.approach}.`,
    mercury: `Approach learning and conversation with ${style.approach}.`,
    venus: `Explore affection and reciprocity through ${style.gift}.`,
    mars: `Channel effort and assert boundaries with ${style.approach}.`,
    jupiter: `Explore growth through ${style.gift}.`,
    saturn: `Build reliable boundaries through ${style.approach}.`,
    uranus: `Explore independence through ${style.gift}.`,
    neptune: `Give imagination a direction through ${style.approach}.`,
    pluto: `Explore renewal through ${style.gift}.`,
  };
  return { role: ROLES[body as CompactBody], approach: style.approach, meaning: meaning[body as CompactBody] };
}

/** The caller provides the existing geometry-qualified, entitlement-filtered reading model.
 * Only admitted, unique rows enter this view; range-stable signs never assert exact houses. */
export function compactPlanetRows(readings: readonly ChartPlacementReading[]) {
  return Object.keys(ROLES).filter(key => key !== "rising").flatMap(key => {
    const matches = readings.filter(row => row.key === key);
    if (matches.length !== 1) return [];
    const row = matches[0];
    const meaning = row.sign && compactPlacement(key, row.sign);
    const verified = row.evidence === "Verified placement · symbolic interpretation";
    const stable = row.evidence === "Stable across full birth-time range · symbolic interpretation";
    if (!meaning || !(verified || stable)) return [];
    const house = verified && Number.isInteger(row.house) && row.house! >= 1 && row.house! <= 12 ? row.house! : null;
    return [{ key, sign: row.sign!, ...meaning, house, houseName: house ? ATLAS_HOUSES[house - 1].name : null,
      evidence: verified ? "Verified source" : "Range-stable" }];
  });
}
