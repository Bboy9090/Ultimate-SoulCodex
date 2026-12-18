import ChartCoverageSummary from "./ChartCoverageSummary";
import SynthesisReflectionInspector from "./SynthesisReflectionInspector";
import PersonalPlanetObservatory from "./PersonalPlanetObservatory";
import {SoulJourneyNavigator} from "./SoulJourneyNavigator";
import {AstralSeal,EvidenceConstellation,SoulSignature} from "./SoulAtlasInstruments";
import PlanetaryDepthPanel from "./PlanetaryDepthPanel";
import { useId, useMemo, useState } from "react";
import { Link } from "wouter";
import {
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  Eye,
  Gift,
  HeartHandshake,
  ShieldCheck,
  Sparkles,
  Target,
} from "lucide-react";
import type {
  ClarityConfidence,
  ClarityReadingModel,
} from "@/lib/clarityReadingModel";
import {
  buildDepthChapters,
  type DepthChapter,
  type ReadingDepth,
  type ReadingFit,
} from "@/lib/depthEngine";
import { getProfilePath } from "@/lib/clarityNavigation";
import { tierAllowsCapability } from "@shared/product-access";
import { useProductAccess } from "@/hooks/useProductAccess";

type ClarityReadingExperienceProps = {
  profileId: string;
  profileName: string;
  model: ClarityReadingModel;
  offline?: boolean;
};

type FitMap = Record<string, ReadingFit | undefined>;

const confidenceClass: Record<ClarityConfidence, string> = {
  verified: "border-[rgba(114,216,197,.25)] bg-[rgba(114,216,197,.1)] text-[#bdeee0]",
  deterministic: "border-[rgba(100,151,217,.25)] bg-[rgba(100,151,217,.1)] text-[#bcd8f5]",
  stable: "border-[rgba(217,182,111,.28)] bg-[rgba(217,182,111,.08)] text-[var(--sc-gold-bright)]",
  supported: "border-[rgba(154,116,220,.25)] bg-[rgba(154,116,220,.1)] text-[#d6c8f5]",
  tentative: "border-[var(--sc-line-gold)] bg-[rgba(217,182,111,.1)] text-[#ead9b9]",
  unavailable: "border-[var(--sc-line)] bg-white/5 text-[var(--sc-stone)]",
};

const chapterIcons: Record<string, typeof Eye> = { "visible-pattern": Eye, "protective-function": ShieldCheck, gift: Gift, cost: Target, relationships: HeartHandshake };

const fitOptions: Array<{ value: ReadingFit; label: string }> = [
  { value: "very-much", label: "Very much" },
  { value: "partly", label: "Partly" },
  { value: "not-really", label: "Not really" },
];

