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

/**
 * Original symbolic reflection prompts. Each row distinguishes the function of
 * the body from the style of the sign: a shared sign is not eleven versions of
 * the same personality description. These are invitations, not measured traits.
 */
const PLACEMENT_PROMPTS: Record<AtlasSign, Record<CompactBody, string>> = {
  Aries: {
    sun: "Express your identity by taking initiative and starting things you believe in.",
    moon: "Explore whether honest, immediate expression helps you settle strong feelings.",
    rising: "Notice how a direct first move shapes a new encounter.",
    mercury: "Try stating your main idea first, then listening for what you missed.",
    venus: "Explore affection through clear intentions, enthusiasm and shared initiative.",
    mars: "Direct your energy toward a specific goal without overlooking other people's boundaries.",
    jupiter: "Test a new opportunity through one brave, reversible step.",
    saturn: "Practice turning an impulse into a patient commitment.",
    uranus: "Question a restrictive rule by trying a fresh approach.",
    neptune: "Give a bold creative vision a practical first step.",
    pluto: "Explore change through honest confrontation with what no longer serves you.",
  },
  Taurus: {
    sun: "Express your values through steady effort and things worth keeping.",
    moon: "Explore comfort in familiar routines, sensory calm and dependable care.",
    rising: "Notice the effect of a patient, grounded approach to new situations.",
    mercury: "Take time to process information and test it against practical experience.",
    venus: "Explore affection through consistency, touch, shared enjoyment and reliability.",
    mars: "Build momentum slowly, then sustain effort without becoming rigid.",
    jupiter: "Grow by investing in dependable skills and carefully chosen opportunities.",
    saturn: "Create reliable boundaries around resources and commitments.",
    uranus: "Experiment with better foundations without discarding useful stability.",
    neptune: "Give imagination a tangible form through art, craft or sensory experience.",
    pluto: "Revisit what you hold onto when changing circumstances call for release.",
  },
  Gemini: {
    sun: "Explore identity through curiosity, conversation and learning new perspectives.",
    moon: "Try finding words for feelings before deciding what they mean.",
    rising: "Notice how curiosity and conversation open a new encounter.",
    mercury: "Gather perspectives, ask useful questions and choose what matters most.",
    venus: "Explore affection through conversation, humor and shared interests.",
    mars: "Turn a list of possibilities into one clear action.",
    jupiter: "Expand through learning, dialogue and connecting ideas across contexts.",
    saturn: "Build discipline by finishing a chosen idea before opening another.",
    uranus: "Question a familiar explanation and test an unexpected alternative.",
    neptune: "Explore imagination through stories while checking facts against assumptions.",
    pluto: "Review the beliefs or words that make meaningful change harder.",
  },
  Cancer: {
    sun: "Explore identity through care, belonging and the values you protect.",
    moon: "Notice whether privacy, familiarity and emotional safety help you recover.",
    rising: "Explore how warmth or caution shapes first encounters.",
    mercury: "Consider feelings and context without treating an impression as evidence.",
    venus: "Explore closeness through care, consistency and a sense of belonging.",
    mars: "Protect what matters by naming needs rather than withdrawing.",
    jupiter: "Grow by creating supportive relationships and nurturing useful commitments.",
    saturn: "Practice caring responsibly without carrying every need alone.",
    uranus: "Explore a new way to create belonging beyond familiar expectations.",
    neptune: "Give sensitivity and memory a creative outlet with clear boundaries.",
    pluto: "Examine inherited protective habits and choose which you still need.",
  },
  Leo: {
    sun: "Explore identity through creative expression, warmth and meaningful self-expression.",
    moon: "Try noticing whether generous attention and room to express feelings feel restorative.",
    rising: "Notice how expressive warmth shapes your first impression.",
    mercury: "Communicate an idea vividly while giving others room to respond.",
    venus: "Explore affection through generosity, play and sincere appreciation.",
    mars: "Put confidence into creating something, not winning every disagreement.",
    jupiter: "Grow by sharing talents and creating room for others to shine.",
    saturn: "Build confidence through practice even when no one is applauding.",
    uranus: "Experiment with expressing yourself beyond familiar roles.",
    neptune: "Give a creative ideal a form that matters without needing recognition.",
    pluto: "Reconsider which roles or sources of validation are worth outgrowing.",
  },
  Virgo: {
    sun: "Explore identity through discernment, practical service and careful refinement.",
    moon: "Notice whether an ordered routine and clear emotional boundaries restore calm.",
    rising: "Try a thoughtful, practical first approach before judging every detail.",
    mercury: "Organize observations, clarify details and test whether an explanation works.",
    venus: "Explore affection through thoughtful help, attention and honest preferences.",
    mars: "Turn careful planning into measurable effort without chasing perfection.",
    jupiter: "Grow through useful skills, practical experiments and incremental improvement.",
    saturn: "Build a sustainable standard of care rather than an impossible one.",
    uranus: "Test a small improvement to a system that no longer works.",
    neptune: "Translate an ideal into practical care without trying to fix everything.",
    pluto: "Revisit routines or standards that have become controlling rather than useful.",
  },
  Libra: {
    sun: "Explore identity through dialogue, fairness and maintaining an honest individual position.",
    moon: "Notice when balanced exchange and a clearly stated need help restore calm.",
    rising: "Explore a collaborative first approach without hiding your own preference.",
    mercury: "Compare viewpoints and name your own conclusion clearly.",
    venus: "Explore affection through reciprocity, shared taste and mutual consideration.",
    mars: "Act on a fair boundary instead of postponing every disagreement.",
    jupiter: "Grow through cooperation and unfamiliar perspectives, not agreement at any cost.",
    saturn: "Practice making agreements that are clear, fair and sustainable.",
    uranus: "Experiment with a more equitable way to relate or collaborate.",
    neptune: "Enjoy beauty and connection while distinguishing harmony from avoidance.",
    pluto: "Examine power and compromise in agreements that need to change.",
  },
  Scorpio: {
    sun: "Explore identity through depth, honesty and choosing what deserves your trust.",
    moon: "Notice whether privacy, emotional honesty and trustworthy connection help you settle.",
    rising: "Explore how observation and boundaries affect the way you enter situations.",
    mercury: "Investigate beneath the surface while separating evidence from suspicion.",
    venus: "Explore affection through trust, vulnerability and consistent respect for privacy.",
    mars: "Direct sustained effort toward what matters without turning it into control.",
    jupiter: "Grow through difficult questions, honest change and an enlarged perspective.",
    saturn: "Build trust through clear limits and responsibility rather than testing loyalty.",
    uranus: "Question a hidden power dynamic and test a less restrictive alternative.",
    neptune: "Give deep feelings an expressive outlet without treating intuition as certainty.",
    pluto: "Explore renewal by confronting attachment to control and allowing change.",
  },
  Sagittarius: {
    sun: "Explore identity through learning, meaning and experiences that broaden your outlook.",
    moon: "Notice whether space, humor or a wider perspective helps you process feelings.",
    rising: "Explore how openness and curiosity shape an unfamiliar encounter.",
    mercury: "Connect details to the bigger picture without overlooking the details.",
    venus: "Explore closeness through shared discovery, honesty and room for independence.",
    mars: "Channel enthusiasm into a goal with a concrete next step.",
    jupiter: "Follow curiosity toward growth while testing hopeful ideas against reality.",
    saturn: "Practice turning a broad vision into achievable commitments.",
    uranus: "Question a limiting belief by testing a different perspective.",
    neptune: "Give a meaningful ideal creative expression without assuming it is true.",
    pluto: "Reconsider beliefs that restrict learning or honest adaptation.",
  },
  Capricorn: {
    sun: "Explore identity through responsibility, meaningful goals and commitments you can sustain.",
    moon: "Notice whether structure and permission to rest support emotional steadiness.",
    rising: "Explore a composed, purposeful approach without demanding immediate success.",
    mercury: "Organize ideas into priorities and plans that can survive practical testing.",
    venus: "Explore affection through reliability, commitment and permission to enjoy connection.",
    mars: "Direct effort toward achievable milestones without making achievement your whole identity.",
    jupiter: "Grow through calculated opportunities, patience and long-term contribution.",
    saturn: "Define the responsibilities you can carry well and decline the rest.",
    uranus: "Explore innovative structures that still support necessary reliability.",
    neptune: "Give an aspiration practical structure without reducing every dream to performance.",
    pluto: "Examine which ambitions or systems of control deserve a different foundation.",
  },
  Aquarius: {
    sun: "Explore identity through independent thinking and contributions beyond familiar expectations.",
    moon: "Notice whether space, perspective and genuine friendship support emotional steadiness.",
    rising: "Explore how individuality and open-minded observation shape a first encounter.",
    mercury: "Test an unconventional idea while listening to the person affected by it.",
    venus: "Explore affection through friendship, autonomy and mutual respect for differences.",
    mars: "Act on a principle while checking whether the method serves the people involved.",
    jupiter: "Grow through new ideas, collaboration and perspectives beyond familiar circles.",
    saturn: "Build responsible structures around independence and collective commitments.",
    uranus: "Explore freedom by experimenting with a better arrangement rather than disruption alone.",
    neptune: "Give a collective ideal a human, practical form.",
    pluto: "Examine power within groups and beliefs that make change difficult.",
  },
  Pisces: {
    sun: "Explore identity through imagination, compassion and meaningful creative boundaries.",
    moon: "Notice whether quiet, creative expression and clear emotional limits help you settle.",
    rising: "Explore a receptive first approach without absorbing every mood around you.",
    mercury: "Make room for imagination, then verify the details you need to communicate.",
    venus: "Explore affection through tenderness and compassion without overlooking your own needs.",
    mars: "Give compassionate intentions a clear goal and a manageable next step.",
    jupiter: "Grow through imagination, empathy and experiences that invite a wider view.",
    saturn: "Create gentle but definite boundaries around care, rest and responsibility.",
    uranus: "Experiment with a new way of expressing sensitivity or creativity.",
    neptune: "Explore inspiration without confusing hope, intuition and observable facts.",
    pluto: "Revisit old attachments and give change a compassionate, grounded direction.",
  },
};

export function compactPlacement(body: string, sign: string) {
  if (!Object.hasOwn(ROLES, body) || !ATLAS_SIGNS.includes(sign as AtlasSign)) return null;
  const key = body as CompactBody;
  const style = atlasSignMeaning(sign as AtlasSign);
  return { role: ROLES[key], approach: style.approach, meaning: PLACEMENT_PROMPTS[sign as AtlasSign][key] };
}

/** Only a qualified exact-house assignment may be connected to a life area. */
export function compactHouseReading(house: number | null | undefined) {
  if (typeof house !== "number" || !Number.isInteger(house) || house < 1 || house > 12) return null;
  const area = ATLAS_HOUSES[house - 1];
  return { name: area.name, domain: area.domain };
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
    const houseInfo = verified ? compactHouseReading(row.house) : null;
    return [{
      key, sign: row.sign!, ...meaning, house: houseInfo ? row.house! : null,
      houseName: houseInfo?.name ?? null, houseDomain: houseInfo?.domain ?? null,
      evidence: verified ? "Verified source" : "Range-stable",
    }];
  });
}
