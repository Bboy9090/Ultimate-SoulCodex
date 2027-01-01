import AureonAvatar, { type AureonState } from "@/components/AureonAvatar";
import CosmicComparisonOrbit from "@/components/CosmicComparisonOrbit";
import { SoulInteractive, SoulReveal, SoulStagger, SoulStaggerItem } from "@/components/SoulMotion";
import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearch } from "wouter";
import { ArrowLeft, ChevronLeft, ChevronRight, HeartHandshake, Sparkles } from "lucide-react";
import Navigation from "../components/navigation";
import EvidenceLimitations from "../components/EvidenceLimitations";
import FeatureState from "../components/FeatureState";
import { useActiveProfile } from "../hooks/useActiveProfile";
import { buildCompatibilityProfilePayload } from "../lib/compatibilityProfilePayload";
import { compatibilityLink, connectionComparableSunSign, connectionPlacementReflection, findConnectionById, hasComparableConnectionData, loadConnections, placementLabel, type SavedConnection } from "../lib/connectionRepository";
import { circleViewerPlacements } from "../lib/soulCircleClient";
import type { AtlasSign } from "../lib/astrologyAtlas";
import { compareFriendCharts, circleRelationshipStory } from "../lib/friendChartCompatibility";
import { apiFetch } from "../lib/queryClient";
import { useProductAccess } from "../hooks/useProductAccess";
import { tierAllowsCapability } from "@shared/product-access";

const SIGNS = [
  "Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo",
  "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces",
];

type PersonComparisonResult = {
  available: boolean;
  evidenceMode: "verified" | "symbolic" | "unavailable";
  savedSunEvidenceMode?: "verified" | "symbolic" | "unavailable";
  evidenceLabel?: string;
  reason?: string;
  person: { name: string; sunSign: string | null };
  dimensions: null | {
    romantic: number;
    chemistry: number;
    mentalFriendship: number;
    growth: number;
  };
  interpretation: null | {
    headline: string;
    why: string;
    tension?: string | null;
  };
  excludedLayers?: string[];
  formula?: {
    layers?: string[];
    inputs?: Record<string, unknown>;
  };
};

const DIMENSIONS = [
  { key: "romantic", label: "Romantic connection", detail: "Partnership themes, emotional fit, trust, steadiness, and symbolic relationship flow." },
  { key: "chemistry", label: "Chemistry & attraction", detail: "Symbolic magnetism, activation, intensity, and attraction." },
  { key: "mentalFriendship", label: "Communication & friendship", detail: "Conversation, mental rhythm, social ease, curiosity, and day-to-day rapport." },
  { key: "growth", label: "Growth & repair", detail: "Friction, adaptation, recurring lessons, boundaries, and repair pressure." },
] as const;

function symbolicBand(score: number): string {
  if (score >= 80) return "strong resonance";
  if (score >= 65) return "supportive resonance";
  if (score >= 50) return "mixed resonance";
  return "more adjustment";
}

function dimensionPunchline(
  key: (typeof DIMENSIONS)[number]["key"],
  score: number,
): string {
  const strong = score >= 80;
  const supportive = score >= 65;
  const mixed = score >= 50;
  const copy = {
    romantic: strong
      ? "This connection wants steadiness, trust, and room to deepen."
      : supportive
        ? "There is relationship potential here, but consistency matters."
        : mixed
          ? "The bond can work, but emotional rhythm may need negotiation."
          : "This pairing may ask for more adjustment than ease.",
    chemistry: strong
      ? "The pull is immediate. The question is whether intensity can stay grounded."
      : supportive
        ? "There is noticeable attraction without needing constant friction."
        : mixed
          ? "Chemistry may come in waves instead of staying constant."
          : "Attraction may need context, timing, or shared experience to build.",
    mentalFriendship: strong
      ? "Conversation can move fast here without losing the thread."
      : supportive
        ? "You can usually find common ground if both people stay curious."
        : mixed
          ? "Communication may click in some areas and miss in others."
          : "Different mental rhythms may require more translation than usual.",
    growth: strong
      ? "This connection can challenge both people without automatically destabilizing them."
      : supportive
        ? "There is useful friction here if repair stays mutual."
        : mixed
          ? "Growth is possible, but recurring pressure points may need explicit repair."
          : "This pairing may expose hard lessons faster than either person prefers.",
  } as const;
  return copy[key];
}

function placementComparisonLine(
  yours: { sign: AtlasSign; house?: number },
  theirs: { sign: AtlasSign; house?: number },
): { label: string; text: string } {
  if (yours.house === undefined || theirs.house === undefined) {
    return yours.sign === theirs.sign
      ? { label: "Shared sign style", text: "The saved signs suggest a familiar symbolic style. The house comparison is unavailable." }
      : { label: "Different sign styles", text: "Explore the two symbolic styles without assuming a difference in life areas. The house comparison is unavailable." };
  }
  if (yours.sign === theirs.sign && yours.house === theirs.house) {
    return {
      label: "Instant familiarity",
      text: "Same style, same life area. This part of the connection may feel obvious before either person explains it.",
    };
  }
  if (yours.sign === theirs.sign) {
    return {
      label: "Same language, different stage",
      text: "You approach this planet in a similar style, but it gets activated in different parts of life.",
    };
  }
  if (yours.house === theirs.house) {
    return {
      label: "Same arena, different moves",
      text: "The same life area matters to both of you, but your instincts for handling it can be noticeably different.",
    };
  }
  return {
    label: "Contrast",
    text: "Different style, different arena. This can create fascination, confusion, or useful perspective depending on the moment.",
  };
}

