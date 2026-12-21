import type { AtlasSign } from "./astrologyAtlas";

export type SharedChartPlacement = { key: string; sign: AtlasSign; house?: number };
export type ChartPlacementMatch = {
  key: string;
  yours: SharedChartPlacement;
  theirs: SharedChartPlacement;
  score: number;
  signal: "same sign" | "same element" | "same mode" | "different sign pattern";
  sameHouse: boolean | null;
};

export type FriendPerspectiveInsight = {
  key: string;
  label: string;
  youExperienceThem: string;
  theyExperienceYou: string;
  strength: string;
  watchPoint: string;
  repair: string;
};

const ELEMENT: Record<AtlasSign, string> = {
  Aries: "fire", Leo: "fire", Sagittarius: "fire",
  Taurus: "earth", Virgo: "earth", Capricorn: "earth",
  Gemini: "air", Libra: "air", Aquarius: "air",
  Cancer: "water", Scorpio: "water", Pisces: "water",
};
const MODE: Record<AtlasSign, string> = {
  Aries: "cardinal", Cancer: "cardinal", Libra: "cardinal", Capricorn: "cardinal",
  Taurus: "fixed", Leo: "fixed", Scorpio: "fixed", Aquarius: "fixed",
  Gemini: "mutable", Virgo: "mutable", Sagittarius: "mutable", Pisces: "mutable",
};
const FRIENDSHIP_KEYS = ["moon", "mercury", "venus", "jupiter"] as const;

const FRIENDSHIP_LABELS: Record<(typeof FRIENDSHIP_KEYS)[number], string> = {
  moon: "Emotional rhythm",
  mercury: "Communication",
  venus: "Affection & values",
  jupiter: "Mutual growth",
};

function comparePlacement(yours: SharedChartPlacement, theirs: SharedChartPlacement): ChartPlacementMatch {
  const signal: ChartPlacementMatch["signal"] = yours.sign === theirs.sign
    ? "same sign"
    : ELEMENT[yours.sign] === ELEMENT[theirs.sign]
      ? "same element"
      : MODE[yours.sign] === MODE[theirs.sign]
        ? "same mode"
        : "different sign pattern";
  const signScore = signal === "same sign" ? 100 : signal === "same element" ? 78 : signal === "same mode" ? 65 : 48;
  const sameHouse = typeof yours.house === "number" && typeof theirs.house === "number"
    ? yours.house === theirs.house
    : null;
  const score = Math.min(100, signScore + (sameHouse ? 8 : 0));
  return { key: yours.key, yours, theirs, score, signal, sameHouse };
}

function average(matches: ChartPlacementMatch[]) {
  return matches.length ? Math.round(matches.reduce((sum, match) => sum + match.score, 0) / matches.length) : null;
}

function signStyle(sign: AtlasSign): string {
  const element = ELEMENT[sign];
  if (element === "fire") return "direct, expressive, fast-moving";
  if (element === "earth") return "practical, steady, evidence-minded";
  if (element === "air") return "verbal, curious, idea-driven";
  return "emotionally perceptive, protective, intuitive";
}

function arena(placement: SharedChartPlacement): string {
  return typeof placement.house === "number" ? `House ${placement.house}` : "an unverified house";
}

function directionalSentence(
  key: string,
  observer: SharedChartPlacement,
  other: SharedChartPlacement,
  reverse = false,
): string {
  const observerStyle = signStyle(observer.sign);
  const otherStyle = signStyle(other.sign);
  const planet = key === "moon"
    ? "emotional reactions"
    : key === "mercury"
      ? "communication"
      : key === "venus"
        ? "care, affection, and values"
        : "growth, encouragement, and possibility";
  const houseContext = (p: SharedChartPlacement) => p.house === undefined ? "" : ` (their natal House ${p.house})`;
  return reverse
    ? `Their ${observer.sign} symbolism suggests a ${observerStyle} approach to ${planet}; your ${other.sign} symbolism suggests a ${otherStyle} approach. Consider how your approach might be received${houseContext(observer)}; their actual experience must come from them.`
    : `Your ${observer.sign} symbolism suggests a ${observerStyle} approach to ${planet}; their ${other.sign} symbolism suggests a ${otherStyle} approach. Consider how their approach might be received${observer.house === undefined ? "" : ` (your natal House ${observer.house})`}; neither chart establishes actual reactions.`;
}

