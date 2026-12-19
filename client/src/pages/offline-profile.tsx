import HumanDesignCoreReflection from "@/components/HumanDesignCoreReflection";
import {AstralSeal,SoulSignature} from "@/components/SoulAtlasInstruments";
import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useParams } from "wouter";
import type { OfflineCodexProfile } from "@soulcodex/core";
import { ArrowLeft, ArrowRight, BookOpen, Check, CloudOff, Compass, Crown, Infinity, Loader2, ShieldCheck, Sparkles } from "lucide-react";
import DepthSoulGuide from "@/components/DepthSoulGuide";
import Navigation from "@/components/navigation";
import { loadActiveProfile, saveActiveProfile } from "@/lib/ActiveProfileRepository";
import { loadOfflineProfile, saveOfflineProfile } from "@/lib/offlineProfileStore";
import { getSynthesisAstrologySign, getVerifiedAstrologySign, hasVerifiedFullNatalChart, hasVerifiedHumanDesignTrust, profileNeedsOnlineVerification, reconcileActiveProfile, reconcileOfflineProfile, type ReconciledOfflineProfile } from "@/lib/profileVerificationReconciliation";
import { shouldOfferVerification, verificationOutcome, type VerificationAttempt } from "@/lib/profileVerificationUi";
import { apiFetch, publicApiErrorMessage } from "@/lib/queryClient";
import { buildUltimateCodexSynthesis } from "@/lib/ultimateCodexSynthesis";
import { buildClarityReadingModel } from "@/lib/clarityReadingModel";
import { inspectLocalNarrativeBinding } from "@/lib/localNarrativeReceipt";
import { humanDesignAvailability } from "@/lib/humanDesignAvailability";
import { useProductAccess } from "@/hooks/useProductAccess";
import { tierAllowsCapability } from "@shared/product-access";

const VerifiedNatalChart = lazy(() => import("@/components/VerifiedNatalChart"));
const InteractivePlanetarySystem = lazy(() => import("@/components/InteractivePlanetarySystem"));

function DeepChartFallback({ label }: { label: string }) {
  return (
    <div className="sc-panel mb-6 flex min-h-32 items-center justify-center p-6 text-sm text-[var(--sc-stone)]" role="status">
      <Loader2 className="mr-2 h-4 w-4 animate-spin text-[var(--sc-gold)]" />
      Loading {label}…
    </div>
  );
}

function splitDailyGuidance(value: string): { headline: string; detail: string } {
  const text = value.trim();
  const match = text.match(/^(.+?[.!?])(?:\s+|$)([\s\S]*)$/);
  if (!match) return { headline: text, detail: "" };
  return { headline: match[1].trim(), detail: match[2].trim() };
}