function profileName(profile: any) {
  return profile?.name || profile?.firstName || profile?.codename || "Your saved Identity";
}

function apiErrorMessage(status: number, payload: any) {
  if (status === 404 || status === 410) {
    return "Compatibility API contract mismatch. This app is connected to a backend that does not expose the required comparison route.";
  }
  if (status >= 500) return "Compatibility is temporarily unavailable on the server.";
  return payload?.message || "This comparison could not be generated.";
}

export default function CompatibilityPersonPage() {
  const active = useActiveProfile();
  const search = useSearch();
  const p = active.profile;
  const [savedPeople, setSavedPeople] = useState(loadConnections);
  useEffect(() => {
    const refresh = () => setSavedPeople(loadConnections());
    window.addEventListener("storage", refresh);
    window.addEventListener("soulcodex:connections-updated", refresh);
    return () => {
      window.removeEventListener("storage", refresh);
      window.removeEventListener("soulcodex:connections-updated", refresh);
    };
  }, []);
  const selected = findConnectionById(savedPeople, new URLSearchParams(search).get("connection"));
  // Private React state boundary only: never sent or persisted. A correction
  // under the same profile id must replace the old result and request scope.
  const scope = JSON.stringify([active.status, p?.id, p?.updatedAt, p?.birthEvidenceInput, buildCompatibilityProfilePayload(p), search, selected]);
  return <CompatibilityPersonView key={scope} active={active} search={search} savedPeople={savedPeople} />;
}