function buildPerspective(match: ChartPlacementMatch): FriendPerspectiveInsight {
  const key = match.key as (typeof FRIENDSHIP_KEYS)[number];
  const sameHouseText = match.sameHouse
    ? "Because the same house is active for both of you, this theme can feel unusually immediate in the same life arena."
    : match.sameHouse === false
      ? "Different houses can make the same symbolic theme land in different parts of life."
      : "House comparison is unavailable; this reflection uses the shared signs only.";

  if (match.signal === "same sign") {
    return {
      key,
      label: FRIENDSHIP_LABELS[key],
      youExperienceThem: `${directionalSentence(key, match.yours, match.theirs)} Their style may feel familiar before they explain it.`,
      theyExperienceYou: `${directionalSentence(key, match.theirs, match.yours, true)} Your reactions can feel readable to them for the same reason.`,
      strength: `Shared ${match.yours.sign} language can create fast recognition. ${sameHouseText}`,
      watchPoint: "Familiarity can become assumption: each person may think the other should automatically understand.",
      repair: "Say the obvious thing anyway. Shared symbolism is not a substitute for direct communication.",
    };
  }

  if (match.signal === "same element") {
    return {
      key,
      label: FRIENDSHIP_LABELS[key],
      youExperienceThem: directionalSentence(key, match.yours, match.theirs),
      theyExperienceYou: directionalSentence(key, match.theirs, match.yours, true),
      strength: `Both signs work through ${ELEMENT[match.yours.sign]} energy, so the basic instinct can feel compatible even when the style differs. ${sameHouseText}`,
      watchPoint: "Because the underlying instinct feels similar, subtle differences can be underestimated until stress exposes them.",
      repair: "Name the difference in style instead of arguing over which approach is 'obviously' right.",
    };
  }

  if (match.signal === "same mode") {
    return {
      key,
      label: FRIENDSHIP_LABELS[key],
      youExperienceThem: directionalSentence(key, match.yours, match.theirs),
      theyExperienceYou: directionalSentence(key, match.theirs, match.yours, true),
      strength: `Both signs share a ${MODE[match.yours.sign]} rhythm, so you may understand each other's pace even when your motives differ. ${sameHouseText}`,
      watchPoint: "Matching pace can still produce friction when both people try to lead, hold ground, or keep changing at the same time.",
      repair: "Agree on the goal first, then let each person use their own route.",
    };
  }

  return {
    key,
    label: FRIENDSHIP_LABELS[key],
    youExperienceThem: directionalSentence(key, match.yours, match.theirs),
    theyExperienceYou: directionalSentence(key, match.theirs, match.yours, true),
    strength: `Contrast can add perspective neither person naturally generates alone. ${sameHouseText}`,
    watchPoint: "Different symbolic instincts may make one person's normal behavior feel confusing or excessive to the other.",
    repair: "Translate before judging: ask what the other person is trying to accomplish, not only why they did it differently.",
  };
}

