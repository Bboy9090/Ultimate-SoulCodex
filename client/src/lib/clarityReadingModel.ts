import {personalChartCusps,personalPlanetHouse,governedSupportingPointGeometry} from "./personalChartGeometry";
import { chartPlacementReading, type ChartPlacementReading } from "./chartPlacementReading";
import { ATLAS_SIGNS, ATLAS_HOUSES, atlasSignMeaning, type AtlasSign } from "./astrologyAtlas";
import { calcExpression, calcLifePath, calcSoulUrge } from "@soulcodex/core";
import { admittedStableHumanDesignCore, hasVerifiedHumanDesignTrust } from "./humanDesignTrust";
import { getSynthesisPlacement,reconciledPlacementRecord } from "./placementVerification";
import { inspectLocalNarrativeBinding, type LocalNarrativeBinding } from "./localNarrativeReceipt";
export type ClarityConfidence =
  | "verified"
  | "deterministic"
  | "stable"
  | "supported"
  | "tentative"
  | "unavailable";

export type CalculationCertainty = "verified" | "range-stable" | "deterministic" | "user-stated" | "unverified";
export type EvidenceStatus = "verified-source" | "stable-across-range" | "calculated" | "user-assessed" | "symbolic-only" | "unresolved";
export type InterpretationConfidence = "high" | "moderate" | "low" | "not-applicable";

export interface ClaritySignal {
  id: string;
  label: string;
  value: string;
  confidence: ClarityConfidence;
  source: string;
  calculationCertainty: CalculationCertainty;
  evidenceStatus: EvidenceStatus;
  interpretationConfidence: InterpretationConfidence;
}

export interface ClarityReadingModel {
  title: string;
  /** The current admitted core, independent of saved editorial titles. */
  coreTitle?: string;
  summary: string;
  /** Evidence lineage of the selected saved narrative; never a personality-verification claim. */
  summaryProvenance?: { status: "references-linked" | "not-established"; linkedReferences: number; generatedAt?: string; profileUpdateRelation?: "updated-after-generation" | "no-later-update-recorded"; inputBinding?: LocalNarrativeBinding };
  historicalSummary?: string;
  coreContradiction?: string;
  visiblePattern: string;
  protectiveFunction: string;
  protectiveFunctionAvailable?: boolean;
  gift: string;
  cost: string;
  relationshipImpact: string;
  groundedAction: string;
  signals: ClaritySignal[];
  limitations: string[];
  planetaryReadings?: ChartPlacementReading[];
  diamondBrief?: string;
  diamondConnections?: { kind: "shared theme" | "competing priorities" | "decision reflection"; signalIds: string[]; reflection: string; action?: string; counterexample?: string }[];
  concentrations?: { label: string; explanation: string }[];
  streetTranslation?: string;
  connectionPrompt?: string;
}

export type ClarityReadingAccess = {
  fullNameNumerology: boolean;
  humanDesignCore: boolean;
  interpretationDepth?: boolean;
};

const DEFAULT_READING_ACCESS: ClarityReadingAccess = {
  fullNameNumerology: true,
  humanDesignCore: true,
  interpretationDepth: true,
};

type AnyRecord = Record<string, any>;
const ZODIAC_SIGNS = new Set([
  "Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo",
  "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces",
]);
type ProgressiveSections = Pick<
  ClarityReadingModel,
  "visiblePattern" | "protectiveFunction" | "gift" | "cost" | "relationshipImpact"
>;

type NumberTheme = {
  label: string;
  drive: string;
  pull: string;
  risk: string;
};

const DEFAULT_ACTION =
  "Record one recent decision: what you knew, what you chose, and what happened afterward. Use the result rather than a personality label to decide what to change.";

const FALLBACKS = {
  visiblePattern:
    "Notice the behavior that appears first under pressure. That visible move is useful evidence, but it is not the whole person.",
  protectiveFunction:
    "No protective function is established from the current behavioral evidence. Symbolic systems may suggest reflection prompts, but they do not verify what you are protecting.",
  gift:
    "The gift is not the automatic pattern itself. It is the deliberate skill that remains after fear, performance, and overuse are removed.",
  cost:
    "The cost appears when a once-useful strategy becomes rigid, repetitive, or more important than the present reality.",
  relationshipImpact:
    "In relationships, the work is to make the hidden need speak plainly before another person is forced to interpret the behavior.",
};

export const EXPRESSION_THEMES: Record<number, NumberTheme> = {
  1: { label: "Independence", drive: "self-directed initiation and leadership", pull: "choose the direction and move in your own way", risk: "treating collaboration as interference when autonomy feels threatened" },
  2: { label: "Cooperation", drive: "mediation, partnership, and relational awareness", pull: "build agreement before forcing movement", risk: "over-adjusting to preserve connection" },
  3: { label: "Expression", drive: "creative communication and visible self-expression", pull: "turn experience into something that can be shared", risk: "opening new expressions faster than they can be completed" },
  4: { label: "Structure", drive: "reliability, order, and durable execution", pull: "create a dependable system before expanding", risk: "protecting the structure after the situation has changed" },
  5: { label: "Freedom", drive: "adaptability, experimentation, and movement", pull: "keep enough room to pivot and discover", risk: "mistaking necessary repetition for confinement" },
  6: { label: "Stewardship", drive: "responsibility, care, and practical support", pull: "make the environment more dependable for the people in it", risk: "becoming responsible for work or needs that were never actually assigned" },
  7: { label: "Analysis", drive: "investigation, private mastery, and depth", pull: "understand the underlying pattern before accepting the surface answer", risk: "waiting for a level of certainty the decision cannot provide" },
  8: { label: "Power", drive: "leadership, achievement, and material effectiveness", pull: "turn ability into visible impact and authority", risk: "using output as the main evidence of worth" },
  9: { label: "Contribution", drive: "completion, perspective, and service beyond the self", pull: "connect personal effort to a larger purpose", risk: "overextending because the mission always contains another need" },
  11: { label: "Vision", drive: "inspiration, intuition, and expressive influence", pull: "translate an unusual perception into something others can recognize", risk: "treating intensity or inspiration as proof" },
  22: { label: "Master Building", drive: "large-scale structure and practical vision", pull: "turn an ambitious idea into something durable", risk: "letting the scale of the mission become personally crushing" },
  33: { label: "Teaching", drive: "service, example, and compassionate leadership", pull: "make experience useful to other people", risk: "becoming responsible for everybody else's growth" },
};

