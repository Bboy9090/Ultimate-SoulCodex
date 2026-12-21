import type { ClarityConfidence, ClarityReadingModel } from "@/lib/clarityReadingModel";

export type ReadingDepth = "quick" | "standard" | "deep";
export type ReadingFit = "very-much" | "partly" | "not-really";
export type ReadingFitMap = Partial<Record<string, ReadingFit>>;

export interface DepthChapter {
  id: string;
  eyebrow: string;
  title: string;
  observation: string;
  translation: string;
  sourceContext: string;
  dailyLife: string[];
  strength: string;
  cost: string;
  misunderstanding: string;
  relationshipView: string;
  stressView: string;
  practicalTakeaway: string;
  reflection: string;
  action: string;
}

type ChapterSeed = Omit<DepthChapter, "observation" | "dailyLife" | "action"> & {
  observation: string;
  decisionExample: string;
  relationshipExample: string;
  workExample: string;
};

const sentenceCount = (value: string) =>
  value.split(/[.!?]+/).map((part) => part.trim()).filter(Boolean).length;

export function isTerminalOneLiner(value: string): boolean {
  return value.trim().length < 140 || sentenceCount(value) < 2;
}

function clean(value: string | null | undefined): string {
  return typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";
}

function priorFeedbackNote(priorFits: ReadingFit[]): string {
  if (priorFits.includes("not-really")) {
    return "An earlier layer did not fit your experience, so treat this chapter as a fresh hypothesis rather than an extension of that earlier claim.";
  }
  if (priorFits.includes("partly")) {
    return "Earlier feedback was mixed, so keep the part that matches observable experience and discard the part that does not.";
  }
  if (priorFits.includes("very-much")) {
    return "An earlier layer fit strongly. Check whether this is genuinely connected to the same pattern instead of assuming one accurate insight makes every later one true.";
  }
  return "Use one recent situation as the test case; the reading earns weight only where it matches what actually happened.";
}

function applyFeedback(
  chapter: DepthChapter,
  fit: ReadingFit | undefined,
  priorFits: ReadingFit[],
): DepthChapter {
  const priorNote = priorFeedbackNote(priorFits);

  if (fit === "not-really") {
    return {
      ...chapter,
      translation: `${chapter.translation} You marked this layer as not really fitting, so your lived account takes priority over the model's interpretation.`,
      practicalTakeaway: `You marked this layer as not really fitting. Do not force yourself into it. Name what the model missed, preserve the underlying evidence, and use your correction as the starting point for later chapters. ${priorNote}`,
      reflection: `What is the model getting wrong here, and what description would better match the way this actually works in your life?`,
    };
  }

  if (fit === "partly") {
    return {
      ...chapter,
      practicalTakeaway: `You marked this as partly fitting. Separate the accurate part from the generalized part before using it as guidance. ${priorNote}`,
      reflection: `Which part matches your experience, which part does not, and what context changes the pattern?`,
    };
  }

  if (fit === "very-much") {
    return {
      ...chapter,
      practicalTakeaway: `You marked this as fitting very strongly. Use that confirmation to test the mechanism, not to turn it into a fixed identity. ${priorNote}`,
      reflection: `Where did this pattern show up most clearly in the last month, and what changed when you handled it deliberately instead of automatically?`,
    };
  }

  if (priorFits.length === 0) return chapter;
  return {
    ...chapter,
    practicalTakeaway: `${chapter.practicalTakeaway} ${priorNote}`,
  };
}

function chapter(seed: ChapterSeed, action: string): DepthChapter {
  return {
    id: seed.id,
    eyebrow: seed.eyebrow,
    title: seed.title,
    observation: clean(seed.observation),
    translation: clean(seed.translation),
    sourceContext: clean(seed.sourceContext),
    dailyLife: [seed.decisionExample, seed.relationshipExample, seed.workExample],
    strength: clean(seed.strength),
    cost: clean(seed.cost),
    misunderstanding: clean(seed.misunderstanding),
    relationshipView: clean(seed.relationshipView),
    stressView: clean(seed.stressView),
    practicalTakeaway: clean(seed.practicalTakeaway),
    reflection: clean(seed.reflection),
    action: clean(action),
  };
}