function DepthChapterCard({
  chapter,
  depth,
  fit,
  onFit,
  feedbackSaved,
}: {
  chapter: DepthChapter;
  depth: ReadingDepth;
  fit?: ReadingFit;
  onFit: (fit: ReadingFit) => void;
  feedbackSaved: boolean;
}) {
  const Icon = chapterIcons[chapter.id] ?? Sparkles;
  const showStandard = depth !== "quick";
  const showDeep = depth === "deep";

  return (
    <article className="relative rounded-[1.6rem] p-px [background:linear-gradient(140deg,rgba(217,182,111,.4)_0%,rgba(255,255,255,.05)_45%,rgba(255,255,255,.02)_100%)] shadow-[var(--sc-shadow-soft)]">
      <div className="relative overflow-hidden rounded-[calc(1.6rem-1px)] bg-[linear-gradient(155deg,rgba(28,21,39,.94),rgba(11,8,16,.97))] p-5 backdrop-blur-xl sm:p-7">
        <div className="pointer-events-none absolute inset-0 rounded-[inherit] bg-[linear-gradient(135deg,rgba(255,255,255,.045),transparent_34%)]" />
        <div className="relative mb-4 flex items-start gap-3">
          <span className="mt-0.5 rounded-xl border border-[var(--sc-line-gold)] bg-[rgba(217,182,111,.1)] p-2 text-[var(--sc-gold-bright)]">
            <Icon aria-hidden="true" className="h-5 w-5" />
          </span>
          <div>
            <p className="mb-1 text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--sc-stone)]">{chapter.eyebrow}</p>
            <h2 className="font-serif text-2xl font-medium leading-tight text-[var(--sc-ivory)] sm:text-3xl">{chapter.title}</h2>
          </div>
        </div>

        <p className="relative mb-4 leading-7 text-[var(--sc-ivory-soft)]">{chapter.observation}</p>

        {showStandard && (
          <>
            <section className="relative mt-5 rounded-2xl border border-[rgba(114,216,197,.2)] bg-[rgba(114,216,197,.05)] p-4">
              <h3 className="mb-2 flex items-center gap-2 font-semibold text-[#c9f2e6]"><CheckCircle2 aria-hidden="true" className="h-4 w-4" /> One grounded move</h3>
              <p className="leading-7 text-[var(--sc-ivory)]">{chapter.practicalTakeaway || chapter.action}</p>
            </section>

            <details className="group relative mt-4 rounded-xl border border-[var(--sc-line)] bg-white/[0.02] p-4">
              <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 text-sm font-semibold text-[var(--sc-ivory-soft)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--sc-gold)]">
                Plain language and real-life examples
                <ChevronDown aria-hidden="true" className="h-4 w-4 text-[var(--sc-gold)] transition group-open:rotate-180" />
              </summary>
              <div className="space-y-5 pt-4">
                <section>
                  <p className="leading-7 text-[var(--sc-ivory-soft)]">{chapter.translation}</p>
                </section>
                <section>
                  <h3 className="mb-2 text-sm font-bold uppercase tracking-[0.13em] text-[var(--sc-teal)]">In real life</h3>
                  <ul className="space-y-2 text-[var(--sc-ivory-soft)]">
                    {chapter.dailyLife.map((item) => <li key={item} className="flex gap-2 leading-7"><span aria-hidden="true" className="text-[var(--sc-gold)]">•</span><span>{item}</span></li>)}
                  </ul>
                </section>
                <div className="grid gap-4 md:grid-cols-2">
                  <section className="rounded-2xl border border-[rgba(114,216,197,.16)] bg-[rgba(114,216,197,.045)] p-4">
                    <h3 className="mb-2 font-semibold text-[var(--sc-teal)]">Strength</h3>
                    <p className="leading-7 text-[var(--sc-ivory-soft)]">{chapter.strength}</p>
                  </section>
                  <section className="rounded-2xl border border-[var(--sc-line-gold)] bg-[rgba(217,182,111,.045)] p-4">
                    <h3 className="mb-2 font-semibold text-[var(--sc-gold-bright)]">Tradeoff</h3>
                    <p className="leading-7 text-[var(--sc-ivory-soft)]">{chapter.cost}</p>
                  </section>
                </div>
                <section className="rounded-2xl border border-[var(--sc-line)] bg-white/[0.035] p-4">
                  <h3 className="mb-2 font-semibold text-[var(--sc-ivory-soft)]">Possible misread</h3>
                  <p className="leading-7 text-[var(--sc-ivory-soft)]">{chapter.misunderstanding}</p>
                </section>
              </div>
            </details>
          </>
        )}

        {showDeep && (
          <div className="relative mt-5 space-y-5 border-t border-[var(--sc-line)] pt-5">
            <section>
              <h3 className="mb-2 font-semibold text-[var(--sc-violet)]">How other people may experience it</h3>
              <p className="leading-7 text-[var(--sc-ivory-soft)]">{chapter.relationshipView}</p>
            </section>
            <section>
              <h3 className="mb-2 font-semibold text-[var(--sc-gold-bright)]">What changes under stress</h3>
              <p className="leading-7 text-[var(--sc-ivory-soft)]">{chapter.stressView}</p>
            </section>
            <section className="rounded-2xl border border-[rgba(154,116,220,.2)] bg-[rgba(154,116,220,.05)] p-4">
              <h3 className="mb-2 font-semibold text-[#e4d9fa]">Reflection check</h3>
              <p className="leading-7 text-[var(--sc-ivory)]">{chapter.reflection}</p>
            </section>
          </div>
        )}

        {(
        <section className="relative mt-5 border-t border-[var(--sc-line)] pt-5" aria-label={`Does ${chapter.title.toLowerCase()} fit your experience?`}>
          <p className="mb-3 text-sm font-semibold text-[var(--sc-ivory-soft)]">Does this fit your experience?</p>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Reading fit feedback">
            {fitOptions.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => onFit(option.value)}
                aria-pressed={fit === option.value}
                className={`min-h-11 rounded-xl border px-4 py-2 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sc-gold)] ${fit === option.value ? "border-[var(--sc-line-gold)] bg-[linear-gradient(145deg,rgba(217,182,111,.18),rgba(154,116,220,.06))] text-[var(--sc-gold-bright)] shadow-[0_8px_24px_rgba(217,182,111,.12)]" : "border-[var(--sc-line)] bg-white/[0.02] text-[var(--sc-stone)] hover:bg-white/[0.05]"}`}
              >
                {option.label}
              </button>
            ))}
          </div>
          {fit && <p className="mt-3 text-sm leading-6 text-[var(--sc-stone)]">{feedbackSaved ? "Saved on this device." : "Applied for this session only; device storage could not be updated."} Your response qualifies the interpretation; it does not rewrite your birth data.</p>}
        </section>
        )}
      </div>
    </article>
  );
}