export const SOUL_URGE_THEMES: Record<number, NumberTheme> = {
  1: { label: "Autonomy", drive: "inner independence and self-definition", pull: "know that the final choice is genuinely yours", risk: "withdrawing when closeness begins to feel like control" },
  2: { label: "Belonging", drive: "emotional reciprocity and partnership", pull: "feel mutuality rather than carrying connection alone", risk: "silencing a preference to keep the bond calm" },
  3: { label: "Joy", drive: "expression, play, and emotional visibility", pull: "feel free to say, create, and enjoy what is alive", risk: "using stimulation to outrun disappointment or depth" },
  4: { label: "Security", drive: "predictability, loyalty, and grounded order", pull: "know what can be relied on before relaxing into it", risk: "confusing familiarity with safety" },
  5: { label: "Freedom", drive: "experience, movement, and personal latitude", pull: "have enough space to keep becoming rather than feeling trapped", risk: "leaving before a stable commitment has time to deepen" },
  6: { label: "Responsibility", drive: "care, loyalty, and dependable belonging", pull: "make sure important people and commitments are genuinely cared for", risk: "taking ownership of other people's needs until care becomes obligation" },
  7: { label: "Meaning", drive: "privacy, understanding, and inward depth", pull: "have enough quiet to know what you actually believe", risk: "using privacy to avoid being known while still wanting deep connection" },
  8: { label: "Impact", drive: "competence, influence, and earned respect", pull: "know that your effort can materially change the outcome", risk: "equating control of the outcome with emotional security" },
  9: { label: "Compassion", drive: "human concern, release, and contribution", pull: "feel that what matters to you serves something larger than ego", risk: "remaining responsible for people or endings that are no longer yours to carry" },
  11: { label: "Inspiration", drive: "meaning, sensitivity, and intuitive resonance", pull: "feel that inner perception can become something meaningful", risk: "overloading ordinary events with significance" },
  22: { label: "Legacy", drive: "durable contribution and large-scale purpose", pull: "build something that outlasts the immediate moment", risk: "making every decision answer to an enormous future burden" },
  33: { label: "Compassionate Service", drive: "care, teaching, and restorative contribution", pull: "help without abandoning the humanity of the person being helped", risk: "confusing love with responsibility for another person's healing" },
};

export function firstSupportedText(...values: unknown[]): string | undefined {
  return values.find(
    (value) => typeof value === "string" && value.trim().length > 0,
  ) as string | undefined;
}

function sectionText(section: unknown): string | undefined {
  if (typeof section === "string") return section.trim() || undefined;
  if (!section || typeof section !== "object") return undefined;
  const record = section as AnyRecord;
  return firstSupportedText(
    record.summary,
    record.description,
    record.text,
    record.body,
    record.insight,
    record.value,
  );
}