type ReadingSignal = ClarityReadingModel["signals"][number];

// Plain-language wording for how firmly a signal is established. Internal labels
// such as "deterministic" are never shown to readers.
const CONFIDENCE_PHRASE: Record<ClarityConfidence, string> = {
  verified: "independently verified",
  stable: "stable across the possible birth-time range",
  deterministic: "calculated from the details you gave",
  supported: "supported by the evidence you supplied",
  tentative: "tentative",
  unavailable: "unavailable",
};

/** Quote a supplied sentence inside dashes without its own terminal punctuation. */
function inline(value: string | null | undefined): string {
  return clean(value).replace(/[.!?]+$/, "");
}

/** Guarantee terminal punctuation so a supplied sentence can be followed by another. */
function sentence(value: string): string {
  const text = clean(value);
  return /[.!?]$/.test(text) ? text : `${text}.`;
}

/**
 * Cites evidence signals across the whole reading without repeating itself:
 * the framing note is written once, a signal is cited in one chapter only, and
 * a chapter with nothing new to cite adds nothing.
 */
function createSignalThreads(model: ClarityReadingModel) {
  const usable = model.signals.filter((signal) => signal.confidence !== "unavailable");
  const cited = new Set<string>();
  let framed = false;

  return (preferredIds: string[] = [], limit = 3): string => {
    const preferred: ReadingSignal[] = [];
    for (const id of preferredIds) {
      const found = usable.find((signal) => signal.id === id);
      if (found && !cited.has(found.id) && !preferred.includes(found)) preferred.push(found);
    }
    const rest = usable.filter((signal) => !cited.has(signal.id) && !preferred.includes(signal));
    const selected = [...preferred, ...rest].slice(0, limit);

    if (selected.length === 0) {
      if (framed || usable.length > 0) return "";
      framed = true;
      return "No additional evidence signal is needed to make this useful; keep the interpretation provisional and test it against lived experience.";
    }

    selected.forEach((signal) => cited.add(signal.id));
    const list = selected
      .map((signal) => `${signal.label}: ${signal.value} (${CONFIDENCE_PHRASE[signal.confidence]})`)
      .join("; ");

    if (!framed) {
      framed = true;
      return `For context, this reading rests on ${list}. These give the reflection something to hold; they do not prove the behavioral interpretation by themselves.`;
    }
    return `Also in play: ${list}.`;
  };
}

/** A contradiction the evidence actually supplied; "Unavailable: …" is not one. */
function suppliedContradiction(model: ClarityReadingModel): string | null {
  const value = clean(model.coreContradiction);
  return value && !/^unavailable\b/i.test(value) ? value : null;
}

function tensionStatement(model: ClarityReadingModel): string {
  const supplied = suppliedContradiction(model);
  return supplied
    ? `A possible tension: ${sentence(supplied)}`
    : "The same approach can be useful in one situation and create a tradeoff in another.";
}

function tensionReference(model: ClarityReadingModel): string {
  const supplied = suppliedContradiction(model);
  return supplied ? inline(supplied) : "the working tension between the developed gift and the stated cost";
}

/*
 * Quoting budget. Each supplied sentence is quoted verbatim in its home chapter and
 * at most twice elsewhere; every other mention refers to it by name. This keeps the
 * reading personal without restating the same sentence in every field.
 *   visible pattern: chapters 1 (home), 2, 5      protective function: 2 (home), 3, 5
 *   gift:            chapters 3 (home), 1, 4      cost:                4 (home), 1, 2
 *   relationship:    chapters 5 (home), 1         contradiction:       1 (home), 5
 */
