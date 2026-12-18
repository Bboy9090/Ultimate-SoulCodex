/** Traditional Human Design permits twelve Personality/Design Sun line pairs.
 * This structural check does not independently verify birth inputs or a chart.
 * Reference: https://jovianarchive.com/pages/understanding-profile-in-human-design
 */
export const HUMAN_DESIGN_PROFILES = ["1/3","1/4","2/4","2/5","3/5","3/6","4/6","4/1","5/1","5/2","6/2","6/3"] as const;
export type HumanDesignProfile = typeof HUMAN_DESIGN_PROFILES[number];
export function isHumanDesignProfile(value: unknown): value is HumanDesignProfile {
  return typeof value === "string" && HUMAN_DESIGN_PROFILES.includes(value as HumanDesignProfile);
}