function normalized(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function makeProgressiveSections(summary: string, values: ProgressiveSections) {
  const used = new Set([normalized(summary)]);
  const choose = (value: string, fallback: string) => {
    const key = normalized(value);
    if (!key || used.has(key)) {
      used.add(normalized(fallback));
      return fallback;
    }
    used.add(key);
    return value;
  };

  return {
    visiblePattern: choose(values.visiblePattern, FALLBACKS.visiblePattern),
    protectiveFunction: choose(values.protectiveFunction, FALLBACKS.protectiveFunction),
    gift: choose(values.gift, FALLBACKS.gift),
    cost: choose(values.cost, FALLBACKS.cost),
    relationshipImpact: choose(values.relationshipImpact, FALLBACKS.relationshipImpact),
  };
}

function receiptForSignal(
  confidence: ClarityConfidence,
  source: string,
): Pick<ClaritySignal, "calculationCertainty" | "evidenceStatus" | "interpretationConfidence"> {
  if (confidence === "verified") {
    return {
      calculationCertainty: "verified",
      evidenceStatus: "verified-source",
      interpretationConfidence: "not-applicable",
    };
  }
  if (confidence === "stable") {
    return {
      calculationCertainty: "range-stable",
      evidenceStatus: "stable-across-range",
      interpretationConfidence: "not-applicable",
    };
  }
  if (confidence === "deterministic") {
    return {
      calculationCertainty: "deterministic",
      evidenceStatus: "calculated",
      interpretationConfidence: "not-applicable",
    };
  }
  if (source.toLowerCase().includes("user assessment")) {
    return {
      calculationCertainty: "user-stated",
      evidenceStatus: "user-assessed",
      interpretationConfidence: "moderate",
    };
  }
  if (confidence === "supported") {
    return {
      calculationCertainty: "unverified",
      evidenceStatus: "symbolic-only",
      interpretationConfidence: "low",
    };
  }
  return {
    calculationCertainty: "unverified",
    evidenceStatus: "unresolved",
    interpretationConfidence: "low",
  };
}

function addSignal(
  signals: ClaritySignal[],
  id: string,
  label: string,
  value: unknown,
  confidence: ClarityConfidence,
  source: string,
) {
  if (signals.some((signal) => signal.id === id)) return;
  if (typeof value !== "string" && typeof value !== "number") return;
  const clean = String(value).trim();
  if (clean) signals.push({ id, label, value: clean, confidence, source, ...receiptForSignal(confidence, source) });
}

const SUPPORTED_CORE_NUMBERS = new Set([1, 2, 3, 4, 5, 6, 7, 8, 9, 11, 22, 33]);

function validatedCoreNumber(value: unknown): number | undefined {
  const parsed = Number(value);
  return Number.isInteger(parsed) && SUPPORTED_CORE_NUMBERS.has(parsed) ? parsed : undefined;
}

function evidenceText(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

/** Offset-aware timestamp only. Date.parse by itself silently normalizes invalid
 * dates (for example February 30), so validate the civil fields first. */
function comparableEvidenceInstant(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const parts = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d+)?(?:Z|[+-](\d{2}):(\d{2}))$/.exec(value);
  if (!parts) return undefined;
  const year = Number(parts[1]);
  const month = Number(parts[2]);
  const day = Number(parts[3]);
  const hour = Number(parts[4]);
  const minute = Number(parts[5]);
  const second = Number(parts[6]);
  const offsetHour = parts[7] === undefined ? 0 : Number(parts[7]);
  const offsetMinute = parts[8] === undefined ? 0 : Number(parts[8]);
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const monthDays = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  if (year < 1 || month < 1 || month > 12 || day < 1 || day > monthDays[month - 1]
    || hour > 23 || minute > 59 || second > 59 || offsetHour > 23 || offsetMinute > 59) return undefined;
  const instant = Date.parse(value);
  return Number.isFinite(instant) ? new Date(instant).toISOString() : undefined;
}

function evidenceTimestamp(value: unknown): value is string {
  return evidenceText(value) && !Number.isNaN(Date.parse(value));
}

function verifiedPlacement(value: unknown): AnyRecord | undefined {
  if (!value || typeof value !== "object") return undefined;
  const placement = value as AnyRecord;
  const evidence = placement.provenance ?? placement.evidence;
  const directEvidence = Boolean(
    evidenceText(evidence?.source) &&
    evidenceText(evidence?.engine) &&
    evidenceTimestamp(evidence?.calculatedAt)
  );
  const governedDerivedEvidence = Boolean(
    evidenceText(placement.policyId) &&
    evidenceText(placement.evidenceArtifactId)
  );
  return placement.verificationStatus === "verified" &&
    (placement.evidenceState == null || placement.evidenceState === "verified") &&
    typeof placement.sign === "string" &&
    ZODIAC_SIGNS.has(placement.sign) &&
    (directEvidence || governedDerivedEvidence)
    ? placement
    : undefined;
}

function validHouse(value: unknown): value is number {
  return Number.isInteger(value) && Number(value) >= 1 && Number(value) <= 12;
}



function verifiedHumanDesignCore(value: AnyRecord): boolean {
  return hasVerifiedHumanDesignTrust(value);
}

function appendTheme(base: string, sentence?: string): string {
  if (!sentence) return base;
  return `${base} ${sentence}`;
}

function numerologyTension(expression: number | undefined, soulUrge: number | undefined): string | undefined {
  const expressionTheme = expression ? EXPRESSION_THEMES[expression] : undefined;
  const soulTheme = soulUrge ? SOUL_URGE_THEMES[soulUrge] : undefined;
  if (!expression || !soulUrge || !expressionTheme || !soulTheme) return undefined;

  // Different arithmetic values are not evidence of opposing priorities.
  const contrasts = [
    { outer: [1, 8], inner: [2, 6] }, // self-direction / reciprocity
    { outer: [4, 22], inner: [5] }, // durable structure / latitude
    { outer: [5], inner: [4, 6] }, // experimentation / security
    { outer: [3], inner: [7] }, // visible expression / quiet understanding
    { outer: [7], inner: [3] }, // private analysis / visible expression
  ];
  if (!contrasts.some(pair => pair.outer.includes(expression) && pair.inner.includes(soulUrge))) return undefined;
  return `Compare the wish to ${expressionTheme.pull} with the wish to ${soulTheme.pull}. If both already fit a recent choice, there is no tension to resolve.`;
}

export function buildClarityReadingModel(
  profile: AnyRecord,
  access: ClarityReadingAccess = DEFAULT_READING_ACCESS,
): ClarityReadingModel {
  const astrology = (profile.astrologyData ?? {}) as AnyRecord;
  const verified = (profile.verifiedAstrologyData ?? profile.astrologyData ?? {}) as AnyRecord;
  const numerology = (profile.numerologyData ?? {}) as AnyRecord;
  const humanDesign = (profile.humanDesignData ?? {}) as AnyRecord;
  const interpretationDepth = access.interpretationDepth !== false;
  const savedDepth = interpretationDepth ? (profile.depthInterpretation ?? {}) as AnyRecord : {};
  const inputBinding = interpretationDepth ? inspectLocalNarrativeBinding(profile, savedDepth) : "unbound";
  // A changed or unrecognized receipt cannot authorize historical prose as a current result.
  const historical = inputBinding === "mismatch" || inputBinding === "unsupported";
  const useSavedDepth = interpretationDepth && !historical;
  const archetype = useSavedDepth ? (profile.archetypeData ?? {}) as AnyRecord : {};
  const depth = useSavedDepth ? savedDepth : {};
  const birthDate = typeof profile.birthDate === "string" ? profile.birthDate.slice(0, 10) : null;
  const fullBirthName = access.fullNameNumerology &&
    typeof profile.fullBirthName === "string" &&
    profile.fullBirthName.trim()
    ? profile.fullBirthName.trim()
    : null;
  // Each result has its own source boundary. An unsupported name must never
  // erase a valid birth-date calculation (and vice versa).
  const supportedNumber = (calculate: () => number): number | undefined => {
    try { return validatedCoreNumber(calculate()); }
    catch { return undefined; }
  };
  const lifePath = birthDate ? supportedNumber(() => calcLifePath(birthDate)) : undefined;
  const expression = fullBirthName ? supportedNumber(() => calcExpression(fullBirthName)) : undefined;
  const soulUrge = fullBirthName ? supportedNumber(() => calcSoulUrge(fullBirthName)) : undefined;
  const expressionTheme = expression ? EXPRESSION_THEMES[expression] : undefined;
  const soulTheme = soulUrge ? SOUL_URGE_THEMES[soulUrge] : undefined;

  const freeIdentityParts = [
    getSynthesisPlacement(reconciledPlacementRecord(verified,"sun"))?.sign ? `${getSynthesisPlacement(reconciledPlacementRecord(verified,"sun"))?.sign} Sun` : null,
    getSynthesisPlacement(reconciledPlacementRecord(verified,"moon"))?.sign ? `${getSynthesisPlacement(reconciledPlacementRecord(verified,"moon"))?.sign} Moon` : null,
    getSynthesisPlacement(reconciledPlacementRecord(verified,"rising"))?.sign ? `${getSynthesisPlacement(reconciledPlacementRecord(verified,"rising"))?.sign} Rising` : null,
    lifePath ? `Life Path ${lifePath}` : null,
  ].filter((value): value is string => Boolean(value));

  const freeTitle = freeIdentityParts.length
    ? freeIdentityParts.slice(0, 3).join(" · ")
    : "Your supported core pattern";
  const freeSummary = freeIdentityParts.length
    ? `Your Free clarity draws on ${freeIdentityParts.join(", ")}. ${lifePath && EXPRESSION_THEMES[lifePath] ? `In numerology, Life Path ${lifePath} symbolizes ${EXPRESSION_THEMES[lifePath].drive}; this is a reflection theme, not a measured personality trait.` : "These are symbolic reflection anchors, not a fixed personality verdict."}`
    : "Start with the pattern you can actually recognize in your life. Keep what fits; discard what does not.";

  const title = useSavedDepth
    ? firstSupportedText(
        depth.title,
        depth.claritySummary?.title,
        archetype.title,
        archetype.name,
      ) ?? freeTitle
    : freeTitle;

  // An admitted chart must not silently replace the deeper editorial summary
  // the current entitlement is allowed to show. Free never reads cached Plus prose.
  const directSavedSummary = interpretationDepth ? firstSupportedText(savedDepth.summary) : undefined;
  const structuredSavedSummary = interpretationDepth ? sectionText(savedDepth.claritySummary) : undefined;
  const savedSummary = directSavedSummary ?? structuredSavedSummary;
  const authoredDepthSummary = historical ? undefined : savedSummary;
  // Only the structured layer can attest its own evidence IDs. An unrelated
  // evidence array cannot validate a legacy plain-text summary. A reference
  // means traceability, not scientific proof of the interpretation.
  const structuredLayer = !directSavedSummary && structuredSavedSummary && savedDepth.claritySummary && typeof savedDepth.claritySummary === "object"
    ? savedDepth.claritySummary as AnyRecord : null;
  const referencedIds = Array.isArray(structuredLayer?.evidenceIds)
    ? [...new Set(structuredLayer.evidenceIds.filter((id: unknown): id is string => typeof id === "string" && id.trim().length > 0))]
    : [];
  const evidenceIdCounts = new Map<string, number>();
  for (const entry of Array.isArray(savedDepth.evidence) ? savedDepth.evidence : []) {
    if (!entry || typeof entry.id !== "string" || !entry.id.trim()) continue;
    evidenceIdCounts.set(entry.id, (evidenceIdCounts.get(entry.id) ?? 0) + 1);
  }
  // A duplicated receipt ID is ambiguous; set membership alone must not
  // promote it to an unambiguous source trail.
  const provenanceLinked = Boolean(
    structuredLayer && ["observed", "derived", "inferred"].includes(structuredLayer.claimKind) &&
    referencedIds.length > 0 && referencedIds.every(id => evidenceIdCounts.get(id) === 1)
  );
  const summaryGeneratedAt = savedSummary ? comparableEvidenceInstant(savedDepth.generatedAt) : undefined;
  const profileUpdatedAt = comparableEvidenceInstant(profile.updatedAt);
  // An edit after generation warrants review, not a claim the interpretation
  // is wrong. The absence of a later edit cannot certify source currency.
  const profileUpdateRelation = summaryGeneratedAt && profileUpdatedAt
    ? Date.parse(profileUpdatedAt) > Date.parse(summaryGeneratedAt)
      ? "updated-after-generation" as const
      : "no-later-update-recorded" as const
    : undefined;
  const summaryProvenance: ClarityReadingModel["summaryProvenance"] = savedSummary
    ? {
        status: provenanceLinked ? "references-linked" : "not-established",
        linkedReferences: provenanceLinked ? referencedIds.length : 0,
        ...(summaryGeneratedAt ? { generatedAt: summaryGeneratedAt } : {}),
        ...(profileUpdateRelation ? { profileUpdateRelation } : {}),
        ...(inputBinding !== "unbound" ? { inputBinding } : {}),
      }
    : undefined;
  let summary = useSavedDepth
    ? authoredDepthSummary ?? firstSupportedText(profile.biography, archetype.description) ?? freeSummary
    : freeSummary;

  const depthEvidence = Array.isArray(depth.evidence) ? depth.evidence as AnyRecord[] : [];
  const protectiveEvidenceIds = Array.isArray(depth.protectiveFunction?.evidenceIds)
    ? depth.protectiveFunction.evidenceIds.filter((value: unknown): value is string => typeof value === "string")
    : [];
  const behavioralEvidenceIds = new Set(
    depthEvidence
      .filter((entry) =>
        entry &&
        typeof entry === "object" &&
        ["user-stated", "mirror", "tracker"].includes(String(entry.system))
      )
      .map((entry) => String(entry.id ?? ""))
      .filter(Boolean),
  );
  const protectiveBehavioralSupport =
    ["observed", "inferred", "derived"].includes(depth.protectiveFunction?.claimKind) &&
    protectiveEvidenceIds.some((id: string) => behavioralEvidenceIds.has(id));

  const admittedCusps = personalChartCusps(verified);
  const planetaryReadings = ["sun", "moon", "mercury", "venus", "mars", "jupiter", "saturn", "uranus", "neptune", "pluto"].flatMap((body) => {
    const placement = getSynthesisPlacement(reconciledPlacementRecord(verified,body));
    if (!placement) return [];
    const house = personalPlanetHouse(verified,body,admittedCusps);
    const reading = chartPlacementReading(body, placement.sign, house,
      placement.evidenceState === "verified" ? "Verified placement · symbolic interpretation" : "Stable across full birth-time range · symbolic interpretation", interpretationDepth);
    return reading ? [reading] : [];
  });
  const identityReading = planetaryReadings.find((row) => row.key === "sun") ?? planetaryReadings[0];
  const emotionalReading = planetaryReadings.find((row) => row.key === "moon");
  const connectionReading = planetaryReadings.find((row) => row.key === "venus") ?? planetaryReadings.find((row) => row.key === "mercury");

  if (identityReading && !authoredDepthSummary) {
    summary = `Your reading follows ${identityReading.title}${emotionalReading && emotionalReading.key !== identityReading.key ? ` alongside ${emotionalReading.title}` : ""}. Each placement below connects its planetary function, zodiac style, and supported life area to a practice you can test. These symbolic themes describe possibilities, not facts about your behavior.`;
  }

  const lifePathTheme = lifePath ? EXPRESSION_THEMES[lifePath] : undefined;
  const baseVisible = firstSupportedText(
    sectionText(depth.visiblePattern),
    sectionText(depth.behavior),
    sectionText(depth.behaviorPattern),
    archetype.strengths?.[0],
    archetype.gifts?.[0],
  ) ?? identityReading?.meaning ?? (lifePathTheme ? `In the Life Path ${lifePath} tradition, the central themes are ${lifePathTheme.drive}. Check whether a recent choice shows a pull to ${lifePathTheme.pull}; the number does not establish your behavior.` : FALLBACKS.visiblePattern);
  const baseProtective = protectiveBehavioralSupport
    ? firstSupportedText(sectionText(depth.protectiveFunction)) ?? FALLBACKS.protectiveFunction
    : FALLBACKS.protectiveFunction;
  const baseGift = firstSupportedText(
    sectionText(depth.gift),
    sectionText(depth.healthyExpression),
    archetype.gifts?.[0],
    archetype.strengths?.[0],
  ) ?? identityReading?.gift ?? (lifePathTheme ? `Life Path ${lifePath} frames ${lifePathTheme.drive} as potential strengths. Their value depends on how you choose to apply them, not the label.` : FALLBACKS.gift);
  const baseCost = firstSupportedText(
    sectionText(depth.cost),
    sectionText(depth.shadow),
    archetype.shadows?.[0],
    archetype.growthAreas?.[0],
  ) ?? (emotionalReading ?? identityReading)?.tension ?? (lifePathTheme ? `A Life Path ${lifePath} reflection asks about the risk of ${lifePathTheme.risk}. This is a possible tradeoff, not an inferred fact about you.` : FALLBACKS.cost);
  const baseRelationship = firstSupportedText(
    sectionText(depth.relationshipImpact),
    sectionText(depth.relationships),
    sectionText(archetype.relationshipImpact),
  ) ?? connectionReading?.meaning ?? (lifePathTheme ? `In relationships, consider whether the Life Path ${lifePath} theme of ${lifePathTheme.drive} leaves room for each person\u0027s separate needs and limits. Ask rather than assume.` : FALLBACKS.relationshipImpact);

  const progressive = makeProgressiveSections(summary, {
    visiblePattern: appendTheme(
      baseVisible,
      expression && expressionTheme
        ? `Expression ${expression} points toward ${expressionTheme.drive}. Notice whether ownership sharpens your focus when the outcome matters.`
        : undefined,
    ),
    protectiveFunction: baseProtective,
    gift: appendTheme(
      baseGift,
      expression && expressionTheme
        ? `Expression ${expression} is strongest when ${expressionTheme.drive} become chosen skills instead of ${expressionTheme.risk}.`
        : undefined,
    ),
    cost: appendTheme(
      baseCost,
      expressionTheme || soulTheme
        ? `Watch for the tradeoff: ${[expressionTheme?.risk, soulTheme?.risk].filter(Boolean).join("; ")}.`
        : undefined,
    ),
    relationshipImpact: appendTheme(
      baseRelationship,
      expression && soulUrge && expressionTheme && soulTheme
        ? `One side may pull you to ${expressionTheme.pull}; another to ${soulTheme.pull}. Relationships make it easier to see which pull you are choosing and which one has become an unspoken demand.`
        : soulUrge && soulTheme
          ? `Soul Urge ${soulUrge} points toward ${soulTheme.drive}. In relationships, watch for ${soulTheme.risk}.`
          : undefined,
    ),
  });

  const signals: ClaritySignal[] = [];
  const addAstrologySignal = (key: "sun" | "moon" | "rising", label: string) => {
    const placement = getSynthesisPlacement(reconciledPlacementRecord(verified,key));
    if (!placement) return;
    addSignal(
      signals,
      key,
      label,
      placement.sign,
      placement.evidenceState === "verified" ? "verified" : "stable",
      placement.evidenceState === "verified"
        ? "independent astronomy"
        : "full-day minute-range astronomy",
    );
  };
  addAstrologySignal("sun", "Sun");
  addAstrologySignal("moon", "Moon");
  addAstrologySignal("rising", "Rising");
  addSignal(signals, "life-path", "Life Path", lifePath, "deterministic", "birth-date calculation");
  addSignal(signals, "expression", "Expression", expression, "deterministic", "name calculation");
  addSignal(signals, "soul-urge", "Soul Urge", soulUrge, "deterministic", "name-vowel calculation");
  const equalHousesVerified = admittedCusps.length === 12;
  const midheaven = governedSupportingPointGeometry(verified,"midheaven",admittedCusps);
  if (midheaven && midheaven.longitude !== null) {
    addSignal(signals, "midheaven", "Midheaven", midheaven.sign, "verified", "verified Equal House geometry");
  }
  if (equalHousesVerified) {
    addSignal(signals, "houses", "House system", "12 verified Equal House cusps", "verified", "ASTRO-EQUAL-HOUSE-v1");
  }
  for (const body of ["sun", "moon", "mercury", "venus", "mars", "jupiter", "saturn", "uranus", "neptune", "pluto"]) {
    const placement = verifiedPlacement(reconciledPlacementRecord(verified,body));
    const house = personalPlanetHouse(verified,body,admittedCusps);
    if (equalHousesVerified && placement && validHouse(house)) {
      addSignal(signals, `placement-${body}`, body.charAt(0).toUpperCase() + body.slice(1), `${placement.sign} · House ${house}`, "verified", "verified natal placement and house assignment");
    }
  }
  for (const [key,id,label,source] of [
    ["northNode","north-node","Mean North Node","verified mean-node contract"],
    ["southNode","south-node","Mean South Node","verified mean-node contract"],
    ["chiron","chiron","Chiron","live JPL qualified against Swiss Ephemeris"],
  ] as const) {
    const point=governedSupportingPointGeometry(verified,key,admittedCusps);
    if(point && point.house!==null) addSignal(signals,id,label,`${point.sign} · House ${point.house}`,"verified",source);
  }
  if (access.humanDesignCore && verifiedHumanDesignCore(humanDesign)) {
    addSignal(signals, "hd-type", "Human Design type", humanDesign.type, "verified", "HUMAN-DESIGN-CORE-v1");
    addSignal(signals, "hd-strategy", "Strategy", humanDesign.strategy, "verified", "HUMAN-DESIGN-CORE-v1");
    addSignal(signals, "hd-authority", "Authority", humanDesign.authority, "verified", "HUMAN-DESIGN-CORE-v1");
    addSignal(signals, "hd-profile", "Profile", humanDesign.profile, "verified", "HUMAN-DESIGN-CORE-v1");
  } else if (access.humanDesignCore && humanDesign.status === "range_analyzed" && humanDesign.components) {
    const core = admittedStableHumanDesignCore(humanDesign);
    addSignal(signals, "hd-type", "Human Design type", core.type, "stable", "full-day Human Design range analysis");
    addSignal(signals, "hd-strategy", "Strategy", core.strategy, "stable", "full-day Human Design range analysis");
    addSignal(signals, "hd-authority", "Authority", core.authority, "stable", "full-day Human Design range analysis");
    addSignal(signals, "hd-profile", "Profile", core.profile, "stable", "full-day Human Design range analysis");
  }
  // Assessment-only fields are not inputs to the birth-derived reading.

  const limitations = [
    "Symbolic overlap is supporting context, not independent proof.",
    "Only governed core numerology values (1-9, 11, 22, 33) are admitted as deterministic signals; malformed or unsupported values are excluded.",
    "Date numerology is recomputed from birth date; name numerology is recomputed only from the explicit full birth name. Stored numbers alone are not authority; their meanings remain symbolic interpretation.",
    "Unknown birth time may contribute only placements proven stable across the complete supported range. Conditional branches never become main-reading facts.",
    "Verified or full-range-stable geometry/Human Design components can support reflection with their provenance intact; their psychological meanings remain symbolic rather than scientific diagnoses.",
    "Lived experience is the final correction layer.",
  ];
  if (!signals.some((signal) => signal.confidence === "verified" || signal.confidence === "stable")) {
    limitations.unshift("No independently verified or full-range-stable astronomical signal is available in this reading model.");
  }

  // Build a concise shared reflection from admitted signals only, never cached prose.
  const sunSignal = signals.find(row => row.id === "sun");
  const moonSignal = signals.find(row => row.id === "moon");
  const risingSignal = signals.find(row => row.id === "rising");
  const styleFor = (value: string | undefined) => value && ATLAS_SIGNS.includes(value as AtlasSign)
    ? atlasSignMeaning(value as AtlasSign) : undefined;
  const sunStyle = styleFor(sunSignal?.value);
  const moonStyle = styleFor(moonSignal?.value);
  const risingStyle = styleFor(risingSignal?.value);
  const briefParts: string[] = [];
  const diamondConnections: NonNullable<ClarityReadingModel["diamondConnections"]> = [];
  if (sunStyle && moonStyle && sunSignal?.value === moonSignal?.value) {
    briefParts.push(`One pattern to explore: your identity and emotional life share an emphasis on ${sunStyle.approach}.`);
  } else {
    if (sunStyle) briefParts.push(`Consider how ${sunStyle.approach} shapes the way you approach everyday problems.`);
    if (moonStyle) briefParts.push(`In your emotional life, explore ${moonStyle.approach}.`);
  }
  if (risingStyle) briefParts.push(`When entering unfamiliar situations, explore the role of ${risingStyle.approach}.`);
  const primaryStyle = sunStyle ?? moonStyle ?? risingStyle;
  const hdType = signals.find(row => row.id === "hd-type")?.value;
  const hdPrompts: Record<string, string> = {
    Reflector: "compare how your decisions feel across different settings and over time",
    Generator: "notice which commitments remain engaging after the initial enthusiasm",
    "Manifesting Generator": "test whether changing course improves the result or simply adds unfinished work",
    Manifestor: "consider how informing others before acting changes coordination",
    Projector: "notice where your guidance is welcomed rather than assuming it is needed",
  };
  const hdPrompt = hdType && Object.hasOwn(hdPrompts, hdType) ? hdPrompts[hdType] : undefined;
  const hdAuthority = signals.find(row => row.id === "hd-authority")?.value.trim().toLowerCase();
  const hdProfile = signals.find(row => row.id === "hd-profile")?.value.trim();
  const authorityPrompts: Record<string, string> = {
    "emotional authority": "revisit an important non-urgent choice after the initial emotional intensity changes",
    "sacral authority": "compare your immediate interest in a concrete option with your capacity to follow through",
    "splenic authority": "notice your first impression, then check it against observable risks and facts",
    "ego authority": "name what you genuinely want and what you can realistically promise",
    "self-projected authority": "say the options aloud and listen for which reflects your stated values",
    "mental authority": "discuss the options with a trusted sounding board without handing them the decision",
    "lunar authority": "revisit a non-urgent decision across different days and environments before committing",
  };
  const profilePrompts: Record<string, string> = {
    "1": "building a reliable foundation through investigation",
    "2": "making room for private practice and natural strengths",
    "3": "learning through reversible experiments and corrections",
    "4": "developing opportunities through trusted relationships",
    "5": "offering practical solutions while clarifying expectations",
    "6": "turning experience into perspective without demanding perfection",
  };
  const authorityPrompt = hdAuthority && Object.hasOwn(authorityPrompts, hdAuthority) ? authorityPrompts[hdAuthority] : undefined;
  const lines = hdProfile && /^[1-6]\/[1-6]$/.test(hdProfile) ? hdProfile.split("/") : [];
  const profilePrompt = lines.length === 2 ? `${profilePrompts[lines[0]]} alongside ${profilePrompts[lines[1]]}` : undefined;
  // Explicit editorial bridges between distinct admitted systems. Agreement here
  // describes the meanings assigned by traditions, never independent validation.
  const bridgeRules: { signs: AtlasSign[]; numbers: number[]; reflection: string; action: string; kind?: "competing priorities" }[] = [
    { signs: ["Virgo", "Capricorn"], numbers: [4, 22], reflection: "Making a useful result dependable can be a strength. The tradeoff is maintaining a system after its purpose has changed.", action: "Choose one deliverable, define a useful stopping point, and review whether further refinement changes the outcome." },
    { signs: ["Virgo", "Cancer", "Pisces"], numbers: [6, 9, 33], reflection: "Your potential gift is making help useful rather than limitless. Notice when someone else's unfinished needs start determining your workload.", action: "Choose one act of help, ask whether it is wanted, agree on its limit, and stop when that agreement is fulfilled." },
    { signs: ["Aries", "Leo"], numbers: [1, 8], reflection: "Initiative and personal agency meet in taking responsibility for a visible result. The tradeoff is letting recognition or control replace the purpose of the work.", action: "Choose one decision you own, ask who else is affected, and measure the result rather than the recognition." },
    { signs: ["Gemini", "Sagittarius", "Aquarius"], numbers: [3, 5], reflection: "Exploration and expressive freedom meet in discovering alternatives worth communicating. The tradeoff is opening more possibilities than you can test or finish.", action: "Select one promising idea, test it on a small scale, and decide what to finish before opening another." },
    { kind: "competing priorities", signs: ["Taurus", "Capricorn"], numbers: [5], reflection: "Stability and freedom suggest competing priorities: keeping what works while leaving room to change. Neither theme establishes which one you actually prefer.", action: "Protect one existing commitment and make one reversible change within it; review what the experiment improves." },
    { kind: "competing priorities", signs: ["Libra", "Cancer"], numbers: [1], reflection: "Connection and self-direction suggest a practical tension between making your own choice and accounting for someone else's needs.", action: "State your own preference and ask for the other person's preference before negotiating a clear agreement." },
  ];
  const admittedAstrology = [sunSignal, moonSignal, risingSignal].filter((row): row is ClaritySignal => Boolean(row));
  const bridges = lifePathTheme ? bridgeRules.flatMap(rule => {
    const matched = admittedAstrology.find(row => rule.signs.includes(row.value as AtlasSign));
    return matched && lifePath && rule.numbers.includes(lifePath) ? [{ ...rule, matched }] : [];
  }) : [];
  const bridge = bridges[0];
  if (bridge) {
    briefParts.push(bridge.reflection);
    for (const item of bridges) diamondConnections.push({
      kind: item.kind ?? "shared theme",
      signalIds: [item.matched.id, "life-path"],
      reflection: item.reflection,
      action: item.action,
      counterexample: item.kind === "competing priorities" ? "If both priorities already work together in a recent decision, do not treat them as a conflict." : "If a recent example does not show this shared theme, keep the underlying calculations and discard the interpretation.",
    });
  } else {
    if (lifePathTheme) briefParts.push(`Consider how to put ${lifePathTheme.drive} to work without ${lifePathTheme.risk}.`);
    if (primaryStyle) briefParts.push(`A possible strength is ${primaryStyle.gift}; the tradeoff is that ${primaryStyle.tension}.`);
  }
  // Name-derived bridges are opt-in by the existing access contract and
  // require both separately calculated number results plus a matching sign.
  // Do not turn a numerical difference alone into a psychological conflict.
  const nameBridges: { signs: AtlasSign[]; expressions: number[]; urges: number[]; reflection: string; action: string; counterexample: string }[] = [
    { signs: ["Aries","Leo"], expressions: [1,8], urges: [2,6], reflection: "Leadership and reciprocity are different jobs: taking responsibility for a decision does not require taking responsibility for everyone else's response.", action: "For one shared decision, name the part you own, invite the other person's preference, and agree on who will do what.", counterexample: "If initiative and mutual care already coexist in the situation, do not manufacture a conflict." },
    { signs: ["Taurus","Capricorn"], expressions: [3,5], urges: [1,5], reflection: "Dependability, creative movement and autonomy can coexist when a commitment has a clear boundary and room for a reversible experiment.", action: "Keep one promised outcome fixed while testing a different method; review whether it actually helps.", counterexample: "If the existing method is reliable and you do not want a change, there is no need to force novelty." },
    { signs: ["Virgo","Cancer"], expressions: [6,9,33], urges: [2,6], reflection: "Practical care and reciprocity suggest a useful question: is the help actually requested, and are both people able to state their limits?", action: "Ask what support is wanted, state what you can provide, and let the other person decide whether that meets their need.", counterexample: "A recent example of requested, sustainable help is evidence against assuming that care has become overextension." },
  ];
  if(expression&&soulUrge){
    for(const rule of nameBridges){
      const matched=admittedAstrology.find(row=>rule.signs.includes(row.value as AtlasSign));
      if(!matched||!rule.expressions.includes(expression)||!rule.urges.includes(soulUrge))continue;
      diamondConnections.push({kind:"decision reflection",signalIds:[matched.id,"expression","soul-urge"],reflection:rule.reflection,action:rule.action,counterexample:rule.counterexample});
    }
  }
  // The authority signal has already passed the existing admission gate.
  // Combine its decision theme with a specific admitted context, not a type guess.
  const decisionBridges: { authority: string; signs: AtlasSign[]; numbers: number[]; reflection: string; action: string }[] = [
    { authority: "lunar authority", signs: ["Virgo", "Capricorn"], numbers: [6, 9, 33], reflection: "Useful help does not require an immediate promise. For important non-urgent commitments, allow time to reconsider.", action: "For one non-urgent request, state when you will answer, review your available time in two different settings, and agree only to a manageable commitment." },
    { authority: "emotional authority", signs: ["Aries", "Leo"], numbers: [1, 8], reflection: "Initiative and reconsideration suggest two useful approaches: begin a reversible step now, but revisit a consequential commitment after the initial intensity changes.", action: "Separate one reversible next step from a consequential commitment; check the latter again when you feel settled and compare the facts." },
    { authority: "sacral authority", signs: ["Gemini", "Sagittarius", "Aquarius"], numbers: [3, 5], reflection: "Exploration and sustained engagement meet in testing which interesting possibilities deserve continued effort rather than treating every new option as a commitment.", action: "Try one small experiment, check your available capacity and actual interest afterward, then decide whether to continue." },
    { authority: "mental authority", signs: ["Virgo", "Scorpio"], numbers: [4, 7], reflection: "Investigation and a sounding board can complement each other: private analysis can prepare a conversation that exposes assumptions without transferring responsibility for the decision.", action: "Write one assumption and one question, discuss them with a trusted person, then check the evidence yourself." },
  ];
  const decisionBridge = authorityPrompt ? decisionBridges.flatMap(rule => {
    if (rule.authority !== hdAuthority) return [];
    const placement = admittedAstrology.find(row => rule.signs.includes(row.value as AtlasSign));
    const numberMatched = Boolean(lifePathTheme && lifePath && rule.numbers.includes(lifePath));
    if (!placement && !numberMatched) return [];
    return [{ ...rule, signalIds: [...(placement ? [placement.id] : []), ...(numberMatched ? ["life-path"] : []), "hd-authority"] }];
  })[0] : undefined;
  if (decisionBridge) {
    briefParts.push(decisionBridge.reflection);
    diamondConnections.push({ kind: "decision reflection", signalIds: decisionBridge.signalIds, reflection: decisionBridge.reflection, action: decisionBridge.action, counterexample: "If this optional timing practice adds delay without improving a low-stakes decision, use your ordinary decision process instead." });
  } else if (authorityPrompt || hdPrompt) {
    briefParts.push(`For decisions, ${authorityPrompt ?? hdPrompt}.`);
  }
  if (profilePrompt) briefParts.push(`For personal growth, consider ${profilePrompt}.`);
  const concentrations: { label: string; explanation: string }[] = [];
  for (const sign of ATLAS_SIGNS) {
    const group = planetaryReadings.filter(row => row.sign === sign);
    if (group.length < 2) continue;
    concentrations.push({ label: `${sign} concentration`, explanation: `${group.map(row => row.key).join(", ")} share the symbolic style of ${atlasSignMeaning(sign).approach}. Their planetary roles remain distinct; this count is not a strength score or a degree-based stellium claim.` });
  }
  for (let house = 1; house <= 12; house++) {
    const group = planetaryReadings.filter(row => row.house === house);
    if (group.length < 2) continue;
    concentrations.push({ label: `House ${house} concentration`, explanation: `${group.map(row => row.key).join(", ")} share a symbolic life area: ${ATLAS_HOUSES[house - 1].domain}.` });
  }
  const connectionStyle = styleFor(planetaryReadings.find(row => row.key === "venus")?.sign) ?? moonStyle;
  const connectionPrompt = connectionStyle ? `In close relationships, try expressing a need through ${connectionStyle.approach}. Ask whether the other person experiences that as helpful; the chart cannot tell you their answer.` : lifePathTheme ? `Discuss how ${lifePathTheme.drive} fits alongside each person's own needs and limits.` : undefined;
  const streetTranslation = primaryStyle ? `Keep the useful part: ${primaryStyle.gift}. In practice, ${primaryStyle.practice}.` : lifePathTheme ? `Put ${lifePathTheme.drive} into one action you can finish, rather than treating a number as an obligation.` : undefined;
  // One optional, observable practice even when only the Rising sign or an
  // individually admitted HD authority is available. Never infer absent inputs.
  const lifePathActions: Record<number,string> = {
    1: "Choose one independent next step and ask who else is affected.",
    2: "Ask for a preference before offering a solution in one shared decision.",
    3: "Share one small creative idea and finish the version you started.",
    4: "Define one task's stopping point and record whether the system helps.",
    5: "Try one reversible experiment and compare it with your usual approach.",
    6: "Agree on one manageable offer of help; ask whether it is wanted.",
    7: "Write one assumption and check it against a specific observation.",
    8: "Choose one measurable outcome and review the result without judging your worth by it.",
    9: "Choose one useful contribution you can finish; leave the rest for another day.",
    11: "Turn one idea into a small test and check it against observable results.",
    22: "Break one ambitious idea into a step you can complete this week.",
    33: "Ask what support someone wants, and agree on what you can realistically offer.",
  };
  const sourceAction = decisionBridge?.action ?? bridge?.action ?? identityReading?.action ??
    (risingStyle ? `In one unfamiliar situation, ${risingStyle.practice}.` : undefined) ??
    (lifePath && lifePathTheme ? `For a Life Path ${lifePath} reflection, ${lifePathActions[lifePath][0].toLowerCase()}${lifePathActions[lifePath].slice(1)}` : undefined) ??
    (authorityPrompt || hdPrompt ? `For one low-stakes decision, ${authorityPrompt ?? hdPrompt}.` : undefined) ??
    DEFAULT_ACTION;
  const diamondBrief = briefParts.length ? briefParts.join(" ") + " Treat this as symbolic reflection, not a measured personality verdict or a reason to delay urgent action." : "There is not enough admitted chart or date evidence for a personal symbolic synthesis yet.";
  return {
    title,
    coreTitle: freeTitle,
    summary,
    ...(summaryProvenance ? { summaryProvenance } : {}),
    ...(historical && savedSummary ? { historicalSummary: savedSummary } : {}),
    diamondBrief,
    diamondConnections,
    concentrations,
    streetTranslation,
    connectionPrompt,
    coreContradiction: firstSupportedText(
      sectionText(depth.coreContradiction),
      bridges.find(item => item.kind === "competing priorities")?.reflection,
      numerologyTension(expression, soulUrge),
    ),
    ...progressive,
    protectiveFunctionAvailable: protectiveBehavioralSupport && progressive.protectiveFunction !== FALLBACKS.protectiveFunction,
    groundedAction: useSavedDepth
      ? firstSupportedText(
          sectionText(depth.groundedAction),
          sectionText(depth.action),
          profile.dailyGuidance,
        ) ?? sourceAction
      : sourceAction,
    signals,
    planetaryReadings,
    limitations,
  };
}