function buildChapterSeeds(model: ClarityReadingModel): ChapterSeed[] {
  const thread = createSignalThreads(model);
  const visible = inline(model.visiblePattern);
  const protectionAvailable = model.protectiveFunctionAvailable !== false;
  const protection = protectionAvailable ? inline(model.protectiveFunction) : "";
  const gift = inline(model.gift);
  const cost = inline(model.cost);

  // Chapters are built in reading order so each signal is cited where it first matters.
  const visibleSignals = thread(["sun", "moon", "rising", "expression"]);
  const protectionSignals = protectionAvailable ? thread(["soul-urge", "hd-authority", "moon"]) : "";
  const giftSignals = thread(["expression", "hd-type", "hd-strategy", "life-path"]);
  const costSignals = thread(["expression", "soul-urge", "hd-authority"]);
  const relationshipSignals = thread(["moon", "placement-venus", "placement-mars", "soul-urge", "hd-authority"]);

  return [
    {
      id: "visible-pattern",
      eyebrow: "What may show first",
      title: "The visible pattern",
      observation: model.visiblePattern,
      translation: `${tensionStatement(model)} Look at what you actually do in a situation, not what a label suggests you should be. Notice when the pattern helps and when a different response works better.`,
      sourceContext: visibleSignals,
      strength: `If the visible pattern is accurate, the developed capacity named in this reading is worth protecting. The useful test is whether the behavior helps that capacity become clearer and more deliberate rather than simply more automatic.`,
      cost: `Compare the stated cost with the visible behavior instead of assuming the two are identical. A pattern becomes expensive when the observable result starts moving toward that cost even while the behavior still feels reasonable from the inside.`,
      misunderstanding: `Another person may only see the outward move described above, without access to the protection, tradeoff, or intention underneath it. Treat their reaction as relationship data, not as proof that either reading is complete.`,
      relationshipView: `Check whether the visible pattern becomes easier to understand when expectations are spoken instead of inferred, using the relationship pattern described in the final chapter as the reference point.`,
      stressView: `Under pressure, watch whether the visible pattern accelerates the stated cost — ${cost} — or whether the two sides of the tension can be sequenced instead of forced into one answer.`,
      practicalTakeaway: `Recall one recent situation. What happened just before this pattern appeared, what did you do, and did it help? Try this next: ${model.groundedAction}`,
      reflection: "What did you actually do the last time this visible pattern showed up, and did the result look more like the gift or more like the cost?",
      decisionExample: `Decision check: when this pattern appears around a choice, separate the observable move from the story you tell yourself about why it happened.`,
      relationshipExample: `Relationship check: compare the visible move with how it lands on the people closest to you, and ask what they actually observed.`,
      workExample: `Execution check: test whether this pattern is helping the developed gift become usable — ${gift} — or extending the stated cost.`,
    },
    {
      id: "protective-function",
      eyebrow: "What it may be protecting",
      title: "The protective function",
      observation: model.protectiveFunction,
      translation: `Protection is a hypothesis about function, not a diagnosis or invented backstory. Compare it with the visible pattern — ${visible} — and ask what the behavior preserves, prevents, or makes easier in the present situation.`,
      sourceContext: protectionSignals,
      strength: `The protective function can be useful when it creates enough room for the developed gift to operate deliberately. A useful protection increases choice; it does not need to explain every part of the personality.`,
      cost: `The same strategy should be questioned when it starts producing the cost this reading names — ${cost}. That comparison gives you a practical boundary between protection that is serving the present and protection that may be running after its usefulness has changed.`,
      misunderstanding: `If the protective reading fits internally but the visible behavior looks different externally, other people may respond to the behavior without knowing the function you recognize underneath it.`,
      relationshipView: `If protection is part of the exchange, make the need or boundary explicit enough that another person can respond to it rather than forcing both people to guess.`,
      stressView: `Stress can make a protective strategy feel automatically necessary. Compare the present facts with the stated cost before increasing the intensity of the same protection.`,
      practicalTakeaway: `Name one thing the pattern genuinely protects and one thing it may unnecessarily restrict. Keep the first distinction separate from the second. Use the observation to decide whether the boundary should remain, loosen, or change.`,
      reflection: "What is this pattern protecting in the present situation, and what evidence would show that the protection is no longer needed at the same intensity?",
      decisionExample: `Decision check: ask whether the protective function is responding to current evidence or simply appearing whenever the choice feels consequential.`,
      relationshipExample: `Relationship check: state the protected need plainly, then compare the response you get with the response you expected.`,
      workExample: `Execution check: notice whether protection gives the gift room to work or pushes the process toward the stated cost.`,
    },
    {
      id: "gift",
      eyebrow: "What may become skill",
      title: "The developed gift",
      observation: model.gift,
      translation: `This capacity is most useful when it can be separated from the automatic pattern that may accompany it. ${protectionAvailable ? `Compare the gift with the protective function — ${protection} — and keep the capability without requiring the same defense or overuse every time.` : "Test the capability on its own merits without assuming a hidden motive."}`,
      sourceContext: giftSignals,
      strength: `Treat the stated gift as a capability to test in behavior. A developed gift should produce something observable: a cleaner decision, a clearer conversation, more useful work, a stronger boundary, or another result you can name afterward.`,
      cost: `The Diamond Way check is whether the gift is still creating value once the stated cost begins to rise. Being capable of doing more is not the same as more being required.`,
      misunderstanding: `People may respond to the visible pattern and miss the developed capacity beneath it. That gap is worth noticing without assuming that either perspective is automatically the correct one.`,
      relationshipView: `Ask whether the gift helps the relationship become more reciprocal and legible, or whether it turns into work you perform on behalf of the entire connection.`,
      stressView: `A developed gift can become overused under pressure. The stress test is whether the gift is still producing its intended value or has started reproducing the stated cost.`,
      practicalTakeaway: `Choose one place where this gift can create a measurable improvement without taking over the whole problem. Define what "enough" looks like before you begin. Review the measured result before expanding the task.`,
      reflection: "Where does this gift feel chosen and effective, and where does using it begin to feel compulsory or responsible for everybody else's outcome?",
      decisionExample: `Decision check: use the gift to improve the choice, then stop once the decision has enough support to move.`,
      relationshipExample: `Relationship check: compare the gift with the actual exchange — does the other person receive it as help, pressure, or neither?`,
      workExample: `Execution check: define the result this gift is meant to improve, so capability does not silently expand the assignment.`,
    },
    {
      id: "cost",
      eyebrow: "Where the pattern may overreach",
      title: "The tradeoff",
      observation: model.cost,
      translation: `A cost is useful only if it can be recognized in actual outcomes. Compare it with the developed gift — ${gift} — because the same behavior can be constructive in one context and too expensive in another; the difference is what it produces, not whether the behavior has a respectable name.`,
      sourceContext: costSignals,
      strength: `Seeing the cost clearly lets you keep what is useful in the gift without treating the entire pattern as a flaw. The strength is the ability to change dose, timing, or context instead of choosing between total identification and total rejection.`,
      cost: `Use the stated cost as the warning condition. If the pattern repeatedly produces that outcome, more effort in the same direction is information, not automatically a solution.`,
      misunderstanding: `A person can look highly capable while privately paying the cost described here. Conversely, somebody else may see a cost where you do not. The app should not decide that disagreement for you; compare both views with observable results.`,
      relationshipView: `In relationships, watch whether the stated cost is shared, repaired, or repeatedly absorbed by one person while the surface pattern continues unchanged.`,
      stressView: `When pressure rises, use the cost itself as the warning signal. If that outcome is increasing, changing dose, sequence, or support is more informative than simply trying harder.`,
      practicalTakeaway: `Give the pattern an exit condition. Decide what result would tell you to continue, adjust, ask for help, or stop. Record whether the condition was met and change course if needed.`,
      reflection: "What observable result would tell you that this pattern has crossed from useful effort into the cost named here?",
      decisionExample: `Decision check: before investing another round of effort, compare the expected benefit with the stated cost.`,
      relationshipExample: `Relationship check: look for reciprocity — who is absorbing the cost, and has that been agreed to?`,
      workExample: `Execution check: preserve the gift while adding a stopping rule for the cost.`,
    },
    {
      id: "relationships",
      eyebrow: "How the pattern meets another person",
      title: "Relationship dynamics",
      observation: model.relationshipImpact,
      translation: `Relationship interpretation should describe an exchange, not assign destiny or compatibility from one person's symbols. ${protectionAvailable ? `Bring the visible pattern — ${visible} — and the protective function — ${protection} — into the same frame` : `Start with the visible pattern — ${visible} — without assuming a hidden motive`}, then ask what another person can actually observe, respond to, or misunderstand.`,
      sourceContext: relationshipSignals,
      strength: `In connection, the developed gift matters most when it improves mutual understanding or action without erasing another person's agency, needs, or version of events.`,
      cost: `In a relationship, the stated cost deserves attention when one person repeatedly has to absorb, translate, compensate for, or guess around the pattern while the underlying need remains unspoken.`,
      misunderstanding: `The visible pattern may be interpreted differently by another person. Instead of choosing whose interpretation wins, compare both accounts with the actual sequence of events and what each person was trying to protect or request.`,
      relationshipView: `Treat the relationship pattern above as the starting hypothesis for a conversation, then let the other person's lived account add information the chart or symbolic model cannot know.`,
      stressView: `Under relationship stress, separate what you observed from what you inferred. Hold the relationship pattern beside the tension — ${tensionReference(model)} — and ask which part is actually active in this exchange.`,
      practicalTakeaway: `Turn one unspoken expectation into a concrete request that permits a real yes, no, or counteroffer. Listen for the response before choosing a next step.`,
      reflection: "What relationship need is currently being communicated indirectly through behavior, and what would it sound like as a clear request rather than a test?",
      decisionExample: `Decision check: before deciding for the relationship, separate your own pattern from the other person's stated needs and choices.`,
      relationshipExample: `Relationship check: use the relationship pattern above as a hypothesis to discuss, not as a verdict about the bond.`,
      workExample: `Team check: notice whether the relationship pattern improves coordination or creates hidden labor that nobody has explicitly agreed to carry.`,
    },
  ];
}