function buildGuideSummary(friendshipMatches: ChartPlacementMatch[]) {
  if (!friendshipMatches.length) {
    return {
      headline: "Not enough shared chart evidence yet",
      streetTranslation: "Aureon is not filling the blanks just to make the reading sound complete.",
      strength: "Add verified matching placements to deepen the friendship reading.",
      watchPoint: "Do not treat missing data as negative compatibility.",
    };
  }

  const strongest = [...friendshipMatches].sort((a, b) => b.score - a.score)[0];
  const hardest = [...friendshipMatches].sort((a, b) => a.score - b.score)[0];
  const strongestLabel = FRIENDSHIP_LABELS[strongest.key as (typeof FRIENDSHIP_KEYS)[number]];
  const hardestLabel = FRIENDSHIP_LABELS[hardest.key as (typeof FRIENDSHIP_KEYS)[number]];

  return {
    headline: `${strongestLabel} is one symbolic theme to explore`,
    streetTranslation: strongest.score >= 80
      ? `Aureon's read: these placements suggest a possible shared language around ${strongestLabel.toLowerCase()}. The move is not to assume—use it.`
      : `Aureon's read: y'all can work with this, but the friendship gets stronger when the differences are translated instead of guessed at.`,
    strength: `${strongestLabel} currently carries the strongest symbolic resonance in the saved overlap.`,
    watchPoint: hardest.key === strongest.key
      ? "Coverage is still narrow, so one placement should not be asked to explain the whole friendship."
      : `${hardestLabel} has more contrast in the authored symbolic model; ask how each person actually experiences it.`,
  };
}

export type FriendConversationMoment = {
  key: (typeof FRIENDSHIP_KEYS)[number];
  label: string;
  basis: string;
  opening: string;
  question: string;
  followUp: string;
};

/**
 * Optional, evidence-bounded conversation starters for two people comparing
 * their saved charts. This does not infer thoughts, behaviors, real-world
 * compatibility, exact angles, or privately shared history.
 */
function conversationMoments(matches: ChartPlacementMatch[]): FriendConversationMoment[] {
  const questions: Record<(typeof FRIENDSHIP_KEYS)[number], { question: string; followUp: string }> = {
    moon: {
      question: "Think of the last time one of you was overwhelmed. What kind of support actually helped, and what was misunderstood?",
      followUp: "Each person names one specific moment and one support request the other could try next time.",
    },
    mercury: {
      question: "Recall a recent crossed wire. What did each of you think was being said, and what finally clarified it?",
      followUp: "Each person paraphrases the other before offering a different interpretation.",
    },
    venus: {
      question: "How do you each show appreciation? What caring gesture did one person make that the other barely noticed?",
      followUp: "Name one genuine gesture worth repeating; don't assume matching symbols mean identical needs.",
    },
    jupiter: {
      question: "When did this friendship help one of you take a chance, learn something, or see a bigger possibility?",
      followUp: "Pick one shared challenge you would both enjoy, without assigning either person a fixed role.",
    },
  };
  return matches.flatMap((match) => {
    if (!FRIENDSHIP_KEYS.includes(match.key as (typeof FRIENDSHIP_KEYS)[number])) return [];
    const key = match.key as (typeof FRIENDSHIP_KEYS)[number];
    const shared = match.signal === "same sign";
    const opening = shared
      ? `You both have ${match.yours.sign} in this saved placement. Familiar symbols can still lead to different lived experiences.`
      : `Your ${match.yours.sign} and their ${match.theirs.sign} suggest two symbolic styles worth comparing—not a proven conflict.`;
    const basis = `Your ${FRIENDSHIP_LABELS[key]}: ${match.yours.sign}${match.yours.house ? ` · House ${match.yours.house}` : ""}; theirs: ${match.theirs.sign}${match.theirs.house ? ` · House ${match.theirs.house}` : ""}`;
    return [{
      key,
      label: FRIENDSHIP_LABELS[key],
      basis,
      opening,
      question: questions[key].question,
      followUp: questions[key].followUp,
    }];
  });
}

/** Fail closed on conflicting/duplicate body rows. Invalid houses cannot become
 * same-house evidence. Both sides must pass the same symbolic input rules. */
function uniqueComparablePlacements(input: readonly SharedChartPlacement[]): SharedChartPlacement[] {
  const seen = new Map<string, SharedChartPlacement | null>();
  for (const row of input) {
    if (!row || typeof row.key !== "string" || !row.key.trim()) continue;
    if (seen.has(row.key)) { seen.set(row.key, null); continue; }
    if (!Object.hasOwn(ELEMENT, row.sign)) { seen.set(row.key, null); continue; }
    const house = Number.isInteger(row.house) && row.house! >= 1 && row.house! <= 12 ? row.house : undefined;
    seen.set(row.key, {key:row.key,sign:row.sign,...(house === undefined ? {} : {house})});
  }
  return [...seen.values()].filter((row): row is SharedChartPlacement => row !== null);
}