function CompatibilityPersonView({ active, search, savedPeople }: { active: ReturnType<typeof useActiveProfile>; search: string; savedPeople: SavedConnection[] }) {
  const { profile, isLoading: profileLoading, isCorrupted, reason: profileError } = active;
  const pendingRequest = useRef<AbortController | null>(null);
  useEffect(() => () => pendingRequest.current?.abort(), []);
  const { tier } = useProductAccess();
  const deeperInterpretationUnlocked = tierAllowsCapability(tier, "interpretation_depth");
  const compatibilityProfile = useMemo(() => buildCompatibilityProfilePayload(profile), [profile]);
  const initial = new URLSearchParams(search);
  const initialConnection = findConnectionById(savedPeople, initial.get("connection"));
  const comparablePeople = savedPeople.filter(hasComparableConnectionData);
  const currentIndex = comparablePeople.findIndex(row => row.id === initialConnection?.id);
  const previousPerson = currentIndex > 0 ? comparablePeople[currentIndex - 1] : undefined;
  const nextPerson = currentIndex >= 0 ? comparablePeople[currentIndex + 1] : undefined;
  const [name, setName] = useState(() => initialConnection?.name ?? "");
  const [sunSign, setSunSign] = useState(() => initialConnection ? connectionComparableSunSign(initialConnection) ?? "" : "");
  const [result, setResult] = useState<PersonComparisonResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [selectedDimension, setSelectedDimension] = useState<(typeof DIMENSIONS)[number]["key"] | null>(null);
  const dimensionScores = result?.dimensions ?? null;
  const aureonState: AureonState = error || (result && !result.available)
    ? "warning"
    : loading
      ? "focusing"
      : selectedDimension
        ? "explaining"
        : result?.available
          ? "confirming"
          : initialConnection
            ? "comparing"
            : "observing";

  const yourPlacements = useMemo(
    () => circleViewerPlacements((profile as any)?.verifiedAstrologyData ?? profile?.astrologyData),
    [profile],
  );
  const friendPlacements = initialConnection?.placements ?? [];
  const placementComparisons = yourPlacements
    .flatMap((placement) => {
      const friend = friendPlacements.find((row) => row.key === placement.key);
      return friend ? [{ yours: placement, theirs: friend }] : [];
    });
  const friendChartComparison = compareFriendCharts(
    yourPlacements,
    friendPlacements,
  );

  const visibleFriendshipPerspectives = deeperInterpretationUnlocked
    ? friendChartComparison.friendshipPerspectives
    : friendChartComparison.friendshipPerspectives.slice(0, 1);
  const visibleConversationMoments = deeperInterpretationUnlocked
    ? friendChartComparison.conversationMoments
    : friendChartComparison.conversationMoments.slice(0, 2);

  const story = circleRelationshipStory(deeperInterpretationUnlocked ? friendChartComparison.friendshipMatches : friendChartComparison.friendshipMatches.slice(0, 1));

  const placementSignalCounts = placementComparisons.reduce<Record<string, number>>((counts, { yours, theirs }) => {
    const label = placementComparisonLine(yours, theirs).label;
    counts[label] = (counts[label] ?? 0) + 1;
    return counts;
  }, {});

  async function runComparison() {
    if (!profile || !sunSign) return;
    pendingRequest.current?.abort();
    const controller = new AbortController();
    pendingRequest.current = controller;

    setLoading(true);
    setError("");
    setResult(null);

    try {
      const response = await apiFetch("/api/compatibility/person", {
        method: "POST",
        signal: controller.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          profile: compatibilityProfile,
          otherPerson: {
            name: name.trim() || "This person",
            sunSign,
          },
        }),
      });
      const payload = await response.json().catch(() => ({}));
      if (controller.signal.aborted || pendingRequest.current !== controller) return;
      const normalizedPayload = payload && typeof payload === "object"
        ? { ...payload, reason: payload.reason ?? payload.message }
        : payload;
      setResult(normalizedPayload);
      if (!response.ok && response.status !== 422) {
        setError(apiErrorMessage(response.status, payload));
      }
    } catch (cause) {
      if (controller.signal.aborted || pendingRequest.current !== controller) return;
      setError(
        cause instanceof TypeError
          ? "Compatibility could not reach the server. Check your connection and try again."
          : cause instanceof Error
            ? cause.message
            : "This comparison could not be generated.",
      );
    } finally {
      if (!controller.signal.aborted && pendingRequest.current === controller) { pendingRequest.current = null; setLoading(false); }
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await runComparison();
  }

  if (profileLoading) {
    return (
      <div className="sc-app-shell">
        <Navigation />
        <main className="sc-page">
          <FeatureState kind="loading" title="Loading Identity" description="Opening the saved profile used by Compatibility." />
        </main>
      </div>
    );
  }

  if (isCorrupted) {
    return (
      <div className="sc-app-shell">
        <Navigation />
        <main className="sc-page">
          <FeatureState kind="error" title="Your saved profile needs attention" description={profileError || "Compatibility will not guess from a corrupted profile."} />
          <Link href="/create" className="sc-button-primary mt-4">Create profile</Link>
        </main>
      </div>
    );
  }

  if (initial.has("connection") && !initialConnection) {
    return <div className="sc-app-shell"><Navigation/><main className="sc-page max-w-3xl"><section className="sc-panel p-6"><h1 className="font-serif text-3xl">Saved person unavailable</h1><p className="mt-3">This person is no longer available on this device. Choose a saved person to continue; no previous comparison is retained.</p><Link href="/connections" className="sc-button-primary mt-4">Back to People</Link></section></main></div>;
  }
  if (!profile) {
    return (
      <div className="sc-app-shell">
        <Navigation />
        <main className="sc-page max-w-3xl">
          <section className="sc-panel sc-panel-gold p-8 text-center">
            <HeartHandshake className="mx-auto h-10 w-10 text-[var(--sc-gold)]" />
            <h1 className="mt-5 font-serif text-4xl font-semibold">Create your Identity first</h1>
            <p className="mx-auto mt-3 max-w-xl text-[var(--sc-stone)]">
              Compare-a-person reuses the same saved profile as the rest of Soul Codex. You should never have to re-enter your own birth data here.
            </p>
            <Link href="/create" className="sc-button-primary mt-6">Create profile</Link>
          </section>
        </main>
      </div>
    );
  }

  return (
    <div className="sc-app-shell">
      <Navigation />
      <main className="sc-page max-w-6xl">
        <Link href="/compatibility" className="inline-flex items-center gap-2 text-sm text-[var(--sc-stone)] hover:text-[var(--sc-ivory)]">
          <ArrowLeft size={16} /> Back to Compatibility
        </Link>

        {currentIndex >= 0 && initialConnection && <SoulReveal>
          <nav className="sc-people-deck sc-panel mt-4 p-3" aria-label="Switch saved comparison" data-testid="saved-comparison-switcher">
            <div className="flex items-center justify-between gap-2">
              {previousPerson ? <Link href={compatibilityLink(previousPerson)} className="sc-button-secondary sc-people-step" aria-label={`Previous comparison: ${previousPerson.name}`}><ChevronLeft aria-hidden="true" className="h-5 w-5"/></Link> : <button type="button" className="sc-button-secondary sc-people-step" disabled aria-label="Previous comparison unavailable"><ChevronLeft aria-hidden="true" className="h-5 w-5"/></button>}
              <div className="min-w-0 text-center"><strong className="block break-words text-lg" data-testid="saved-comparison-person">{initialConnection.name}</strong><p className="text-xs text-[var(--sc-stone)]">{currentIndex+1} of {comparablePeople.length} comparable saved people</p></div>
              {nextPerson ? <Link href={compatibilityLink(nextPerson)} className="sc-button-secondary sc-people-step" aria-label={`Next comparison: ${nextPerson.name}`}><ChevronRight aria-hidden="true" className="h-5 w-5"/></Link> : <button type="button" className="sc-button-secondary sc-people-step" disabled aria-label="Next comparison unavailable"><ChevronRight aria-hidden="true" className="h-5 w-5"/></button>}
            </div>
            <details className="mt-2"><summary className="min-h-11 cursor-pointer py-2 text-sm font-semibold">Choose another saved person</summary><ul className="sc-people-roster space-y-1">{comparablePeople.map(row=><li key={row.id}><Link className="sc-people-choice no-underline" href={compatibilityLink(row)} aria-current={row.id===initialConnection.id ? "page" : undefined}>{row.name}</Link></li>)}</ul></details>
            <Link href="/connections" className="sc-button-ghost min-h-11">Manage saved people</Link>
          </nav>
        </SoulReveal>}
        <SoulReveal>
        <header className={initialConnection ? "mt-4 max-w-4xl sc-saved-comparison-hero" : "mt-7 max-w-4xl"}>
          <div className="sc-eyebrow">Compare a person</div>
          <h1 className="mt-4 font-serif text-[clamp(3rem,7vw,5.5rem)] font-medium leading-[.97] tracking-[-.04em] text-[var(--sc-ivory)]">
            {initialConnection ? `You & ${initialConnection.name}` : "One person. Four signals. No universal verdict."}
          </h1>
          <p className="sc-lede mt-3">Explore the shared chart details you actually have. A friend's manually entered placements are not independently verified.</p>
          <p className="mt-2 flex items-center gap-2 break-words text-sm font-semibold text-[var(--sc-gold-bright)]" data-testid="comparison-active-identity">
            <HeartHandshake aria-hidden="true" className="h-4 w-4 shrink-0" />{profileName(profile)} stays loaded.
          </p>
          <details className="mt-2 text-sm leading-6 text-[var(--sc-stone)]">
            <summary className="min-h-11 cursor-pointer py-2 font-semibold">What this comparison uses</summary>
            <p>The four-dimension model uses a privacy-minimized Sun comparison. Matching saved planetary signs are explored locally; houses are compared only when both are known.</p>
            <p className="mt-2">Your name, birth date, birth location, biography, Moon, Rising, and Human Design are not included in this Compatibility request.</p>
          </details>
        </header>
        </SoulReveal>

        {initialConnection && friendPlacements.length > 0 ? (
          <SoulReveal>
          <section className="mt-8 sc-panel sc-panel-gold p-5 sm:p-6" data-testid="friend-placement-comparison">
            <div className="mb-5">
              <AureonAvatar state={selectedDimension ? "explaining" : "comparing"} />
              <p className="sc-eyebrow">Chart-to-chart</p>
              <h2 className="mt-2 font-serif text-3xl font-semibold">{profileName(profile)} + {initialConnection.name}</h2>
              <p className="mt-2 max-w-3xl text-sm leading-6 text-[var(--sc-stone)]">
                A placement-by-placement comparison using only chart details saved for both people. Friend entries may be manual rather than independently verified; missing planets stay missing.
              </p>
            </div>

            {placementComparisons.length ? (
              <div className="space-y-4">
                {story && <section className="rounded-2xl border border-[var(--sc-line-gold)] p-4" aria-label="Friendship at a glance">
                  <h3 className="font-serif text-xl text-[var(--sc-ivory)]">At a glance</h3>
                  <dl className="mt-3 grid gap-3 md:grid-cols-2">
                    <div><dt className="font-semibold">Potential strength</dt><dd className="mt-1 text-sm leading-6">{story.connection}</dd></div>
                    <div><dt className="font-semibold">Different approaches</dt><dd className="mt-1 text-sm leading-6">{story.difference}</dd></div>
                    <div><dt className="font-semibold">Possible friction</dt><dd className="mt-1 text-sm leading-6">{story.friction}</dd></div>
                    <div><dt className="font-semibold">Try this</dt><dd className="mt-1 text-sm leading-6">{story.action}</dd></div>
                  </dl>
                  <p className="mt-3 text-xs text-[var(--sc-stone)]">Symbolic reflection from your verified signs and their manually saved signs. It does not predict either person’s behavior.</p>
                </section>}
                {visibleConversationMoments.length ? (
                  <section className="rounded-2xl border border-[var(--sc-line-gold)] bg-[linear-gradient(140deg,rgba(217,182,111,.07),rgba(154,116,220,.035))] p-5 sm:p-6" data-testid="friend-conversation-lab" aria-labelledby="friend-conversation-lab-title">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="sc-eyebrow">Soul Circle · Conversation Lab</p>
                        <h3 id="friend-conversation-lab-title" className="mt-2 font-serif text-2xl text-[var(--sc-ivory)]">A reading worth talking about</h3>
                      </div>
                      <span className="rounded-full border border-[var(--sc-line-gold)] px-3 py-1.5 text-xs text-[var(--sc-gold-bright)]">
                        {friendChartComparison.friendshipCoverage.matched}/4 shared friendship placements
                      </span>
                    </div>
                    <p className="mt-3 max-w-3xl text-sm leading-6 text-[var(--sc-ivory-soft)]">
                      Compare a memory, not a relationship rating. Each question starts from a placement saved for both of you. Answer separately, swap perspectives, and notice where your real experience agrees or disagrees.
                    </p>
                    <div className="mt-5 grid gap-4 md:grid-cols-2">
                      {visibleConversationMoments.map((moment) => (
                        <article key={moment.key} className="rounded-xl border border-white/10 bg-black/15 p-4" data-testid={`friend-conversation-${moment.key}`}>
                          <h4 className="font-serif text-xl text-[var(--sc-ivory)]">{moment.label}</h4>
                          <p className="mt-2 text-xs leading-5 text-[var(--sc-stone)]">{moment.basis}</p>
                          <p className="mt-3 text-sm leading-6 text-[var(--sc-ivory-soft)]">{moment.opening}</p>
                          <p className="mt-4 text-base font-semibold leading-7 text-[var(--sc-gold-bright)]">{moment.question}</p>
                          <p className="mt-3 text-sm leading-6 text-[var(--sc-stone)]">{moment.followUp}</p>
                        </article>
                      ))}
                    </div>
                    {!deeperInterpretationUnlocked && friendChartComparison.conversationMoments.length > visibleConversationMoments.length ? (
                      <p className="mt-4 text-sm leading-6 text-[var(--sc-stone)]" data-testid="friend-conversation-plus-boundary">
                        Free includes two conversation starters. <Link href="/pricing" className="font-semibold text-[var(--sc-gold-bright)]">Soul Codex+</Link> opens the remaining supported friendship topics.
                      </p>
                    ) : null}
                    <p className="mt-4 text-xs leading-5 text-[var(--sc-stone)]">
                      These are invitations to talk, not psychological assessments, proof of another person's feelings, or a prediction. No answers are collected or shared by this section.
                    </p>
                  </section>
                ) : null}

                <div className="grid gap-3 sm:grid-cols-2" data-testid="friend-placement-snapshot">
                  <div className="rounded-2xl border border-[var(--sc-line-gold)] bg-[rgba(217,182,111,.035)] p-4">
                    <p className="text-[10px] font-bold uppercase tracking-[.12em] text-[var(--sc-stone)]">Shared chart coverage</p>
                    <p className="mt-2 font-serif text-3xl text-[var(--sc-gold-bright)]">{friendChartComparison.overallCoverage.matched} matched</p>
                    <p className="mt-1 text-xs text-[var(--sc-stone)]">{friendChartComparison.overallCoverage.matched} of {friendChartComparison.overallCoverage.available} shared chart keys overlap</p>
                    <p className="mt-2 text-xs leading-5 text-[var(--sc-stone)]">Counts matching saved planetary or supporting-point keys, not a relationship rating or forecast.</p>
                  </div>
                  <div className="rounded-2xl border border-[var(--sc-line-gold)] bg-[rgba(217,182,111,.035)] p-4" data-testid="friendship-chart-score">
                    <p className="text-[10px] font-bold uppercase tracking-[.12em] text-[var(--sc-stone)]">Friendship themes</p>
                    <p className="mt-2 font-serif text-3xl text-[var(--sc-gold-bright)]">{friendChartComparison.friendshipCoverage.matched} of 4</p>
                    <p className="mt-1 text-xs text-[var(--sc-stone)]">{friendChartComparison.friendshipCoverage.matched} of 4 friendship placements available on both charts</p>
                    <p className="mt-2 text-xs leading-5 text-[var(--sc-stone)]">Moon · emotional rhythm; Mercury · communication; Venus · affection and values; Jupiter · mutual growth.</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {friendChartComparison.friendshipMatches.map((match) => (
                        <span key={match.key} className="rounded-full border border-[var(--sc-line)] px-2.5 py-1 text-xs text-[var(--sc-ivory-soft)]">
                          {placementLabel(match.key as Parameters<typeof placementLabel>[0])} · {match.signal}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
                <section className="rounded-2xl border border-[var(--sc-line-gold)] bg-[rgba(217,182,111,.035)] p-5" data-testid="friend-deep-reading">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-[.12em] text-[var(--sc-gold)]">Aureon · deeper friendship read</p>
                      <h3 className="mt-2 font-serif text-2xl text-[var(--sc-ivory)]">{friendChartComparison.guideSummary.headline}</h3>
                    </div>
                    <span className="rounded-full border border-[var(--sc-line-gold)] px-3 py-1 text-xs font-semibold text-[var(--sc-gold-bright)]">
                      Evidence: {friendChartComparison.friendshipCoverage.matched}/4 friendship placements
                    </span>
                  </div>
                  <p className="mt-3 text-sm leading-6 text-[var(--sc-ivory-soft)]">{friendChartComparison.guideSummary.streetTranslation}</p>
                  <div className="mt-4 grid gap-3 md:grid-cols-2">
                    <div className="rounded-xl border border-[rgba(114,216,197,.18)] bg-[rgba(114,216,197,.035)] p-4">
                      <p className="text-[10px] font-bold uppercase tracking-[.12em] text-[var(--sc-teal)]">One theme to explore</p>
                      <p className="mt-2 text-sm leading-6 text-[var(--sc-ivory-soft)]">{friendChartComparison.guideSummary.strength}</p>
                    </div>
                    <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-4">
                      <p className="text-[10px] font-bold uppercase tracking-[.12em] text-amber-400">Watch point</p>
                      <p className="mt-2 text-sm leading-6 text-[var(--sc-ivory-soft)]">{friendChartComparison.guideSummary.watchPoint}</p>
                    </div>
                  </div>
                </section>

                {visibleFriendshipPerspectives.length ? (
                  <section className="space-y-3" data-testid="friend-two-way-perspectives">
                    <div>
                      <p className="sc-eyebrow">Two-way perspective</p>
                      <h3 className="mt-2 font-serif text-2xl text-[var(--sc-ivory)]">How the friendship can feel from each side</h3>
                      <p className="mt-2 text-xs leading-5 text-[var(--sc-stone)]">
                        These interpretations use only Moon, Mercury, Venus, and Jupiter placements saved on both charts. They are symbolic reflections, not claims about either person's private thoughts.
                      </p>
                    </div>
                    {visibleFriendshipPerspectives.map((insight) => (
                      <article key={insight.key} className="rounded-2xl border border-[var(--sc-line)] bg-black/10 p-4">
                        <h4 className="font-serif text-xl text-[var(--sc-ivory)]">{insight.label}</h4>
                        <div className="mt-3 grid gap-3 lg:grid-cols-2">
                          <div className="rounded-xl border border-[rgba(217,182,111,.18)] bg-[rgba(217,182,111,.035)] p-4">
                            <p className="text-[10px] font-bold uppercase tracking-[.12em] text-[var(--sc-gold)]">How you may experience {initialConnection.name}</p>
                            <p className="mt-2 text-sm leading-6 text-[var(--sc-ivory-soft)]">{insight.youExperienceThem}</p>
                          </div>
                          <div className="rounded-xl border border-[rgba(114,216,197,.18)] bg-[rgba(114,216,197,.035)] p-4">
                            <p className="text-[10px] font-bold uppercase tracking-[.12em] text-[var(--sc-teal)]">How {initialConnection.name} may experience you</p>
                            <p className="mt-2 text-sm leading-6 text-[var(--sc-ivory-soft)]">{insight.theyExperienceYou}</p>
                          </div>
                        </div>
                        <div className="mt-3 grid gap-3 md:grid-cols-3">
                          <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
                            <p className="text-[10px] font-bold uppercase tracking-[.1em] text-[var(--sc-stone)]">Strength</p>
                            <p className="mt-1 text-xs leading-5 text-[var(--sc-ivory-soft)]">{insight.strength}</p>
                          </div>
                          <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
                            <p className="text-[10px] font-bold uppercase tracking-[.1em] text-[var(--sc-stone)]">Friction</p>
                            <p className="mt-1 text-xs leading-5 text-[var(--sc-ivory-soft)]">{insight.watchPoint}</p>
                          </div>
                          <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
                            <p className="text-[10px] font-bold uppercase tracking-[.1em] text-[var(--sc-stone)]">Repair move</p>
                            <p className="mt-1 text-xs leading-5 text-[var(--sc-ivory-soft)]">{insight.repair}</p>
                          </div>
                        </div>
                      </article>
                    ))}
                  </section>
                ) : null}

                {!deeperInterpretationUnlocked && friendChartComparison.friendshipPerspectives.length > visibleFriendshipPerspectives.length ? (
                  <section className="rounded-2xl border border-[var(--sc-line-gold)] bg-[rgba(217,182,111,.035)] p-5" data-testid="friend-plus-depth-gate">
                    <p className="text-[10px] font-bold uppercase tracking-[.12em] text-[var(--sc-gold)]">Free clarity · Plus depth</p>
                    <h3 className="mt-2 font-serif text-2xl text-[var(--sc-ivory)]">You have the core friendship read. Plus opens the rest of the two-way layers.</h3>
                    <p className="mt-3 text-sm leading-6 text-[var(--sc-stone)]">
                      Free keeps the strongest shared lane, the main watch point, and one two-way perspective. Soul Codex+ expands the remaining emotional, communication, affection, and growth perspectives when those placements exist on both charts.
                    </p>
                    <Link href="/pricing" className="mt-4 inline-flex text-sm font-semibold text-[var(--sc-gold-bright)] no-underline hover:text-white">
                      Open deeper relationship layers
                    </Link>
                  </section>
                ) : null}

                <div className="rounded-2xl border border-[var(--sc-line)] bg-white/[0.02] p-4">
                  <p className="text-[10px] font-bold uppercase tracking-[.12em] text-[var(--sc-stone)]">Connection pattern</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {Object.entries(placementSignalCounts).map(([label, count]) => (
                      <span key={label} className="rounded-full border border-[var(--sc-line-gold)] bg-[rgba(217,182,111,.035)] px-3 py-1.5 text-xs font-semibold text-[var(--sc-gold-bright)]">
                        {label} · {count}
                      </span>
                    ))}
                  </div>
                  <p className="mt-3 text-xs leading-5 text-[var(--sc-stone)]">
                    Counts describe only rows present on both charts. Missing placements stay missing.
                  </p>
                </div>
                <p className="text-xs leading-5 text-[var(--sc-stone)]">
                  Signals describe matching signs, elements, modes, or different symbolic approaches. Exact degree-based aspects are not inferred; house comparisons require a known house on both sides.
                </p>
                <CosmicComparisonOrbit pairs={placementComparisons.map(({ yours, theirs }) => ({
                  key: yours.key, label: placementLabel(theirs.key),
                  yours: { sign: yours.sign, house: yours.house },
                  theirs: { sign: theirs.sign, house: theirs.house },
                }))} />
                {placementComparisons.map(({ yours, theirs }) => {
                  const yourMeaning = connectionPlacementReflection({ key: theirs.key, sign: yours.sign, house: yours.house });
                  const theirMeaning = connectionPlacementReflection(theirs);
                  const comparison = placementComparisonLine(yours, theirs);
                  const chartMatch = friendChartComparison.matches.find((match) => match.key === yours.key);
                  return (
                    <article key={yours.key} className="rounded-2xl border border-[var(--sc-line)] bg-black/10 p-4" data-testid={`friend-placement-${yours.key}`}>
                      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                        <h3 className="font-serif text-xl text-[var(--sc-ivory)]">{placementLabel(theirs.key)}</h3>
                        <span className="rounded-full border border-[var(--sc-line-gold)] px-3 py-1 text-xs font-semibold text-[var(--sc-gold-bright)]">
                          {chartMatch ? `${chartMatch.signal} · ` : ""}{comparison.label}
                        </span>
                      </div>
                      <div className="grid gap-3 md:grid-cols-2">
                        <div className="rounded-xl border border-[rgba(217,182,111,.18)] bg-[rgba(217,182,111,.035)] p-4">
                          <p className="text-[10px] font-bold uppercase tracking-[.12em] text-[var(--sc-gold)]">You</p>
                          <h4 className="mt-1 font-serif text-lg">{yours.sign} · {yours.house === undefined ? "House unknown" : `House ${yours.house}`}</h4>
                          <p className="mt-1 text-[10px] font-bold uppercase tracking-[.1em] text-[var(--sc-gold)]">{yourMeaning.feedLabel}</p>
                          <p className="mt-2 text-sm leading-6 text-[var(--sc-ivory-soft)]">{yourMeaning.headline}</p>
                        </div>
                        <div className="rounded-xl border border-[rgba(114,216,197,.18)] bg-[rgba(114,216,197,.035)] p-4">
                          <p className="text-[10px] font-bold uppercase tracking-[.12em] text-[var(--sc-teal)]">{initialConnection.name}</p>
                          <h4 className="mt-1 font-serif text-lg">{theirs.sign} · {theirs.house === undefined ? "House unknown" : `House ${theirs.house}`}</h4>
                          <p className="mt-1 text-[10px] font-bold uppercase tracking-[.1em] text-[var(--sc-teal)]">{theirMeaning.feedLabel}</p>
                          <p className="mt-2 text-sm leading-6 text-[var(--sc-ivory-soft)]">{theirMeaning.headline}</p>
                        </div>
                      </div>
                      <p className="mt-3 rounded-xl border border-white/[0.06] bg-white/[0.02] p-3 text-sm leading-6 text-[var(--sc-stone)]">{comparison.text}</p>
                    </article>
                  );
                })}
              </div>
            ) : (
              <p className="text-sm leading-6 text-[var(--sc-stone)]">
                This friend has saved placements, but none overlap with your currently verified planetary signs. Soul Codex will not invent the missing side just to fill the comparison.
              </p>
            )}
          </section>
          </SoulReveal>
        ) : null}

        <SoulReveal>
        <section className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,.8fr)_minmax(0,1.2fr)]">
          <form onSubmit={submit} className="sc-panel p-6" aria-label="Compare a person">
            <div className="flex items-center gap-3">
              <span className="sc-icon-well"><Sparkles size={20} /></span>
              <div>
                <p className="m-0 text-[10px] font-semibold uppercase tracking-[.16em] text-[var(--sc-stone)]">Other person only</p>
                <h2 className="m-0 mt-1 font-serif text-xl font-semibold">Who are you comparing?</h2>
              </div>
            </div>

            <label className="mt-6 block text-sm font-semibold" htmlFor="compatibility-person-name">Name or label</label>
            <input
              id="compatibility-person-name"
              data-testid="compatibility-person-name"
              value={name}
              onChange={(event) => { setName(event.target.value); setResult(null); setError(""); setSelectedDimension(null); }}
              disabled={loading}
              maxLength={80}
              placeholder="Optional"
              className="mt-2 min-h-11 w-full rounded-xl border bg-background px-4 py-3 outline-none focus-visible:ring-2 focus-visible:ring-primary"
            />

            <label className="mt-5 block text-sm font-semibold" htmlFor="compatibility-person-sun">Sun sign</label>
            <select
              id="compatibility-person-sun"
              data-testid="compatibility-person-sun"
              value={sunSign}
              onChange={(event) => { setSunSign(event.target.value); setResult(null); setError(""); setSelectedDimension(null); }}
              disabled={loading}
              required
              className="mt-2 min-h-11 w-full rounded-xl border bg-background px-4 py-3 outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <option value="">Choose their Sun sign</option>
              {SIGNS.map((sign) => <option value={sign} key={sign}>{sign}</option>)}
            </select>

            <p className="mt-3 text-xs leading-5 text-[var(--sc-stone)]">
              Their Sun sign remains user-supplied symbolic data. It is never relabeled as verified astronomy.
            </p>

            <button
              type="submit"
              data-testid="compatibility-person-submit"
              disabled={loading || !sunSign}
              className="sc-button-primary mt-6 w-full disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading ? "Building comparison…" : "Build comparison"}
            </button>
          </form>

          <div className="min-w-0 space-y-5" aria-live="polite">
            {!result && !loading && !error ? (
              <section className="sc-panel p-7">
                <div className="sc-eyebrow">What you will get</div>
                <h2 className="mt-3 font-serif text-3xl font-semibold">Four dimensions, not one verdict.</h2>
                <p className="mt-3 leading-7 text-[var(--sc-stone)]">
                  Romantic connection, chemistry & attraction, communication & friendship, and growth & repair stay separate so one loud signal cannot impersonate the whole relationship.
                </p>
              </section>
            ) : null}

            {loading ? (
              <FeatureState kind="loading" title="Building comparison" description="Calculating only the layers supported by the current Foundation model." />
            ) : null}

            {error ? (
              <FeatureState
                kind="error"
                title="Compatibility is unavailable"
                description={error}
                actionLabel="Retry comparison"
                onAction={() => void runComparison()}
              />
            ) : null}

            {result && !result.available && !error ? (
              <FeatureState
                kind="empty"
                title="This comparison cannot be supported yet"
                description={result.reason || "Required evidence is unavailable, so Soul Codex is leaving the result unresolved."}
              />
            ) : null}

            {result?.available && dimensionScores && !error ? (
              <>
                <section className="sc-panel sc-panel-gold p-6">
                  <div className="mb-4 flex items-start gap-4">
                    <AureonAvatar state={aureonState} compact />
                    <div>
                      <div className="sc-eyebrow">Sun-sign foundation</div>
                      <p className="mt-2 text-xs leading-5 text-[var(--sc-stone)]">
                        Aureon shifts with the interaction: focusing while the comparison runs, explaining the dimension you select, confirming supported results, and warning when evidence is insufficient.
                      </p>
                    </div>
                  </div>
                  <h2 className="mt-3 font-serif text-3xl font-semibold">{result.person.name} · {result.person.sunSign}</h2>
                  {result.evidenceLabel ? <p className="mt-3 text-sm leading-6 text-[var(--sc-stone)]">{result.evidenceLabel}</p> : null}
                  <p className="mt-3 text-xs leading-5 text-[var(--sc-stone)]">These four dimensions are the privacy-minimized Sun-sign foundation. The chart resonance above is a separate local comparison of saved placements and reports its own coverage.</p>
                </section>

                <SoulStagger className="grid gap-3 sm:grid-cols-2" aria-label="Compatibility dimensions">
                  {DIMENSIONS.map((dimension) => (
                    <SoulStaggerItem key={dimension.key}>
                      <SoulInteractive>
                        <button
                          type="button"
                          aria-pressed={selectedDimension === dimension.key}
                          onClick={() => setSelectedDimension((current) => current === dimension.key ? null : dimension.key)}
                          className={`sc-panel min-w-0 w-full p-5 text-left ${selectedDimension === dimension.key ? "border-[var(--sc-gold)] bg-[rgba(217,182,111,.06)]" : ""}`}
                        >
                          <div className="flex items-start justify-between gap-4">
                            <h3 className="m-0 font-serif text-lg font-semibold">{dimension.label}</h3>
                            <span className="rounded-full border border-[rgba(217,182,111,.22)] px-2.5 py-1 text-sm font-semibold text-[var(--sc-gold-bright)]" aria-label={`${dimension.label} symbolic model band ${symbolicBand(dimensionScores[dimension.key])}`}>
                              {symbolicBand(dimensionScores[dimension.key])}
                            </span>
                          </div>
                          <p className="mb-0 mt-3 text-base leading-7 text-[var(--sc-ivory-soft)]">{dimensionPunchline(dimension.key, dimensionScores[dimension.key])}</p>
                          <p className="mb-0 mt-2 text-xs leading-5 text-[var(--sc-stone)]">{dimension.detail}</p>
                        </button>
                      </SoulInteractive>
                    </SoulStaggerItem>
                  ))}
                </SoulStagger>
                {selectedDimension ? (() => {
                  const dimension = DIMENSIONS.find((item) => item.key === selectedDimension);
                  if (!dimension) return null;
                  const score = dimensionScores[selectedDimension];
                  return (
                    <div className="rounded-xl border border-[var(--sc-line-gold)] bg-[rgba(217,182,111,.04)] p-4" aria-live="polite">
                      <p className="m-0 text-[10px] font-bold uppercase tracking-[.14em] text-[var(--sc-gold)]">Focused relationship signal</p>
                      <h3 className="mt-2 font-serif text-xl text-[var(--sc-ivory)]">{dimension.label} · {symbolicBand(score)}</h3>
                      <p className="mt-2 text-sm leading-6 text-[var(--sc-stone)]">{dimensionPunchline(selectedDimension, score)}</p>
                    </div>
                  );
                })() : null}

                <details className="sc-panel p-5">
                  <summary className="cursor-pointer text-sm font-semibold text-[var(--sc-ivory)]">Inspect exact symbolic model values</summary>
                  <p className="mt-2 text-xs leading-5 text-[var(--sc-stone)]">
                    These values only order this symbolic model. They are not percentages, probabilities, or measured relationship outcomes.
                  </p>
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    {DIMENSIONS.map((dimension) => (
                      <div key={`inspect-${dimension.key}`} className="flex items-center justify-between rounded-lg border border-white/[0.07] px-3 py-2 text-sm">
                        <span>{dimension.label}</span>
                        <span className="font-mono text-[var(--sc-stone)]">{dimensionScores[dimension.key]}</span>
                      </div>
                    ))}
                  </div>
                </details>

                {result.interpretation ? (
                  <section className="sc-panel p-6">
                    <div className="sc-eyebrow">Pattern to inspect</div>
                    <h2 className="mt-3 font-serif text-3xl font-semibold">{result.interpretation.headline}</h2>
                    <p className="mt-4 leading-7 text-[var(--sc-stone)]">{result.interpretation.why}</p>
                    {result.interpretation.tension ? (
                      <div className="mt-5 rounded-2xl border border-amber-500/20 bg-amber-500/5 p-4">
                        <strong className="text-amber-400">Watch point</strong>
                        <p className="mb-0 mt-2 text-sm leading-6 text-[var(--sc-stone)]">{result.interpretation.tension}</p>
                      </div>
                    ) : null}
                  </section>
                ) : null}

                <EvidenceLimitations
                  evidenceLabel={result.evidenceLabel}
                  layers={result.formula?.layers ?? []}
                  excludedLayers={result.excludedLayers ?? []}
                />
              </>
            ) : null}
          </div>
        </section>
        </SoulReveal>
      </main>
    </div>
  );
}
