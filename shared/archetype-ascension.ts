// SOUL-ASCENSION-v2: original symbolic reflection, not a validated psychological instrument.
export const VERSION = "SOUL-ASCENSION-v2";
export const WINDOW_DAYS = 30;
export const stages = ["Survival", "Awakening", "Embodiment"] as const;
export type Stage = typeof stages[number];
type Form = readonly [animal: string, title: string, gift: string, practice: string];
type Path = readonly [Form, Form, Form];
export const paths = {
  Aries: [
    ["Ram", "The Challenger", "Courage to initiate", "Pause before accepting a challenge; choose which conflict matters."],
    ["Wolf", "The Strategic Vanguard", "Cooperation without surrendering initiative", "Ask a teammate for their strategy before acting."],
    ["Fire Dragon", "The Sovereign Flame", "Purposeful courage", "Use your influence to protect someone else's agency."],
  ],
  Taurus: [
    ["Bull", "The Anchor", "Endurance and stability", "Identify one routine that no longer serves you."],
    ["Bison", "The Grounded Guardian", "Steady adaptation", "Try one small reversible change to a familiar routine."],
    ["Behemoth", "The Living Foundation", "Resources used for sustainable care", "Share a resource without attaching a condition."],
  ],
  Gemini: [
    ["Monkey", "The Curious Scout", "Quick exploration", "Finish one conversation or task before changing direction."],
    ["Fox", "The Pattern Reader", "Flexible communication", "Check an assumption by asking an open question."],
    ["Sphinx", "The Keeper of Questions", "Curiosity integrated with discernment", "Explain what would change your mind on one belief."],
  ],
  Cancer: [
    ["Crab", "The Shelter Keeper", "Sensitivity to safety", "Name a need directly rather than expecting it to be guessed."],
    ["Turtle", "The Trust Builder", "Boundaries that allow connection", "Offer support without taking over the other person's choice."],
    ["Leviathan", "The Ocean Guardian", "Steady care under emotional pressure", "Protect a relationship while honoring both people's limits."],
  ],
  Leo: [
    ["Lion Cub", "The Bright Spark", "Playfulness and expression", "Create something without seeking immediate feedback."],
    ["Lion", "The Heart of the Pride", "Generous confidence", "Celebrate someone else's achievement without comparing it to yours."],
    ["Solar Griffin", "The Radiant Steward", "Leadership that makes room for others", "Give someone else credit and the space to lead."],
  ],
  Virgo: [
    ["Ant", "The Improver", "Care through practical effort", "Stop a low-stakes task at good enough and observe the result."],
    ["Owl", "The Awakening Architect", "Discernment and perspective", "Separate a real problem from a preference before correcting it."],
    ["Kirin", "The Celestial Alchemist · Divine Architect", "Refinement guided by compassion", "Improve a system in a way that reduces another person's burden."],
  ],
  Libra: [
    ["Dove", "The Peacekeeper", "Sensitivity to harmony", "State your genuine preference in a low-stakes disagreement."],
    ["Swan", "The Balanced Advocate", "Grace with clear boundaries", "Describe both perspectives without abandoning your own."],
    ["White Stag", "The Celestial Judge", "Fairness without self-erasure", "Make a fair decision even when agreement is unavailable."],
  ],
  Scorpio: [
    ["Scorpion", "The Sentinel", "Protection and depth", "Name what hurt before deciding how to respond."],
    ["Eagle", "The Rising Witness", "Perspective and intentional trust", "Distinguish present evidence from memories of earlier betrayal."],
    ["Phoenix", "The Reborn Flame", "Renewal without erasing the past", "Choose a boundary and an action that support your next chapter."],
  ],
  Sagittarius: [
    ["Wild Horse", "The Free Spirit", "Exploration and independence", "Keep one commitment even when a new option appears."],
    ["Centaur", "The Seeking Archer", "Direction and tested curiosity", "Check a cherished belief against a credible contrasting view."],
    ["Pegasus", "The Horizon Guide", "Freedom joined with responsibility", "Teach something learned while inviting correction."],
  ],
  Capricorn: [
    ["Mountain Goat", "The Climber", "Patience through difficulty", "Schedule rest without making achievement its condition."],
    ["Sea-Goat", "The Depth Navigator", "Ambition balanced with emotional needs", "Discuss an unmet need that cannot be solved by working harder."],
    ["Earth Dragon", "The Legacy Sovereign", "Durable stewardship", "Delegate a meaningful responsibility with clear trust and support."],
  ],
  Aquarius: [
    ["Raven", "The Independent Observer", "Original perspective", "Listen to a personal concern before proposing a system-level solution."],
    ["Falcon", "The Visionary Scout", "Focused innovation", "Test an unconventional idea with someone affected by it."],
    ["Thunderbird", "The Collective Catalyst", "Innovation accountable to people", "Invite critique from someone who bears the cost of your idea."],
  ],
  Pisces: [
    ["Fish", "The Sensitive Voyager", "Imagination and empathy", "Check whether a feeling belongs to you or is an assumption about someone else."],
    ["Dolphin", "The Empathic Navigator", "Connection with emotional boundaries", "Offer care while naming the time and energy you can actually give."],
    ["Cosmic Whale", "The Deep Listener", "Compassion rooted in reality", "Pair a meaningful intuition with one observable action."],
  ],
} as const satisfies Record<string, Path>;
export type Sign = keyof typeof paths;
export const signs = Object.keys(paths) as Sign[];
export const dimensions = ["Regulation", "Pattern awareness", "Self-awareness", "Boundaries", "Adaptability", "Accountability", "Purpose"] as const;
export const contexts = ["Relationships", "Responsibilities", "Personal life", "Emotional life"] as const;
type Dimension = typeof dimensions[number];
type Context = typeof contexts[number];
type Item = { id: string; dimension: Dimension; context: Context; reverse: boolean; prompt: string };
const item = (id: string, dimension: Dimension, context: Context, reverse: boolean, prompt: string): Item => ({id,dimension,context,reverse,prompt});
export const items: readonly Item[] = [
  item("r1","Regulation","Relationships",false,"During a tense conversation, I paused or took space before deciding how to respond."),
  item("r2","Pattern awareness","Relationships",true,"I repeated a conflict response I had already recognized as unhelpful."),
  item("r3","Self-awareness","Relationships",false,"I named what I was feeling or needing rather than assuming another person knew."),
  item("r4","Boundaries","Relationships",false,"I communicated a limit while allowing the other person to make their own choice, when safe."),
  item("r5","Adaptability","Relationships",true,"I held on to my first interpretation even after receiving relevant new information."),
  item("r6","Accountability","Relationships",false,"When my behavior hurt someone, I acknowledged my part and attempted a repair when safe."),
  item("r7","Purpose","Relationships",false,"I made a relationship choice consistent with a value I had identified, even when it was inconvenient."),
  item("w1","Regulation","Responsibilities",true,"Under pressure from a duty or task, I acted before checking what consequences mattered."),
  item("w2","Pattern awareness","Responsibilities",false,"I noticed a recurring unhelpful work or duty pattern and tried a different response."),
  item("w3","Self-awareness","Responsibilities",false,"I distinguished what I could reasonably control from what I could not."),
  item("w4","Boundaries","Responsibilities",true,"When it was safe to say no, I accepted a request I knew exceeded my capacity."),
  item("w5","Adaptability","Responsibilities",false,"When a plan stopped working, I tested a realistic alternative."),
  item("w6","Accountability","Responsibilities",false,"I corrected an error within my control rather than concealing or deflecting it."),
  item("w7","Purpose","Responsibilities",true,"I abandoned an achievable, meaningful commitment solely to pursue short-term approval."),
  item("s1","Regulation","Personal life",false,"When upset alone, I used a constructive way to settle before an important decision."),
  item("s2","Pattern awareness","Personal life",false,"I caught a familiar unhelpful habit and practiced a different response."),
  item("s3","Self-awareness","Personal life",true,"I made a consequential choice without considering what was driving me."),
  item("s4","Boundaries","Personal life",false,"I adjusted my schedule or expectations when I recognized a genuine limit."),
  item("s5","Adaptability","Personal life",false,"I revised a personal expectation when evidence showed it was no longer realistic."),
  item("s6","Accountability","Personal life",true,"I avoided an achievable corrective step after recognizing a mistake I could address."),
  item("s7","Purpose","Personal life",false,"I followed through on a small action connected to something I value."),
  item("e1","Regulation","Emotional life",false,"When a strong feeling arose, I allowed time to settle before making a consequential choice."),
  item("e2","Pattern awareness","Emotional life",true,"I repeated a way of coping that I had already noticed made my distress worse."),
  item("e3","Self-awareness","Emotional life",false,"I distinguished the feeling I was having from the facts I knew."),
  item("e4","Boundaries","Emotional life",false,"When it was safe, I allowed myself time or space to process a feeling rather than forcing myself to ignore it."),
  item("e5","Adaptability","Emotional life",true,"I kept using a coping approach that was not helping even when an accessible alternative was available."),
  item("e6","Accountability","Emotional life",false,"After noticing that a reaction was unhelpful, I chose a feasible corrective action rather than condemning myself."),
  item("e7","Purpose","Emotional life",false,"Even with difficult feelings present, I took an achievable action consistent with a value I had identified."),
];
export type Answer = 0 | 1 | 2 | 3 | null;
export type Answers = Partial<Record<string, Answer>>;
export const choices = [
  [0, "Never or almost never"], [1, "Less than half the time"], [2, "About half or more"], [3, "Almost every time"], [null, "No opportunity / cannot judge"],
] as const;
type Group = { label: string; answered: number; mean: number | null };
export type ContextExpression = Group & { stage: Stage | null };
export const CONTEXT_MIN = 6;
export const TOTAL_MIN = 24;
export const DIMENSION_MIN = 3;
export type Result = { status: "incomplete" | "insufficient" | "mixed" | "stage"; stage: Stage | null; answered: number; dimensions: Group[]; contexts: ContextExpression[]; reason: string; version: typeof VERSION };
function validAnswer(value: unknown): value is Answer {
  return value === null || value === 0 || value === 1 || value === 2 || value === 3;
}
export function assess(answers: Answers): Result {
  if (!answers || typeof answers !== "object" || Array.isArray(answers)) throw new TypeError("Invalid answers");
  for (const [id, value] of Object.entries(answers)) {
    if (!items.some(q => q.id === id) || !validAnswer(value)) throw new TypeError("Invalid assessment response");
  }
  const answered = items.filter(q => typeof answers[q.id] === "number").length;
  function group(label: string, qs: readonly Item[]): Group {
    const values = qs.flatMap(q => {
      const value = answers[q.id];
      return typeof value === "number" ? [q.reverse ? 3 - value : value] : [];
    });
    return { label, answered: values.length, mean: values.length ? values.reduce((a,b) => a+b,0)/values.length : null };
  }
  const ds = dimensions.map(d => group(d,items.filter(q => q.dimension === d)));
  const complete = items.every(q=>Object.hasOwn(answers,q.id));
  const cs: ContextExpression[] = contexts.map(c => {
    const qs = items.filter(q => q.context === c);
    const g = group(c, qs);
    const values = qs.flatMap(q => {
      const value = answers[q.id];
      return typeof value === "number" ? [q.reverse ? 3 - value : value] : [];
    });
    const stage = !complete || g.answered < CONTEXT_MIN || g.mean === null ? null
      : Math.max(...values) - Math.min(...values) >= 2 ? null
      : g.mean >= 2.5 && values.every(v=>v>=2) ? "Embodiment"
      : g.mean <= 1 && values.every(v=>v<=1) ? "Survival"
      : "Awakening";
    return {...g, stage};
  });
  const base = { answered, dimensions: ds, contexts: cs, version: VERSION } as const;
  const result = (status: Result["status"], stage: Stage | null, reason: string): Result => ({...base,status,stage,reason});
  if (!complete) return result("incomplete",null,"Answer every item or choose no opportunity.");
  if (answered < TOTAL_MIN || ds.some(g => g.answered < DIMENSION_MIN) || cs.some(g => g.answered < CONTEXT_MIN)) return result("insufficient",null,"Not enough observed opportunities across all dimensions and contexts.");
  const dm = ds.map(g=>g.mean!);
  const cm = cs.map(g=>g.mean!);
  const overall = dm.reduce((a,b)=>a+b,0)/dm.length; // Equal dimension weighting despite skipped opportunities.
  if (cs.some(g=>g.stage===null) || Math.max(...dm)-Math.min(...dm) >= 1.5 || Math.max(...cm)-Math.min(...cm) >= 1.25) return result("mixed",null,"Your reported patterns differ substantially across life areas; no single animal stage is assigned.");
  if (overall >= 2.5 && dm.every(v=>v>=2) && cm.every(v=>v>=2)) return result("stage","Embodiment","Consistent reported constructive responses across dimensions and contexts.");
  if (overall <= 1 && dm.every(v=>v<=1.5) && cm.every(v=>v<=1.5)) return result("stage","Survival","Reported responses may currently emphasize protection or immediate coping.");
  return result("stage","Awakening","Reported responses suggest a developing or variable practice of constructive choices.");
}
export function animalFor(sign: unknown, result: Result): Form | null {
  return result.status === "stage" ? animalForStage(sign,result.stage) : null;
}

export function animalForStage(sign: unknown, stage: Stage | null): Form | null {
  if (typeof sign !== "string" || !Object.hasOwn(paths,sign) || !stage) return null;
  return paths[sign as Sign][stages.indexOf(stage)] ?? null;
}