/** Transparent symbolic comparison of only matching chart placements; never calculates degree-based aspects. */
export function compareFriendCharts(yours: SharedChartPlacement[], theirs: SharedChartPlacement[]) {
  yours = uniqueComparablePlacements(yours);
  theirs = uniqueComparablePlacements(theirs);
  const otherByKey = new Map(theirs.map((placement) => [placement.key, placement]));
  const matches = yours.flatMap((placement) => {
    const other = otherByKey.get(placement.key);
    return other ? [comparePlacement(placement, other)] : [];
  });
  const friendshipMatches = matches.filter((match) => FRIENDSHIP_KEYS.includes(match.key as typeof FRIENDSHIP_KEYS[number]));
  return {
    matches,
    overallScore: average(matches),
    friendshipScore: average(friendshipMatches),
    friendshipMatches,
    friendshipPerspectives: friendshipMatches.map(buildPerspective),
    conversationMoments: conversationMoments(friendshipMatches),
    guideSummary: buildGuideSummary(friendshipMatches),
    overallCoverage: { matched: matches.length, available: new Set([...yours, ...theirs].map((placement) => placement.key)).size },
    friendshipCoverage: { matched: friendshipMatches.length, available: FRIENDSHIP_KEYS.length },
  };
}


/** Narrative-first friend reflection. Only caller-selected matched placements
 * contribute (Free/Plus depth remains with the caller). No score or house-based
 * inference is used, and no claim is made about an actual person's behavior.
 */