export function buildDepthChapters(
  model: ClarityReadingModel,
  fits: ReadingFitMap = {},
): DepthChapter[] {
  const seeds = buildChapterSeeds(model).filter((seed) => seed.id !== "protective-function" || model.protectiveFunctionAvailable !== false);

  return seeds.map((seed, index) => {
    const chapterActions: Record<string, string> = {
      "visible-pattern": model.groundedAction,
      "protective-function": "Write down one boundary this pattern may protect, then check whether the facts still justify it.",
      "gift": "Apply the named strength to one small task, define completion, and stop when the result is sufficient.",
      "cost": "Set a specific stopping condition before repeating the pattern and compare the outcome afterward.",
      "relationships": "Make one explicit, answerable request and listen to the other person's actual response.",
    };
    const built = chapter(seed, chapterActions[seed.id] ?? model.groundedAction);
    const priorFits = seeds
      .slice(0, index)
      .map((priorSeed) => fits[priorSeed.id])
      .filter((fit): fit is ReadingFit => Boolean(fit));
    return applyFeedback(built, fits[seed.id], priorFits);
  });
}

export function chapterWordCount(chapter: DepthChapter): number {
  return [
    chapter.observation,
    chapter.translation,
    chapter.sourceContext,
    ...chapter.dailyLife,
    chapter.strength,
    chapter.cost,
    chapter.misunderstanding,
    chapter.relationshipView,
    chapter.stressView,
    chapter.practicalTakeaway,
    chapter.reflection,
    chapter.action,
  ].join(" ").split(/\s+/).filter(Boolean).length;
}