export default function OfflineProfilePage() {
  const { id } = useParams();
  const { tier } = useProductAccess();
  const queryClient = useQueryClient();
  const [verificationAttempt, setVerificationAttempt] = useState<VerificationAttempt>("idle");
  const [verificationFailure, setVerificationFailure] = useState<{ profileId: string; message: string } | null>(null);
  const { data: profile, isLoading, error } = useQuery<OfflineCodexProfile>({ queryKey: ["offline-profile", id], enabled: !!id, queryFn: async () => { if (!id) throw new Error("Profile id is missing"); const stored = await loadOfflineProfile(id); if (!stored) throw new Error("Offline profile not found on this device"); return stored; } });
  const reconciledProfile = profile as ReconciledOfflineProfile | undefined;

  useEffect(() => {
    if (!id || typeof window === "undefined") return;

    const refreshProfile = (event: Event) => {
      const detail = (event as CustomEvent<{ localId?: string }>).detail;
      if (detail?.localId && detail.localId !== id) return;
      void queryClient.invalidateQueries({ queryKey: ["offline-profile", id] });
    };

    window.addEventListener("soulcodex:profile-updated", refreshProfile);
    return () => window.removeEventListener("soulcodex:profile-updated", refreshProfile);
  }, [id, queryClient]);

  const requestOnlineVerification = async () => {
    if (!reconciledProfile || verificationAttempt === "running") return;
    if (!reconciledProfile.timezone?.trim()) {
      setVerificationAttempt("deferred");
      return;
    }
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setVerificationAttempt("deferred");
      return;
    }

    const currentProfile = reconciledProfile;
    setVerificationFailure(null);
    setVerificationAttempt("running");
    try {
      const response = await apiFetch("/api/verification/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          birthDate: currentProfile.birthDate,
          ...(currentProfile.birthTimeStatus !== "unknown" && currentProfile.birthTime ? { birthTime: currentProfile.birthTime } : {}),
          timezone: currentProfile.timezone,
          latitude: currentProfile.latitude ?? undefined,
          longitude: currentProfile.longitude ?? undefined,
        }),
      });
      if (!response.ok) {
        throw new Error(await publicApiErrorMessage(response));
      }
      const verification = await response.json();
      const syncedAt = verification.updatedAt || new Date().toISOString();
      const latestLocal = await loadOfflineProfile(currentProfile.id);
      if (!latestLocal) throw new Error("This local profile was removed during verification.");
      const hydrated = reconcileOfflineProfile(latestLocal, verification, syncedAt, currentProfile);
      const active = loadActiveProfile().profile;
      if (active?.id === currentProfile.id) {
        const saved = saveActiveProfile(reconcileActiveProfile(active, verification, syncedAt, currentProfile));
        if (!saved.success) throw new Error(saved.error || "active_profile_reconciliation_failed");
      }
      await saveOfflineProfile(hydrated);
      queryClient.setQueryData(["offline-profile", id], hydrated);
      setVerificationAttempt(verificationOutcome(profileNeedsOnlineVerification(hydrated)));
    } catch (cause) {
      console.warn("[offline-profile] Requested online verification could not complete", cause);
      setVerificationFailure({ profileId: currentProfile.id, message: cause instanceof Error ? cause.message : "Verification could not complete. Retry without re-entering your birth information." });
      setVerificationAttempt("deferred");
    }
  };

  const verifiedAstrology = reconciledProfile?.verifiedAstrologyData;
  const verifiedSun = useMemo(() => getVerifiedAstrologySign(verifiedAstrology, "sun"), [verifiedAstrology]);
  const verifiedMoon = useMemo(() => getVerifiedAstrologySign(verifiedAstrology, "moon"), [verifiedAstrology]);
  const verifiedRising = useMemo(() => getVerifiedAstrologySign(verifiedAstrology, "rising"), [verifiedAstrology]);
  const synthesisSun = useMemo(() => getSynthesisAstrologySign(verifiedAstrology, "sun"), [verifiedAstrology]);
  const synthesisMoon = useMemo(() => getSynthesisAstrologySign(verifiedAstrology, "moon"), [verifiedAstrology]);
  const synthesisRising = useMemo(() => getSynthesisAstrologySign(verifiedAstrology, "rising"), [verifiedAstrology]);
  const verifiedFullNatal = useMemo(
    () => hasVerifiedFullNatalChart(verifiedAstrology),
    [verifiedAstrology],
  );
  const verifiedPlanets = verifiedAstrology?.planets;
  const verifiedHouses = verifiedAstrology?.houses;
  const verifiedMidheaven = verifiedAstrology?.midheaven;
  const verifiedAspects = verifiedAstrology?.aspects;
  const verifiedNorthNode = verifiedAstrology?.northNode;
  const verifiedSouthNode = verifiedAstrology?.southNode;
  const verifiedChiron = verifiedAstrology?.chiron;
  const humanDesign = (reconciledProfile?.humanDesignData ?? {}) as Record<string, any>;
  const canSeeFullNumerology = tierAllowsCapability(tier, "full_name_numerology");
  const canSeeHumanDesignCore = tierAllowsCapability(tier, "human_design_core");
  const canSeeHumanDesignDepth = tierAllowsCapability(tier, "human_design_depth");
  const canSeeInterpretationDepth = tierAllowsCapability(tier, "interpretation_depth");
  const humanDesignState = humanDesignAvailability(reconciledProfile ?? {});
  const verifiedHumanDesign = canSeeHumanDesignCore && hasVerifiedHumanDesignTrust(humanDesign) ? humanDesign : null;
  const rangeHumanDesign = canSeeHumanDesignCore && humanDesign.status === "range_analyzed" ? humanDesign : null;
  const ultimateCodex = useMemo(
    () => buildUltimateCodexSynthesis(reconciledProfile ?? {}, {
      fullNameNumerology: canSeeFullNumerology,
      humanDesignCore: canSeeHumanDesignCore,
      humanDesignDetails: false,
    }),
    [reconciledProfile, canSeeFullNumerology, canSeeHumanDesignCore],
  );

  if (isLoading) return <div className="sc-app-shell"><Navigation /><div className="flex min-h-screen items-center justify-center"><div className="text-center"><Loader2 className="mx-auto mb-4 h-8 w-8 animate-spin text-[var(--sc-gold)]" /><p className="text-[var(--sc-stone)]">Opening your Codex...</p></div></div></div>;
  if (error || !profile || !reconciledProfile) return <div className="sc-app-shell"><Navigation /><div className="flex min-h-screen items-center justify-center px-4"><div className="sc-panel max-w-md p-8 text-center"><CloudOff className="mx-auto mb-4 h-10 w-10 text-[var(--sc-danger)]" /><h2 className="font-serif text-2xl font-medium text-[var(--sc-ivory)]">Local profile unavailable</h2><p className="my-4 text-sm leading-6 text-[var(--sc-stone)]">This profile was not found in this browser or device storage.</p><Link href="/create" className="sc-button-primary">Create a new Codex</Link></div></div></div>;

  const astrology = profile.astrologyData;
  const numerology = profile.numerologyData;
  const hasVerifiedCore = Boolean(verifiedSun && verifiedMoon);
  const supportedPlanetCount = ultimateCodex.placements.length;
  const hasRangeEvidence = Boolean(
    !profile.birthTime &&
    verifiedAstrology &&
    ["stable_across_range", "conditional"].includes(String((verifiedAstrology as any)?.sun?.evidenceState)) &&
    ["stable_across_range", "conditional"].includes(String((verifiedAstrology as any)?.moon?.evidenceState)),
  );
  const civilRangeEvidence = (verifiedAstrology as any)?.sun?.rangeEvidence;
  const rangeTestedInstants = Number.isFinite(Number(civilRangeEvidence?.testedValues))
    ? Number(civilRangeEvidence.testedValues)
    : null;
  const rangeNonexistentMinutes = Number.isFinite(Number(civilRangeEvidence?.nonexistentLocalMinutes))
    ? Number(civilRangeEvidence.nonexistentLocalMinutes)
    : 0;
  const rangeAmbiguousMinutes = Number.isFinite(Number(civilRangeEvidence?.ambiguousLocalMinutes))
    ? Number(civilRangeEvidence.ambiguousLocalMinutes)
    : 0;
  const conditionalAstrology = ["sun", "moon", "mercury", "venus", "mars", "jupiter", "saturn", "uranus", "neptune", "pluto", "rising"]
    .map((key) => {
      const placement = key === "rising"
        ? (verifiedAstrology as any)?.rising
        : (verifiedAstrology as any)?.planets?.[key];
      return placement?.evidenceState === "conditional"
        ? { key, values: Array.isArray(placement.conditionalValues) ? placement.conditionalValues : [] }
        : null;
    })
    .filter(Boolean) as Array<{ key: string; values: Array<{ value?: string; startLocalTime?: string; endLocalTime?: string }> }>;
  const stableHdEntries = rangeHumanDesign?.components
    ? Object.entries(rangeHumanDesign.components)
        .filter(([, value]: any) => value?.evidenceState === "stable_across_range" && value?.value)
    : [];
  const conditionalHdEntries = rangeHumanDesign?.components
    ? Object.entries(rangeHumanDesign.components)
        .filter(([, value]: any) => value?.evidenceState === "conditional")
    : [];
  const needsOnlineVerification = profileNeedsOnlineVerification(reconciledProfile);
  const canRequestOnlineEvidence = Boolean(reconciledProfile.timezone?.trim());
  const readingHref = `/reading/${profile.id}`;
  const freeReading = buildClarityReadingModel(reconciledProfile, { fullNameNumerology: false, humanDesignCore: canSeeHumanDesignCore, interpretationDepth: false });
  const freeGuidance = freeReading.groundedAction;
  const currentReading = canSeeInterpretationDepth || canSeeFullNumerology
    ? buildClarityReadingModel(reconciledProfile, { fullNameNumerology: canSeeFullNumerology, humanDesignCore: canSeeHumanDesignCore, interpretationDepth: canSeeInterpretationDepth })
    : freeReading;
  const localBinding = canSeeInterpretationDepth ? inspectLocalNarrativeBinding(profile, profile.depthInterpretation) : "unbound";
  const savedDepthIsHistorical = localBinding === "mismatch" || localBinding === "unsupported";
  const visibleDailyGuidance = currentReading.groundedAction;
  const dailyGuidance = splitDailyGuidance(visibleDailyGuidance);
  const visibleBiography = currentReading.diamondBrief ?? currentReading.summary;
  const identityTitle =
    ultimateCodex.derivedArchetype ??
    (ultimateCodex.coverage !== "insufficient"
      ? ultimateCodex.identitySignature
      : "Identity synthesis pending governed evidence");

  return (
    <div className="sc-app-shell">
      <Navigation />
      <main className="sc-page pb-20">
        <Link href="/" className="mb-6 -ml-3 inline-flex items-center rounded-xl px-3 py-2 text-sm text-[var(--sc-stone)] no-underline hover:text-[var(--sc-ivory)]"><ArrowLeft className="mr-2 h-4 w-4" /> Home</Link>

        <section className="sc-panel sc-panel-gold sca-stage sca-stage--identity relative mb-6 overflow-hidden p-6 sm:p-9"><AstralSeal kind="identity"/>
          <div
            className="pointer-events-none absolute inset-0 opacity-70"
            aria-hidden="true"
            style={{ background: "radial-gradient(circle at 92% 5%, rgba(154,116,220,.16), transparent 31%), radial-gradient(circle at 14% 100%, rgba(217,182,111,.06), transparent 25%)" }}
          />
          <div className="relative grid gap-8 lg:grid-cols-[1fr_290px] lg:items-center">
            <div>
              <div className="mb-4 flex flex-wrap gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--sc-line)] bg-white/[0.03] px-2.5 py-1 text-[11px] font-medium text-[var(--sc-stone)]"><CloudOff className="h-3.5 w-3.5" /> stored locally</span>
                {verifiedFullNatal
                  ? <span className="sc-trust-chip"><ShieldCheck className="h-3.5 w-3.5" /> natal chart verified</span>
                  : hasVerifiedCore && <span className="sc-trust-chip"><ShieldCheck className="h-3.5 w-3.5" /> core verified</span>}
              </div>
              <p className="sc-eyebrow mb-3">Identity · Soul Codex</p>
              <h1 className="sc-display sc-display-gradient text-4xl sm:text-6xl">{profile.name}</h1>
              <p className="mt-3 max-w-2xl text-base leading-7 text-[var(--sc-stone)]">{ultimateCodex.identitySignature}</p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link href={readingHref} className="sc-button-primary">Open depth reading <ArrowRight className="ml-2 h-4 w-4" /></Link>
                <Link href="/compatibility" className="sc-button-secondary">Explore compatibility</Link>
                <Link href="/systems" className="sc-button-secondary">View underlying systems</Link>
                {shouldOfferVerification(needsOnlineVerification, verificationAttempt) && canRequestOnlineEvidence && (
                  <button
                    type="button"
                    className="flex h-11 items-center rounded-xl border border-[rgba(114,216,197,.25)] bg-[rgba(114,216,197,.04)] px-5 text-sm font-semibold text-[#bdeee0] transition hover:bg-[rgba(114,216,197,.08)] disabled:opacity-60"
                    onClick={() => void requestOnlineVerification()}
                    disabled={verificationAttempt === "running"}
                    data-testid="button-verify-online-profile"
                  >
                    {verificationAttempt === "running" ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Calculating…</> : <><ShieldCheck className="mr-2 h-4 w-4" />Verify complete profile systems</>}
                  </button>
                )}
              </div>
              {needsOnlineVerification && !canRequestOnlineEvidence && (
                <p className="mt-3 max-w-2xl text-xs leading-5 text-[var(--sc-stone)]">
                  Add the nearest known birth city or a valid birthplace timezone to unlock online astronomy/range analysis. Soul Codex will not use your device timezone or invent a location.
                </p>
              )}
              {needsOnlineVerification && canRequestOnlineEvidence && verificationAttempt !== "complete" && (
                <p className="mt-3 max-w-2xl text-xs leading-5 text-[var(--sc-stone)]">Optional. Choosing Verify online sends only the birth date, optional birth time, birthplace timezone, and coordinates needed for exact verification or a full-day unknown-time range analysis. It does not send your name or birthplace label. It does not create a server profile or invoke AI generation. Merely opening this local profile does not upload it. Local unresolved astronomy remains excluded until you explicitly request independent astronomical verification and it succeeds.</p>
              )}
            </div>
            <div className="relative mx-auto flex aspect-square w-full max-w-[260px] items-center justify-center rounded-full border border-[var(--sc-line-gold)] bg-black/20 shadow-[inset_0_0_60px_rgba(123,97,255,.08)]"><div className="absolute inset-4 rounded-full border border-dashed border-[rgba(154,116,220,.25)]" /><Crown className="h-12 w-12 text-[var(--sc-gold-bright)]" /><div className="absolute bottom-8 text-center"><p className="sc-eyebrow justify-center">governed identity</p><p className="mt-1 max-w-[210px] text-sm font-semibold text-[var(--sc-ivory)]">{identityTitle}</p></div></div>
          </div>
        </section>

        <SoulSignature key={String(profile.id)} signals={freeReading.signals}/>
        <details className="sc-panel mb-5 p-5">
          <summary className="cursor-pointer font-semibold">Check the birth inputs behind this chart</summary>
          <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
            <div><dt>Birth date and time</dt><dd>{profile.birthDate} · {reconciledProfile.birthTimeStatus === "unknown" ? "Unknown time" : profile.birthTime || "Unknown time"}</dd></div>
            <div><dt>Birthplace timezone</dt><dd>{profile.timezone || "Unresolved"}</dd></div>
            <div><dt>Birthplace coordinates</dt><dd>{profile.latitude ?? "Unresolved"}, {profile.longitude ?? "Unresolved"}</dd></div>
          </dl>
          <p className="mt-3 text-sm leading-6 text-[var(--sc-stone)]">These saved inputs determine the chart calculation. If a placement differs from another chart, compare the time, timezone, coordinates, and house system first. Coordinates resolved from a city or place lookup may be a reference point rather than the exact birth site.</p>
          {!needsOnlineVerification && canRequestOnlineEvidence && <button type="button" className="sc-button-secondary mt-4" disabled={verificationAttempt === "running"} onClick={() => void requestOnlineVerification()}>Recheck this saved chart online</button>}
        </details>

        {verificationAttempt === "running" && <div className="mb-5 flex items-start gap-3 rounded-2xl border border-[var(--sc-line-gold)] bg-[rgba(217,182,111,.05)] p-4 text-sm text-[var(--sc-stone)]"><Loader2 className="mt-0.5 h-4 w-4 shrink-0 animate-spin text-[var(--sc-gold)]" /><span>You requested profile-system verification. Soul Codex is calculating the qualified natal chart and governed Human Design core while your local reading remains available.</span></div>}
        {verificationAttempt === "deferred" && !verifiedFullNatal && <div className="mb-5 rounded-2xl border border-amber-500/20 bg-amber-500/5 p-4 text-sm text-[var(--sc-stone)]">The requested online verification could not complete. Local symbolic layers remain visible; any unsupported planets, Rising, MC, houses, aspects, nodes, and Chiron stay unresolved rather than guessed.</div>}
        {verificationAttempt === "partial" && <div className="mb-5 rounded-2xl border border-amber-500/20 bg-amber-500/5 p-4 text-sm text-[var(--sc-stone)]">Online verification returned some supported evidence, but this timed profile still has unresolved chart fields. The verified results were saved; you can retry without losing them.</div>}
        {verificationAttempt === "complete" && <div className="mb-5 flex items-start gap-3 rounded-2xl border border-[rgba(114,216,197,.2)] bg-[rgba(114,216,197,.04)] p-4 text-sm text-[var(--sc-stone)]"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[var(--sc-teal)]" /><span>Requested online verification completed and supported evidence was reconciled into this same local profile. No server profile was created by that verification request.</span></div>}

        {reconciledProfile.birthEvidenceInvalidation && <p role="status" className="mb-5 rounded-2xl border border-amber-500/20 bg-amber-500/5 p-4 text-sm text-[var(--sc-stone)]">Your saved chart could not be tied to these birth details. Its old placements and related reading were cleared. Your profile and birth details are preserved. Choose Verify complete profile systems to calculate this same profile again.</p>}
        {!verifiedHumanDesign && !rangeHumanDesign && <section className="sc-panel mb-6 p-5" data-testid="human-design-availability"><p className="sc-eyebrow">Human Design</p><p className="mt-2 text-sm leading-6 text-[var(--sc-stone)]">{humanDesignState.message}</p></section>}
        {verificationFailure?.profileId === reconciledProfile.id && <p role="alert" className="mb-6 text-sm text-[var(--sc-stone)]">{verificationFailure.message}</p>}

        {hasRangeEvidence && (
          <section className="sc-panel mb-6 p-5 sm:p-6" data-testid="unknown-time-evidence-panel">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="sc-eyebrow">Unknown-time evidence map</p>
                <h2 className="mt-2 font-serif text-2xl font-medium text-[var(--sc-ivory)]">Known, conditional, and locked are kept separate.</h2>
                <p className="mt-2 max-w-3xl text-sm leading-6 text-[var(--sc-stone)]">
                  Soul Codex enumerated every HH:MM wall-clock label for this civil day and evaluated every valid instant represented by the saved timezone. Stable results may influence synthesis with range provenance. Conditional results stay as branches and do not become personality facts.
                  {(rangeNonexistentMinutes > 0 || rangeAmbiguousMinutes > 0) && (
                    <> This date crosses a timezone transition: {rangeNonexistentMinutes > 0 ? `${rangeNonexistentMinutes} nonexistent local minute${rangeNonexistentMinutes === 1 ? "" : "s"} were excluded` : ""}{rangeNonexistentMinutes > 0 && rangeAmbiguousMinutes > 0 ? "; " : ""}{rangeAmbiguousMinutes > 0 ? `${rangeAmbiguousMinutes} repeated local minute${rangeAmbiguousMinutes === 1 ? "" : "s"} were evaluated at both UTC instants` : ""}.</>
                  )}
                </p>
              </div>
              <span className="rounded-full border border-[var(--sc-line)] bg-white/[0.03] px-3 py-1 text-xs font-semibold text-[var(--sc-stone)]">{rangeTestedInstants === null ? "complete civil-day sweep" : `${rangeTestedInstants.toLocaleString()} valid instant${rangeTestedInstants === 1 ? "" : "s"}`}</span>
            </div>

            <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
              <div className="rounded-2xl border border-[rgba(114,216,197,.24)] bg-[rgba(114,216,197,.045)] p-4" data-testid="evidence-state-verified">
                <p className="text-xs font-semibold uppercase tracking-[.12em] text-[var(--sc-teal)]">Verified</p>
                <p className="mt-1 text-[11px] leading-4 text-[var(--sc-stone)]">Exact required input exists and the calculation/verification contract completed.</p>
                <div className="mt-3 space-y-2 text-sm text-[var(--sc-ivory-soft)]">
                  {verifiedSun && <p>Sun: <strong>{verifiedSun}</strong></p>}
                  {verifiedMoon && <p>Moon: <strong>{verifiedMoon}</strong></p>}
                  {verifiedRising && <p>Ascendant: <strong>{verifiedRising}</strong></p>}
                  <p>Life Path: <strong>{numerology.lifePath}</strong> · deterministic from birth date</p>
                  <p>Birthday: <strong>{numerology.birthday}</strong> · deterministic from birth date</p>
                  <p>Personal Year: <strong>{numerology.personalYear}</strong> · deterministic date cycle</p>
                  {verifiedHumanDesign && <p>Human Design core: <strong>{String(verifiedHumanDesign.type ?? "verified")}</strong></p>}
                </div>
              </div>

              <div className="rounded-2xl border border-[rgba(217,182,111,.24)] bg-[rgba(217,182,111,.04)] p-4" data-testid="evidence-state-stable-range">
                <p className="text-xs font-semibold uppercase tracking-[.12em] text-[var(--sc-gold-bright)]">Stable across range</p>
                <p className="mt-1 text-[11px] leading-4 text-[var(--sc-stone)]">Birth time is missing, but the value stayed identical across every valid civil instant represented by the saved date and timezone. It may influence synthesis with range provenance.</p>
                <div className="mt-3 space-y-2 text-sm text-[var(--sc-ivory-soft)]">
                  {synthesisSun && !verifiedSun && <p>Sun: <strong>{synthesisSun}</strong></p>}
                  {synthesisMoon && !verifiedMoon && <p>Moon: <strong>{synthesisMoon}</strong></p>}
                  {synthesisRising && !verifiedRising && <p>Ascendant: <strong>{synthesisRising}</strong></p>}
                  {Object.entries((verifiedAstrology as any)?.planets ?? {})
                    .filter(([key, value]: any) => !["sun","moon"].includes(key) && value?.evidenceState === "stable_across_range" && value?.sign)
                    .map(([key, value]: any) => <p key={key}><span className="capitalize">{key}</span>: <strong>{value.sign}</strong></p>)}
                  {stableHdEntries.map(([key, value]: any) => <p key={key}>Human Design · <span className="capitalize">{key}</span>: <strong>{String(value.value)}</strong></p>)}
                  {!synthesisSun && !synthesisMoon && stableHdEntries.length === 0 && <p>No range-stable supported fields were found.</p>}
                </div>
              </div>

              <div className="rounded-2xl border border-amber-500/20 bg-amber-500/[0.035] p-4" data-testid="evidence-state-conditional">
                <p className="text-xs font-semibold uppercase tracking-[.12em] text-amber-300">Conditional</p>
                <p className="mt-1 text-[11px] leading-4 text-[var(--sc-stone)]">Multiple legitimate values exist. These are rectification branches only and do not enter the main synthesis.</p>
                <div className="mt-3 space-y-3 text-sm text-[var(--sc-ivory-soft)]">
                  {conditionalAstrology.length === 0 && conditionalHdEntries.length === 0 ? <p>No range-changing supported fields were found.</p> : null}
                  {conditionalAstrology.map((item) => (
                    <div key={item.key}>
                      <p className="font-semibold capitalize">{item.key}{item.key === "rising" ? " · rectification evidence" : ""}</p>
                      <p className="mt-1 text-xs leading-5 text-[var(--sc-stone)]">
                        {item.values.map((value) => `${value.value ?? "?"} ${value.startLocalTime ?? ""}–${value.endLocalTime ?? ""}`).join(" · ")}
                      </p>
                    </div>
                  ))}
                  {conditionalHdEntries.map(([key, value]: any) => (
                    <div key={key}>
                      <p className="font-semibold">Human Design · <span className="capitalize">{key}</span></p>
                      <p className="mt-1 text-xs leading-5 text-[var(--sc-stone)]">
                        {Array.isArray(value?.conditionalValues) && value.conditionalValues.length
                          ? value.conditionalValues.map((branch: any) => `${branch.value ?? "?"} ${branch.startLocalTime ?? ""}–${branch.endLocalTime ?? ""}`).join(" · ")
                          : "Changes across the day."}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-[var(--sc-line)] bg-white/[0.02] p-4" data-testid="evidence-state-unavailable">
                <p className="text-xs font-semibold uppercase tracking-[.12em] text-[var(--sc-stone)]">Unavailable</p>
                <p className="mt-1 text-[11px] leading-4 text-[var(--sc-stone)]">Required information is missing. These fields contribute nothing until the missing input is added.</p>
                <div className="mt-3 space-y-2 text-sm text-[var(--sc-ivory-soft)]">
                  <p>Houses: add an exact birth time.</p>
                  <p>Midheaven: add an exact birth time.</p>
                  <p>One certified Ascendant: add an exact birth time to collapse the rectification branches.</p>
                  {!profile.fullBirthName && <p>Expression, Soul Urge, Personality Number, and Maturity: add the full birth name.</p>}
                  {conditionalHdEntries.length > 0 && <p>Changing Human Design components: add birth time to collapse the conditional branches.</p>}
                  {!profile.birthLocation && <p>Location-sensitive astronomy: add the nearest known birth city; Soul Codex will not insert one.</p>}
                </div>
              </div>
            </div>
          </section>
        )}

        <section className="mb-6 grid gap-4 lg:grid-cols-3">
          <div className="sc-panel p-5"><div className="mb-5 flex items-center justify-between"><div className="flex items-center gap-3"><div className="sc-icon-well"><Sparkles className="h-5 w-5" /></div><div><p className="font-semibold text-[var(--sc-ivory)]">Astrology core</p><p className="text-xs text-[var(--sc-stone)]">verified where available</p></div></div></div><div className="space-y-3">{[["Sun", synthesisSun || "Unresolved", Boolean(verifiedSun)], ["Moon", synthesisMoon || "Unresolved", Boolean(verifiedMoon)], ["Rising", synthesisRising || "Unresolved", Boolean(verifiedRising)]].map(([label, value, verified]) => <div key={String(label)} className="flex items-center justify-between border-b border-[var(--sc-line)] pb-3 last:border-0 last:pb-0"><span className="text-sm text-[var(--sc-stone)]">{String(label)}</span><span className="flex items-center gap-2 text-sm font-semibold text-[var(--sc-ivory)]">{String(value)} {verified && <Check className="h-3.5 w-3.5 text-[var(--sc-teal)]" />}</span></div>)}</div></div>
          <div className="sc-panel p-5"><div className="mb-5 flex items-center gap-3"><div className="sc-icon-well"><Infinity className="h-5 w-5" /></div><div><p className="font-semibold text-[var(--sc-ivory)]">Core numbers</p><p className="text-xs text-[var(--sc-stone)]">numerology layer</p></div></div><div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{[["Life Path", numerology.lifePath], ["Birthday", numerology.birthday], ["Expression", canSeeFullNumerology ? numerology.expression : "Soul Codex+"], ["Soul Urge", canSeeFullNumerology ? numerology.soulUrge : "Soul Codex+"], ["Personality", canSeeFullNumerology ? numerology.personality : "Soul Codex+"], ["Maturity", canSeeFullNumerology ? numerology.maturity : "Soul Codex+"], ["Personal Year", numerology.personalYear]].map(([label, value]) => <div key={String(label)} className="rounded-xl border border-[var(--sc-line)] bg-white/[0.025] p-3"><p className="text-[11px] uppercase tracking-[.12em] text-[var(--sc-stone)]">{String(label)}</p><p className="mt-1 font-serif text-2xl font-medium text-[var(--sc-gold-bright)]">{value === undefined || value === null ? "Unresolved" : String(value)}</p>{label === "Personal Year" && <p className="mt-1 text-[10px] leading-4 text-[var(--sc-stone)]">current cycle · not part of stable Codex ID</p>}</div>)}</div></div>
          <div className="sc-panel p-5" data-testid="daily-guidance-card">
            <div className="mb-4 flex items-center gap-3">
              <div className="sc-icon-well"><Compass className="h-5 w-5" /></div>
              <div><p className="font-semibold text-[var(--sc-ivory)]">Current guidance</p><p className="text-xs text-[var(--sc-stone)]">local interpretation</p></div>
            </div>
            <p className="font-serif text-2xl font-medium leading-snug text-[var(--sc-ivory)]" data-testid="daily-guidance-headline">{dailyGuidance.headline}</p>
            {dailyGuidance.detail && <p className="mt-3 text-sm leading-7 text-[var(--sc-stone)]">{dailyGuidance.detail}</p>}
          </div>
        </section>


        {verifiedHumanDesign && (
          <section className="sc-panel mb-6 p-5 sm:p-6" data-testid="verified-human-design-panel">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="sc-eyebrow">Verified Human Design core</p>
                <h2 className="mt-2 font-serif text-2xl font-medium text-[var(--sc-ivory)]">Decision architecture snapshot</h2>
                <p className="mt-2 max-w-3xl text-sm leading-6 text-[var(--sc-stone)]">
                  The verified core is summarized here. Definition, Centers, Channels, Gates, and activation detail are intentionally withheld until those deeper bodygraph surfaces are independently qualified.
                </p>
              </div>
              <span className="sc-trust-chip"><ShieldCheck className="h-3.5 w-3.5" /> verified core</span>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {[["Type", verifiedHumanDesign.type], ["Strategy", verifiedHumanDesign.strategy], ["Authority", verifiedHumanDesign.authority], ["Profile", verifiedHumanDesign.profile]].map(([label, value]) => (
                <div key={String(label)} className="rounded-xl border border-[var(--sc-line)] bg-white/[0.025] px-3 py-2.5">
                  <p className="text-[10px] uppercase tracking-[.12em] text-[var(--sc-stone)]">{String(label)}</p>
                  <p className="mt-1 text-sm font-semibold text-[var(--sc-ivory)]">{String(value ?? "Unresolved")}</p>
                </div>
              ))}
            </div>
            <HumanDesignCoreReflection data={verifiedHumanDesign} />
          </section>
        )}

        <Suspense fallback={<DeepChartFallback label="interactive planetary system" />}>
          <InteractivePlanetarySystem synthesis={ultimateCodex} />
        </Suspense>

        {verifiedHumanDesign && (
          <section className="sc-panel mb-6 p-5 sm:p-6" data-testid="human-design-bodygraph-deferred">
            <p className="sc-eyebrow">Human Design bodygraph</p>
            <p className="mt-2 text-sm leading-6 text-[var(--sc-stone)]">
              Definition, Centers, Channels, Gates, and activation detail are intentionally withheld from the current Soul Codex+ promise until those deeper bodygraph surfaces are independently qualified.
            </p>
          </section>
        )}

        {supportedPlanetCount > 0 && verifiedAstrology && (
          <div className="mb-6">
            <Suspense fallback={<DeepChartFallback label="verified natal wheel" />}>
              <VerifiedNatalChart astrology={verifiedAstrology as Record<string, any>} synthesis={ultimateCodex} interpretationDepth={canSeeInterpretationDepth} />
            </Suspense>
          </div>
        )}

        {verifiedFullNatal && verifiedPlanets && verifiedHouses && verifiedMidheaven && (
          <section className="mb-6 grid gap-4 lg:grid-cols-[1.25fr_.75fr]" data-testid="verified-full-natal-panel">
            <div className="sc-panel p-6">
              <div className="mb-5 flex items-center justify-between gap-4">
                <div>
                  <p className="sc-eyebrow">Verified natal placements</p>
                  <h2 className="mt-2 font-serif text-2xl font-medium text-[var(--sc-ivory)]">Planetary signs and Equal House positions</h2>
                </div>
                <span className="sc-trust-chip"><ShieldCheck className="h-3.5 w-3.5" /> verified</span>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {Object.entries(verifiedPlanets).map(([key, placement]) => {
                  const house = (verifiedAstrology?.planetaryHouses as Record<string, number> | undefined)?.[key];
                  return (
                    <div key={key} className="flex items-center justify-between rounded-xl border border-[var(--sc-line)] bg-white/[0.025] px-3 py-2.5">
                      <span className="text-sm capitalize text-[var(--sc-stone)]">{key}</span>
                      <span className="flex items-center gap-2 text-sm font-semibold text-[var(--sc-ivory)]">
                        {placement?.sign ?? "Unresolved"}{typeof house === "number" ? ` · H${house}` : ""}
                        {placement?.verificationStatus === "verified" && <Check className="h-3.5 w-3.5 text-[var(--sc-teal)]" />}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
            <div className="sc-panel p-6">
              <p className="sc-eyebrow">Verified geometry</p>
              <div className="mt-4 space-y-4">
                <div className="flex items-center justify-between border-b border-[var(--sc-line)] pb-3">
                  <span className="text-sm text-[var(--sc-stone)]">House system</span>
                  <span className="text-sm font-semibold text-[var(--sc-ivory)]">Equal House</span>
                </div>
                <div>
                  <p className="mb-2 text-sm text-[var(--sc-stone)]">Verified house cusps</p>
                  <div className="grid grid-cols-2 gap-2">
                    {verifiedHouses.map((house) => (
                      <div key={house.house} className="flex items-center justify-between rounded-lg border border-[var(--sc-line)] bg-white/[0.02] px-2.5 py-2 text-xs">
                        <span className="text-[var(--sc-stone)]">H{house.house}</span>
                        <span className="font-semibold text-[var(--sc-ivory)]">{house.sign}</span>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="flex items-center justify-between border-b border-[var(--sc-line)] pb-3">
                  <span className="text-sm text-[var(--sc-stone)]">Midheaven</span>
                  <span className="flex items-center gap-2 text-sm font-semibold text-[var(--sc-ivory)]">{verifiedMidheaven.sign}<Check className="h-3.5 w-3.5 text-[var(--sc-teal)]" /></span>
                </div>
                <div className="flex items-center justify-between border-b border-[var(--sc-line)] pb-3">
                  <span className="text-sm text-[var(--sc-stone)]">Mean North Node</span>
                  <span className="flex items-center gap-2 text-sm font-semibold text-[var(--sc-ivory)]">{verifiedNorthNode?.sign ?? "Unresolved"}{typeof verifiedNorthNode?.house === "number" ? ` · H${verifiedNorthNode.house}` : ""}{verifiedNorthNode?.verificationStatus === "verified" && <Check className="h-3.5 w-3.5 text-[var(--sc-teal)]" />}</span>
                </div>
                <div className="flex items-center justify-between border-b border-[var(--sc-line)] pb-3">
                  <span className="text-sm text-[var(--sc-stone)]">Mean South Node</span>
                  <span className="flex items-center gap-2 text-sm font-semibold text-[var(--sc-ivory)]">{verifiedSouthNode?.sign ?? "Unresolved"}{typeof verifiedSouthNode?.house === "number" ? ` · H${verifiedSouthNode.house}` : ""}{verifiedSouthNode?.verificationStatus === "verified" && <Check className="h-3.5 w-3.5 text-[var(--sc-teal)]" />}</span>
                </div>
                <div className="flex items-center justify-between border-b border-[var(--sc-line)] pb-3">
                  <span className="text-sm text-[var(--sc-stone)]">Chiron</span>
                  <span className="flex items-center gap-2 text-sm font-semibold text-[var(--sc-ivory)]">{verifiedChiron?.sign ?? "Unresolved"}{typeof verifiedChiron?.house === "number" ? ` · H${verifiedChiron.house}` : ""}{verifiedChiron?.verificationStatus === "verified" && <Check className="h-3.5 w-3.5 text-[var(--sc-teal)]" />}</span>
                </div>
                <div className="flex items-center justify-between border-b border-[var(--sc-line)] pb-3">
                  <span className="text-sm text-[var(--sc-stone)]">House cusps</span>
                  <span className="text-sm font-semibold text-[var(--sc-ivory)]">{verifiedHouses.length}/12 verified</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-[var(--sc-stone)]">Major aspects</span>
                  <span className="text-sm font-semibold text-[var(--sc-ivory)]">{verifiedAspects?.length ?? 0}</span>
                </div>
              </div>
            </div>
          </section>
        )}

        <section className="mb-6 grid gap-4 lg:grid-cols-[360px_1fr]">
          {supportedPlanetCount > 0 ? (
            <div className="sc-panel flex min-h-[300px] items-center justify-center p-6" data-testid="verified-astrology-atlas-panel">
              <div className="max-w-[290px] text-center">
                <div className="mx-auto grid h-16 w-16 place-items-center rounded-full border border-[var(--sc-line-gold)] bg-[rgba(217,182,111,.05)] text-[var(--sc-gold-bright)]"><Compass className="h-7 w-7" /></div>
                <p className="sc-eyebrow mt-5 justify-center">Personal Astrology Atlas</p>
                <h2 className="mt-2 font-serif text-2xl font-medium text-[var(--sc-ivory)]">Explore your supported sign-and-house placements.</h2>
                <p className="mt-3 text-sm leading-6 text-[var(--sc-stone)]">Your verified planets and points open into detailed meanings, gifts, tensions, questions, and practices without turning symbolic interpretation into fact.</p>
                <Link href="/systems/atlas" className="sc-button-secondary mt-5 inline-flex">Open your Atlas</Link>
              </div>
            </div>
          ) : (
            <div className="sc-panel flex min-h-[300px] items-center justify-center p-6" data-testid="local-astronomy-unresolved-panel">
              <div className="max-w-[280px] text-center">
                <div className="mx-auto grid h-16 w-16 place-items-center rounded-full border border-[var(--sc-line-gold)] bg-[rgba(217,182,111,.05)] text-[var(--sc-gold-bright)]"><Compass className="h-7 w-7" /></div>
                <p className="sc-eyebrow mt-5 justify-center">Natal wheel</p>
                <h2 className="mt-2 font-serif text-2xl font-medium text-[var(--sc-ivory)]">Unavailable locally without verified placements.</h2>
                <p className="mt-3 text-sm leading-6 text-[var(--sc-stone)]">Soul Codex does not draw sample planets, random aspects, approximate houses, or an invented wheel. Exact chart geometry appears only after the required astronomy evidence exists.</p>
              </div>
            </div>
          )}
          <div className="sc-panel p-6 sm:p-8"><p className="sc-eyebrow mb-3">Local biography</p><h2 className="mb-4 font-serif text-3xl font-medium text-[var(--sc-ivory)]">The story this profile currently tells.</h2><p className="text-base leading-8 text-[var(--sc-ivory-soft)]">{visibleBiography}</p><Link href={readingHref} className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-[var(--sc-gold-bright)] no-underline hover:text-white">Read the deeper pattern <BookOpen className="h-4 w-4" /></Link></div>
        </section>

        <div className="mb-6 rounded-2xl border border-[rgba(114,216,197,.18)] bg-[rgba(114,216,197,.04)] p-5"><div className="flex gap-3"><ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[var(--sc-teal)]" /><div><p className="font-semibold text-[var(--sc-ivory)]">Evidence boundary</p><p className="mt-1 text-sm leading-6 text-[var(--sc-stone)]">{verifiedFullNatal
                ? "Sun, Moon, Mercury, Venus, Mars, Jupiter, Saturn, Uranus, Neptune, Pluto, Rising, Midheaven, Equal House cusps, planetary house assignments, major aspects, Mean North/South Nodes, and Chiron are evidence-qualified or deterministically derived from verified inputs. Chiron uses live JPL Horizons qualified against Swiss Ephemeris; no approximation fallback is used."
                : supportedPlanetCount > 0
                  ? `${ultimateCodex.placements.length} planetary placements are evidence-qualified. Supported placements stay visible while unresolved components await independent verification. Symbolic meanings are reflection prompts, not measured personality effects.`
                  : hasVerifiedCore
                  ? "Sun and Moon are independently verified. Exact-input profiles can now request the full qualified natal chart; any still-unverified planets, Rising, Midheaven, houses, aspects, nodes, and Chiron remain withheld."
                  : hasRangeEvidence
                    ? "Unknown-time range analysis is complete. Stable-across-range placements may influence synthesis with explicit range provenance. Conditional placements remain branch-only; houses and Midheaven stay unavailable until birth time is known."
                    : "This local reading uses deterministic numerology only. The calendar Sun candidate is display-only until ephemeris verification or full-day range analysis. Time-sensitive astronomy remains unresolved rather than guessed."}</p></div></div></div>

        {canSeeInterpretationDepth && savedDepthIsHistorical ? (
          <section className="sc-panel p-5 sm:p-6" data-testid="identity-historical-depth" aria-label="Historical interpretation">
            <p className="sc-eyebrow">Saved reading · review required</p>
            <h2 className="mt-2 font-serif text-2xl font-medium text-[var(--sc-ivory)]">Your saved narrative needs review</h2>
            <p className="mt-3 text-sm leading-7 text-[var(--sc-ivory-soft)]">The local generation receipt no longer matches the saved inputs or supported policy. Current guidance uses available supported inputs instead. Your historical summary remains accessible in Deep Dive.</p>
            <Link href={readingHref} className="sc-button-primary mt-5 inline-flex">Review the saved reading</Link>
          </section>
        ) : canSeeInterpretationDepth ? (
          <section data-testid="identity-current-depth" aria-label="Saved interpretation">
            <p className="mb-3 text-sm leading-6 text-[var(--sc-stone)]">{localBinding === "matches" ? "Local numerology generation receipt matches the saved inputs and narrative. This is an integrity check, not independent verification of behavior." : "An exact source-input receipt is not established for this saved narrative."}</p>
            <DepthSoulGuide interpretation={profile.depthInterpretation} />
          </section>
        ) : (
          <section className="sc-panel sc-panel-gold p-5 sm:p-6" data-testid="free-offline-diamond-clarity">
            <p className="sc-eyebrow">Diamond clarity · Free</p>
            <h2 className="mt-2 font-serif text-2xl font-medium text-[var(--sc-ivory)]">Your supported core pattern</h2>
            <p className="mt-3 text-sm leading-7 text-[var(--sc-ivory-soft)]">{freeReading.diamondBrief ?? freeReading.summary}</p>
            <p className="mt-3 text-sm leading-7 text-[var(--sc-stone)]">{freeGuidance}</p>
            <Link href={readingHref} className="sc-button-primary mt-5 inline-flex">Open the full Free reading</Link>
          </section>
        )}
      </main>
    </div>
  );
}