export const CIRCLE_RELATIONSHIP_MODES = ["friendship", "romantic", "family"] as const;
export type CircleRelationshipMode = typeof CIRCLE_RELATIONSHIP_MODES[number];
export function circleRelationshipStory(matches: readonly ChartPlacementMatch[], mode: CircleRelationshipMode = "friendship") {
  if (!CIRCLE_RELATIONSHIP_MODES.includes(mode)) return null;
  const admitted=FRIENDSHIP_KEYS.flatMap(key=>{
    const rows=matches.filter(m=>m.key===key);
    return rows.length===1 && Object.hasOwn(ELEMENT,rows[0].yours.sign) && Object.hasOwn(ELEMENT,rows[0].theirs.sign) ? [comparePlacement(rows[0].yours,rows[0].theirs)] : [];
  });
  if(!admitted.length)return null;
  const first=admitted[0];
  const shared=admitted.find(m=>m.signal==="same sign"||m.signal==="same element");
  const contrast=admitted.find(m=>m.signal==="different sign pattern"||m.signal==="same mode");
  const styles:Record<AtlasSign,string>={
    Aries:"respond directly and get moving",Taurus:"take time and look for stability",Gemini:"talk through possibilities",Cancer:"look for emotional reassurance",Leo:"express themselves and feel acknowledged",Virgo:"notice details and find a practical solution",Libra:"hear both sides and seek agreement",Scorpio:"look for depth before opening up",Sagittarius:"seek perspective and freedom",Capricorn:"make a plan and establish reliability",Aquarius:"think independently and explore alternatives",Pisces:"make room for feelings and imagination"
  };
  const contexts:Record<typeof FRIENDSHIP_KEYS[number],{topic:string;question:string}>={
    moon:{topic:"when one of you needs support",question:"Ask whether they want help solving the problem, reassurance, or simply someone to listen."},
    mercury:{topic:"when you are talking something through",question:"Before responding, each person explains what they understood the other to mean."},
    venus:{topic:"when you show appreciation",question:"Each of you names one small gesture that genuinely makes you feel appreciated."},
    jupiter:{topic:"when you encourage each other",question:"Choose a shared goal and agree on what encouragement would actually be helpful."},
  };
  const modeContexts: Record<Exclude<CircleRelationshipMode,"friendship">, typeof contexts> = {
    romantic: {
      moon: {topic:"when either partner needs emotional support",question:"Each partner names what helps them feel heard, then asks whether the other wants closeness, space, or practical help."},
      mercury: {topic:"when you disagree about something important",question:"Choose a calm moment to discuss one disagreement. Each partner describes their own need and paraphrases the other before proposing a solution."},
      venus: {topic:"when you express affection and negotiate closeness",question:"Ask what gestures of affection each person welcomes. Agree on one gesture that respects both people's preferences and boundaries."},
      jupiter: {topic:"when you imagine a future together",question:"Each partner names one personal goal and one shared goal; discuss how to support both without assuming a commitment."},
    },
    family: {
      moon: {topic:"when a family member needs reassurance or space",question:"Ask what support would help right now rather than deciding for them. Respect the answer, including a request for space."},
      mercury: {topic:"when family expectations are misunderstood",question:"Name one expectation that was never explicitly agreed upon. Discuss what each person can reasonably offer."},
      venus: {topic:"when care is expressed through everyday responsibilities",question:"Agree on one practical gesture of care and one boundary. Do not treat care as an obligation to give more than you can."},
      jupiter: {topic:"when you support each other's growth across different life stages",question:"Ask what encouragement is wanted instead of imposing a family role or a timeline."},
    },
  };
  const selectedContexts=mode==="friendship"?contexts:modeContexts[mode];
  const pair=(m:ChartPlacementMatch)=>{
    const c=selectedContexts[m.key as keyof typeof contexts];
    return {context:c,yours:styles[m.yours.sign],theirs:styles[m.theirs.sign]};
  };
  const differentSign=admitted.find(m=>m.yours.sign!==m.theirs.sign);
  const anchor=shared??first, a=pair(anchor), friction=contrast??differentSign??anchor, b=pair(friction);
  const difference=differentSign ? pair(differentSign) : null;
  const relationship=mode==="romantic"?"relationship":mode==="family"?"family connection":"friendship";
  return {
    mode,anchorKey:anchor.key,frictionKey:friction.key,
    connection:shared
      ? a.yours === a.theirs
        ? `You may both ${a.yours} ${a.context.topic}.`
        : `You may recognize a shared approach ${a.context.topic}: you might ${a.yours}; they might ${a.theirs}.`
      : `Different strengths may complement the ${relationship} ${a.context.topic}: you might ${a.yours}; they might ${a.theirs}.`,
    difference: difference
      ? `Different symbolic styles ${difference.context.topic}: you may ${difference.yours}; they may ${difference.theirs}.`
      : "The compared signs are the same. Any differences in lived experience still need to be discussed, not inferred.",
    differenceKey:differentSign?.key??null,
    friction:friction.yours.sign!==friction.theirs.sign
      ? `Possible friction ${b.context.topic}: you might ${b.yours}; they might ${b.theirs}. Clarify what each needs.`
      : `Familiarity ${b.context.topic} can turn into assumption. Ask what they need rather than guessing.`,
    action:b.context.question,
    basis:admitted.map(m=>({key:m.key,label:FRIENDSHIP_LABELS[m.key as typeof FRIENDSHIP_KEYS[number]],yours:m.yours.sign,theirs:m.theirs.sign})),
  };
}


/** Calendar rotation of existing symbolic inputs, not a new transit forecast.
 * Caller passes only placements admitted at the current access tier.
 */