export default function ClarityReadingExperience({ profileId, profileName, model, offline = false }: ClarityReadingExperienceProps) {
  const { tier } = useProductAccess();
  const deeperInterpretationUnlocked = tierAllowsCapability(tier, "interpretation_depth");
  const [depth, setDepth] = useState<ReadingDepth>("standard");
  const [systemsOpen, setSystemsOpen] = useState(false);
  const [selectedPlanetKey, setSelectedPlanetKey] = useState<string | null>(null);
  const focusedPlanet = model.planetaryReadings?.find(reading => reading.key === selectedPlanetKey) ?? model.planetaryReadings?.[0];
  const systemsId = useId();
  const effectiveDepth: ReadingDepth = depth === "deep" && !deeperInterpretationUnlocked ? "standard" : depth;
  const [fits, setFits] = useState<FitMap>(() => {
    if (typeof window === "undefined") return {};
    try {
      return JSON.parse(window.localStorage.getItem(`soulcodex:reading-fit:${profileId}`) ?? "{}") as FitMap;
    } catch {
      return {};
    }
  });
  const [feedbackSaved, setFeedbackSaved] = useState(true);
  const chapters = useMemo(() => buildDepthChapters(model, fits), [model, fits]);

  const changeDepth = (nextDepth: ReadingDepth) => {
    if (nextDepth === "deep" && !deeperInterpretationUnlocked) return;
    setDepth(nextDepth);
  };

  const recordFit = (chapterId: string, fit: ReadingFit) => {
    const next = { ...fits, [chapterId]: fit };
    setFits(next);
    try {
      window.localStorage.setItem(`soulcodex:reading-fit:${profileId}`, JSON.stringify(next));
      setFeedbackSaved(true);
    } catch {
      setFeedbackSaved(false);
    }
  };

  return (
    <main id="main-content" className="mx-auto max-w-6xl px-4 pb-24 pt-28 sm:px-6" aria-labelledby="clarity-reading-title">
      <Link href={getProfilePath(profileId)} className="mb-8 inline-flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm text-[var(--sc-stone)] transition hover:bg-white/5 hover:text-[var(--sc-ivory)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sc-gold)]">
        <ArrowLeft aria-hidden="true" className="h-4 w-4" />
        {offline ? "Local profile and evidence" : "Full profile and evidence"}
      </Link>

      <header className="sca-stage mb-8 max-w-4xl border border-[var(--sc-line-gold)] p-6 sm:p-9"><AstralSeal kind="reading"/>
        <p className="sc-eyebrow mb-3">{offline ? "Offline human-depth reading" : "Human-depth reading"}</p>
        <h1 id="clarity-reading-title" className="sc-display sc-display-gradient mb-5 text-4xl sm:text-6xl lg:text-7xl">{profileName}, let&apos;s follow the pattern into real life.</h1>
        <p className="max-w-3xl text-lg leading-8 text-[var(--sc-stone)]">{model.diamondBrief ?? model.summary}</p>
      </header>

      <SoulSignature key={profileId} signals={model.signals}/>

      <section aria-labelledby="core-synthesis-title" className="sc-panel sc-panel-gold relative mb-6 overflow-hidden p-6 sm:p-9">
        <div
          className="pointer-events-none absolute inset-0 opacity-70"
          aria-hidden="true"
          style={{ background: "radial-gradient(circle at 92% 5%, rgba(154,116,220,.16), transparent 31%), radial-gradient(circle at 14% 100%, rgba(217,182,111,.06), transparent 25%)" }}
        />
        <div className="relative mb-4 flex items-center gap-3 text-[var(--sc-gold-bright)]"><Sparkles aria-hidden="true" className="h-5 w-5" /><span className="text-[11px] font-bold uppercase tracking-[0.18em]">Core synthesis</span></div>
        <h2 id="core-synthesis-title" className="relative mb-4 font-serif text-3xl font-medium text-[var(--sc-ivory)] sm:text-5xl">{model.title}</h2>
        <p className="relative max-w-3xl text-base leading-8 text-[var(--sc-stone)]">{model.groundedAction}</p>
        {model.connectionPrompt && <p className="relative mt-4 leading-7"><strong>Relationships: </strong>{model.connectionPrompt}</p>}
        {model.streetTranslation && <p className="relative mt-4 leading-7"><strong>Street Translation: </strong>{model.streetTranslation}</p>}
        {model.coreContradiction && (
          <div className="relative mt-6 rounded-2xl border border-[rgba(154,116,220,.2)] bg-[rgba(154,116,220,.06)] p-4 sm:p-5" aria-label="Cross-system tension">
            <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.18em] text-[#d6c8f5]">Cross-system tension</p>
            <p className="max-w-3xl leading-7 text-[var(--sc-ivory-soft)]">{model.coreContradiction}</p>
            <p className="mt-3 text-xs leading-5 text-[var(--sc-stone)]">A tension means two supported symbolic themes can coexist. It is not proof of an inner conflict, diagnosis, or fixed identity.</p>
          </div>
        )}
      </section>

      <section className="sc-panel mb-6 p-4 sm:p-6" data-testid="reading-systems-inspector">
        <button type="button" aria-expanded={systemsOpen} aria-controls={systemsId} onClick={() => setSystemsOpen(open => !open)} className="flex w-full min-h-11 cursor-pointer items-center justify-between gap-3 rounded-lg text-left font-semibold text-[var(--sc-ivory)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sc-gold)]">Explore your systems and charts<ChevronDown aria-hidden="true" className={`h-5 w-5 shrink-0 text-[var(--sc-gold)] ${systemsOpen ? "rotate-180" : ""}`} /></button>
        <div id={systemsId} hidden={!systemsOpen} className={systemsOpen ? "mt-4 space-y-4" : "hidden"}>
          <p className="text-sm leading-6 text-[var(--sc-stone)]">These are the admitted results for this saved profile. Calculations and symbolic interpretations are different kinds of information.</p>
          <div className="grid gap-3 sm:grid-cols-3" aria-label="Core system results">
            {[
              { label: "Western Astrology", fields: [["sun", "Sun"], ["moon", "Moon"], ["rising", "Rising"]] },
              { label: "Numerology", fields: [["life-path", "Life Path"], ["expression", "Expression"], ["soul-urge", "Soul Urge"]] },
              { label: "Human Design", fields: [["hd-type", "Type"], ["hd-strategy", "Strategy"], ["hd-authority", "Authority"], ["hd-profile", "Profile"]] },
            ].map(group => (
              <section key={group.label} aria-label={group.label} className="rounded-xl border border-[var(--sc-line)] p-4">
                <h3 className="font-semibold">{group.label}</h3>
                <dl className="mt-3 space-y-3">
                  {group.fields.map(([id, label]) => {
                    const signal = model.signals.find(row => row.id === id);
                    return <div key={id} data-testid={`system-result-${id}`}>
                      <dt className="text-xs text-[var(--sc-stone)]">{label}</dt>
                      <dd className="break-words font-medium">{signal ? signal.value : "Not available in this reading"}</dd>
                      {signal && <dd className="text-xs text-[var(--sc-stone)]">{signal.confidence} · {signal.source}</dd>}
                    </div>;
                  })}
                </dl>
              </section>
            ))}
          </div>
          <SynthesisReflectionInspector connections={model.diamondConnections??[]} signals={model.signals}/>
          <Link href={getProfilePath(profileId)} className="sc-button-secondary inline-flex min-h-11">Open this profile's full charts and evidence</Link>
        {Boolean(model.planetaryReadings?.length) && <section className="mt-4 grid gap-4 sm:grid-cols-2" aria-label="Your planetary placement readings">
        <p className="sm:col-span-2 text-sm leading-6 text-[var(--sc-stone)]">Read shared sign and house themes together, then explore how each planet expresses a different function. These are symbolic reflections, not measured personality traits.</p>
        <div className="sm:col-span-2"><ChartCoverageSummary rows={model.planetaryReadings??[]}/></div>
        {focusedPlanet && <div className="sm:col-span-2 rounded-2xl border border-[var(--sc-line-gold)] bg-[linear-gradient(135deg,rgba(34,48,66,.95),rgba(26,24,41,.96))] p-4 sm:p-6" data-testid="planetary-reading-focus">
          <p className="sc-eyebrow mb-3">Explore an admitted placement</p>
          <PersonalPlanetObservatory readings={model.planetaryReadings ?? []} selected={focusedPlanet.key} onSelect={setSelectedPlanetKey}/>
          <div aria-live="polite" aria-atomic="true" data-testid="planetary-focus-result">
            <p className="text-xs font-semibold text-[var(--sc-gold-bright)]">{focusedPlanet.evidence}</p>
            <h3 className="mt-2 font-serif text-2xl text-[var(--sc-ivory)]">{focusedPlanet.title}</h3>
            {!focusedPlanet.house&&<p className="mt-2 text-sm text-[var(--sc-stone)]">House unresolved. This reflection uses the admitted sign only.</p>}
            <p className="mt-3 text-sm leading-7 text-[var(--sc-ivory-soft)]">{focusedPlanet.meaning}</p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <section className="rounded-xl border border-[rgba(114,216,197,.3)] bg-[rgba(114,216,197,.06)] p-4"><h4 className="mb-2 text-sm font-semibold text-[#c9f2e6]">Possible strength</h4><p className="text-sm leading-6 text-[var(--sc-ivory-soft)]">{focusedPlanet.gift}</p></section>
              <section className="rounded-xl border border-[rgba(217,182,111,.3)] bg-[rgba(217,182,111,.06)] p-4"><h4 className="mb-2 text-sm font-semibold text-[var(--sc-gold-bright)]">Potential tension</h4><p className="text-sm leading-6 text-[var(--sc-ivory-soft)]">{focusedPlanet.tension}</p></section>
            </div>
            <p className="mt-4 border-l-2 border-[var(--sc-gold)] pl-4 text-sm leading-7 text-[var(--sc-ivory)]"><strong>One thing to try: </strong>{focusedPlanet.action}</p>
          </div>
          {deeperInterpretationUnlocked && focusedPlanet.depth && <PlanetaryDepthPanel key={focusedPlanet.key} depth={focusedPlanet.depth} />}
        </div>}
        {model.concentrations?.map(group => <article key={group.label} className="sc-panel p-4"><h2 className="font-semibold">{group.label}</h2><p className="mt-2 text-sm leading-6">{group.explanation}</p></article>)}
        <details className="sm:col-span-2 rounded-2xl border border-[var(--sc-line)] bg-white/[0.025] p-4 sm:p-5" data-testid="planetary-full-library">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 rounded-lg font-semibold text-[var(--sc-ivory)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--sc-gold)]">
            Explore all detailed planetary cards
            <ChevronDown aria-hidden="true" className="h-5 w-5 shrink-0 text-[var(--sc-gold)]" />
          </summary>
          <p className="mt-2 text-sm leading-6 text-[var(--sc-stone)]">Open the full placement library when you want to compare every supported planet. Your focused reading above stays available without scrolling through duplicate interpretations.</p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
        {model.planetaryReadings?.map((reading) => <article key={reading.key} className="sc-panel p-5">
          <p className="sc-eyebrow">{reading.evidence}</p><h2 className="mt-3 font-serif text-2xl">{reading.title}</h2>
          <p className="mt-3 text-sm leading-7 text-[var(--sc-ivory-soft)]">{reading.meaning}</p>
          <p className="mt-3 text-sm leading-7">{reading.gift}</p><p className="mt-3 text-sm leading-7">{reading.tension}</p>
          <h3 className="mt-4 font-semibold">One placement-specific practice</h3><p className="mt-2 text-sm leading-7">{reading.action}</p>
          {deeperInterpretationUnlocked && reading.depth && <PlanetaryDepthPanel depth={reading.depth} />}
        </article>)}
          </div>
        </details>
      </section>}

      {Boolean(model.planetaryReadings?.length) && !model.planetaryReadings?.some((reading) => reading.depth) && <PlanetaryDepthPanel />}

        </div>
      </section>

      <section aria-label="Reading depth" className="mb-6 rounded-2xl border border-[var(--sc-line)] bg-white/[0.035] p-4">
        <p className="mb-3 text-sm font-semibold text-[var(--sc-ivory-soft)]">Choose how far to go</p>
        <div className="grid gap-2 sm:grid-cols-3" role="group" aria-label="Choose reading depth">
          {(["quick", "standard", "deep"] as ReadingDepth[]).map((option) => {
            const locked = option === "deep" && !deeperInterpretationUnlocked;
            return (
              <button
                key={option}
                type="button"
                onClick={() => changeDepth(option)}
                aria-pressed={effectiveDepth === option}
                disabled={locked}
                className={`min-h-11 rounded-xl border px-4 py-2 text-sm font-semibold capitalize transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sc-gold)] ${effectiveDepth === option ? "border-[var(--sc-line-gold)] bg-[linear-gradient(145deg,rgba(217,182,111,.18),rgba(154,116,220,.06))] text-[var(--sc-gold-bright)] shadow-[0_8px_24px_rgba(217,182,111,.12)]" : "border-[var(--sc-line)] bg-white/[0.02] text-[var(--sc-stone)] hover:bg-white/[0.05]"} ${locked ? "cursor-not-allowed opacity-55" : ""}`}
              >
                {option === "quick" ? "Quick insight" : option === "standard" ? "Standard reading" : locked ? "Deep dive · Plus" : "Deep dive"}
              </button>
            );
          })}
        </div>
        {!deeperInterpretationUnlocked ? (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--sc-line-gold)] bg-[rgba(217,182,111,.04)] p-3">
            <p className="m-0 text-xs leading-5 text-[var(--sc-stone)]">Quick and Standard remain available on Free. Soul Codex+ opens the relationship, stress-response, and reflection layers in Deep Dive.</p>
            <Link href="/pricing" className="text-xs font-semibold text-[var(--sc-gold-bright)] no-underline">Open Deep Dive</Link>
          </div>
        ) : null}
      </section>

      {deeperInterpretationUnlocked && effectiveDepth === "deep" && model.summaryProvenance && (
        <section className="mb-6 rounded-2xl border border-[var(--sc-line-gold)] bg-[linear-gradient(145deg,rgba(237,229,215,.08),rgba(34,29,47,.8))] p-5 sm:p-7" aria-label="Saved deeper interpretation" data-testid="diamond-saved-depth-summary">
          <p className="sc-eyebrow mb-3">Soul Codex+ · Saved interpretation</p>
          <h2 className="font-serif text-2xl text-[var(--sc-ivory)] sm:text-3xl">{model.historicalSummary ? "Historical reading · review required" : "Your deeper reading"}</h2>
          <p className="mt-3 text-base leading-8 text-[var(--sc-ivory-soft)]">{model.historicalSummary ?? model.summary}</p>
          <p className="mt-4 border-t border-[var(--sc-line)] pt-3 text-sm leading-6 text-[var(--sc-stone)]" data-testid="diamond-summary-provenance">
            {model.summaryProvenance.status === "references-linked"
              ? `Source trail: ${model.summaryProvenance.linkedReferences} saved evidence reference(s) matched. This supports traceability, not proof of a behavioral claim or that the sources are still current.`
              : "Source trail: a matching evidence record for this saved interpretation is not established. Treat it as a reflection, not a verified personal finding."}
          </p>
          <p className="mt-2 text-sm leading-6 text-[var(--sc-stone)]" data-testid="diamond-summary-input-binding">
            {model.summaryProvenance.inputBinding === "matches"
              ? "Local numerology receipt: saved inputs and narrative match the recorded generation. This is an integrity check, not independent verification of astrology, Human Design, or behavior."
              : model.summaryProvenance.inputBinding === "mismatch" || model.summaryProvenance.inputBinding === "unsupported"
                ? "Local numerology receipt: the saved narrative cannot be matched to its recorded inputs and policy. It is retained here as historical text and excluded from current reading chapters."
                : "Local numerology receipt: not established for this saved narrative. No exact source-input match is claimed."}
          </p>
          <p className="mt-2 text-sm leading-6 text-[var(--sc-stone)]" data-testid="diamond-summary-currency">
            {model.summaryProvenance.generatedAt
              ? `Narrative generated (UTC): ${model.summaryProvenance.generatedAt}. `
              : "Narrative generation time is not established. "}
            {model.summaryProvenance.profileUpdateRelation === "updated-after-generation"
              ? "The saved profile was updated after this narrative was generated. Review its source inputs before relying on the interpretation."
              : model.summaryProvenance.profileUpdateRelation === "no-later-update-recorded"
                ? "No later profile update is recorded. This does not establish that the original source inputs or interpretation remain current."
                : "A comparable profile-update timestamp is unavailable. Source-input currency cannot be established."}
          </p>
        </section>
      )}

      <section aria-label="Human-depth reading chapters" className="mb-6 grid gap-5">
        {model.protectiveFunctionAvailable === false && (
          <aside className="rounded-xl border border-[var(--sc-line)] p-4 text-sm leading-6 text-[var(--sc-stone)]" aria-label="Protective function unavailable">
            <strong className="block text-[var(--sc-ivory-soft)]">Protective function not established</strong>
            {model.protectiveFunction}
          </aside>
        )}
        <SoulJourneyNavigator key={profileId} chapters={chapters} renderChapter={(id)=>{
          const chapter=chapters.find(c=>c.id===id);
          return chapter?<DepthChapterCard key={chapter.id} chapter={chapter} depth={effectiveDepth} fit={fits[chapter.id]} feedbackSaved={feedbackSaved} onFit={(fit)=>recordFit(chapter.id,fit)}/>:null;
        }}/>
      </section>

      <section aria-labelledby="evidence-title" className="rounded-2xl border border-[var(--sc-line)] bg-white/[0.035] p-5 sm:p-6">
        <div className="mb-4 flex items-center gap-2 text-[var(--sc-teal)]"><ShieldCheck aria-hidden="true" className="h-5 w-5" /><h2 id="evidence-title" className="font-semibold text-[var(--sc-ivory)]">Evidence Trace</h2></div>
        <p className="mb-4 text-sm leading-6 text-[var(--sc-stone)]">The reading stays human-first. Sources, confidence, and unresolved limits remain available here when you want the receipts.</p>
        <details className="group rounded-xl border border-[var(--sc-line)] bg-black/20 p-4">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 rounded-lg text-sm font-semibold text-[var(--sc-ivory-soft)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--sc-gold)]">View Evidence Trace<ChevronDown aria-hidden="true" className="h-4 w-4 text-[var(--sc-gold)] transition group-open:rotate-180" /></summary>
          <div className="pt-4">
            <EvidenceConstellation key={profileId} signals={model.signals}/>
            {model.signals.length > 0 ? <ul className="mb-5 grid gap-2 sm:grid-cols-2" aria-label="Reading evidence signals">{model.signals.map((signal) => <li key={signal.id} className={`rounded-xl border px-3 py-2.5 text-sm ${confidenceClass[signal.confidence]}`}><div><span className="font-semibold">{signal.label}:</span> {signal.value}</div><div className="mt-1 text-xs opacity-70">{signal.confidence} · {signal.source}</div></li>)}</ul> : <p className="mb-5 text-[var(--sc-stone)]">No supported summary signals are available.</p>}
            <h3 className="mb-2 text-sm font-semibold text-[var(--sc-ivory-soft)]">Limits and corrections</h3>
            <ul className="space-y-2 text-sm leading-6 text-[var(--sc-stone)]">{model.limitations.map((limitation) => <li key={limitation} className="flex gap-2"><span aria-hidden="true" className="text-[var(--sc-gold)]">•</span><span>{limitation}</span></li>)}</ul>
          </div>
        </details>
      </section>
    </main>
  );
}