export function circleDailyReflection(matches: readonly ChartPlacementMatch[], mode: CircleRelationshipMode, localDate: string) {
  if(!CIRCLE_RELATIONSHIP_MODES.includes(mode)||typeof localDate!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(localDate))return null;
  const ms=Date.parse(localDate+"T00:00:00Z");
  if(!Number.isFinite(ms)||new Date(ms).toISOString().slice(0,10)!==localDate)return null;
  const admitted=FRIENDSHIP_KEYS.flatMap(key=>{
    const rows=matches.filter(row=>row.key===key);
    return rows.length===1&&Object.hasOwn(ELEMENT,rows[0].yours.sign)&&Object.hasOwn(ELEMENT,rows[0].theirs.sign)?rows:[];
  });
  if(!admitted.length)return null;
  const day=ms/86400000;
  const position=((day%(admitted.length*3))+(admitted.length*3))%(admitted.length*3);
  const match=admitted[position%admitted.length];
  const phase=Math.floor(position/admitted.length);
  const story=circleRelationshipStory([match],mode);
  if(!story)return null;
  const prompts:Record<typeof FRIENDSHIP_KEYS[number],readonly [string,string]> = {
    moon:["Recall a time you felt supported by this person. What did they actually do that helped?","If you need support today, describe one specific need rather than expecting the other person to infer it."],
    mercury:["Notice a difference in how you explain things. What question would help you understand their meaning?","Choose one low-stakes topic. Ask a clarifying question before offering your own explanation."],
    venus:["Notice one gesture of care you might overlook because it differs from how you show care.","If you want to offer appreciation, ask what kind of gesture would be welcome rather than assuming."],
    jupiter:["Recall one way this person has encouraged you. What made that encouragement useful?","Name one goal you can support without taking responsibility for the other person's progress."],
  };
  const key=match.key as typeof FRIENDSHIP_KEYS[number];
  return {date:localDate,mode,focus:FRIENDSHIP_LABELS[key],basis:story.basis[0],
    reflection:phase===1?story.friction:story.connection,
    action:phase===0?story.action:prompts[key][phase-1],
    method:"rotating-symbolic-reflection" as const};
}
export function circleLocalDate(now:Date):string {
  if(!Number.isFinite(now.getTime()))return "";
  return String(now.getFullYear()).padStart(4,"0")+"-"+String(now.getMonth()+1).padStart(2,"0")+"-"+String(now.getDate()).padStart(2,"0");
}

/** Compact orbit preview. Caller must pass the same consent- and tier-admitted
 * matches as the detail reading. Sign patterns are not exact aspects or scores. */
export function circleOrbitInsights(matches: readonly ChartPlacementMatch[]) {
  const admitted = FRIENDSHIP_KEYS.flatMap(key => {
    const rows = matches.filter(m => m.key === key);
    return rows.length === 1 && Object.hasOwn(ELEMENT, rows[0].yours.sign) &&
      Object.hasOwn(ELEMENT, rows[0].theirs.sign) ? rows : [];
  });
  if (!admitted.length) return [];
  const shared = admitted.find(m => m.signal === "same sign") ??
    admitted.find(m => m.signal === "same element");
  const contrast = admitted.find(m => m.signal === "different sign pattern" || m.signal === "same mode");
  const anchor = shared ?? admitted[0];
  const basis = (m: ChartPlacementMatch) =>
    FRIENDSHIP_LABELS[m.key as typeof FRIENDSHIP_KEYS[number]] + ": " + m.yours.sign + " / " + m.theirs.sign;
  const practices: Record<typeof FRIENDSHIP_KEYS[number], string> = {
    moon: "Name the kind of support you need.",
    mercury: "Confirm meaning before correcting.",
    venus: "Express appreciation without assuming preferences.",
    jupiter: "Agree on what encouragement is welcome.",
  };
  const items = [
    { key: "signature", label: shared ? "Shared signature" : "Connection basis", text: basis(anchor) },
    { key: "connection", label: "Natural connection", text: shared
      ? shared.signal === "same sign" ? "Shared symbolic style" : "Shared elemental symbolism"
      : "Different symbolic styles to explore" },
    { key: "balance", label: "Balancing influence", text: practices[(contrast ?? anchor).key as typeof FRIENDSHIP_KEYS[number]] },
  ];
  if (contrast) items.splice(2, 0, { key: "contrast", label: "Potential friction", text: basis(contrast) });
  return items;
}
