import {RelationshipLens} from "@/components/RelationshipLens";
import {AstralSeal} from "@/components/SoulAtlasInstruments";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useParams } from "wouter";
import { useQuery } from "@tanstack/react-query";
import Navigation from "@/components/navigation";
import { useActiveProfile } from "@/hooks/useActiveProfile";
import { useProductAccess } from "@/hooks/useProductAccess";
import { tierAllowsCapability } from "@shared/product-access";
import { CIRCLE_RELATIONSHIP_MODES, circleDailyReflection, circleLocalDate, circleRelationshipStory, compareFriendCharts, type CircleRelationshipMode } from "@/lib/friendChartCompatibility";
import {
  BIG_THREE,
  EVERYTHING_VERIFIED,
  SHARE_FIELD_OPTIONS,
  SoulCircleError,
  buildShareSelection,
  chartChips,
  circleSharedPlacements,
  circleShareMatchesSelection,
  circleViewerPlacements,
  disclosedChips,
  disclosedPlacementRows,
  friendProjectionsAgree,
  needsVerification,
  soulCircleApi,
  toggleField,
  type ShareSelection,
  type SoulCircleChart,
  type SoulCircleField,
  type SoulCircleFriend,
} from "@/lib/soulCircleClient";

function PlacementDisclosure({ chart, label }: { chart: SoulCircleChart | null | undefined; label: string }) {
  const placements = disclosedPlacementRows(chart);
  if (!placements.length) return null;
  return <details className="mt-3 rounded-xl border border-[var(--sc-line)] p-3">
    <summary className="min-h-11 cursor-pointer text-sm font-semibold text-[var(--sc-gold-bright)]">{label} ({placements.length})</summary>
    <dl className="mt-2 space-y-2 text-sm" aria-label={label}>
      {placements.map(row => <div key={row.key} className="flex flex-wrap items-baseline justify-between gap-2"><dt className="font-semibold">{row.label}</dt><dd className="text-[var(--sc-stone)]">{row.sign} · House {row.house}</dd></div>)}
    </dl>
  </details>;
}

function ChipRow({ chart, label, all = false }: { chart: SoulCircleChart | null | undefined; label: string; all?: boolean }) {
  const chips = all ? disclosedChips(chart) : chartChips(chart);
  if (chips.length === 0) return null;
  return (
    <div className="mt-3 flex flex-wrap gap-2" aria-label={label}>
      {chips.map((chip) => <span key={chip.key} className="sc-trust-chip">{chip.label}: {chip.value}</span>)}
    </div>
  );
}

export default function SoulCircleFriendPage() {
  const { id = "" } = useParams<{ id: string }>();
  const account = useQuery<{ id: string } | null>({ queryKey: ["/api/auth/user"], refetchOnMount: "always" });
  const user = account.isError || account.isFetching ? null : account.data ?? null;
  const retryAccount = account.refetch;
  if (!user?.id || !id) return <div className="sc-app-shell"><Navigation /><main className="sc-page">
    <h1 className="font-serif text-3xl text-[var(--sc-ivory)]">Soul Circle friend</h1>
    <p className="mt-3" role="status">{account.isFetching ? "Checking your account…" : account.isError ? "Your account could not be checked." : "Connect your account to view this friend."}</p>
    {account.isError && <button type="button" className="sc-button-secondary my-3" onClick={() => void retryAccount()}>Retry account check</button>}
    <Link href="/circle">Back to Soul Circle</Link>
  </main></div>;
  return <SoulCircleFriendAccountView key={JSON.stringify([user.id, id])} id={id} />;
}

function SoulCircleFriendAccountView({ id }: { id: string }) {
  const [, navigate] = useLocation();
  const { profile, isHydrated } = useActiveProfile();
  const { tier } = useProductAccess();
  const deeperUnlocked = tierAllowsCapability(tier, "interpretation_depth");

  const [friend, setFriend] = useState<SoulCircleFriend | null>(null);
  const [friends, setFriends] = useState<SoulCircleFriend[]>([]);
  const [mode, setMode] = useState<CircleRelationshipMode>("friendship");
  const [lensOpen, setLensOpen] = useState(false);
  const [today, setToday] = useState(()=>circleLocalDate(new Date()));
  useEffect(()=>{
    const update=()=>setToday(circleLocalDate(new Date()));
    const timer=window.setInterval(update,60000);
    window.addEventListener("focus",update);
    document.addEventListener("visibilitychange",update);
    return ()=>{window.clearInterval(timer);window.removeEventListener("focus",update);document.removeEventListener("visibilitychange",update);};
  },[]);
  const [missing, setMissing] = useState(false);
  const [error, setError] = useState("");
  const [fields, setFields] = useState<SoulCircleField[]>([]);
  const [displayName, setDisplayName] = useState("");
  const [saving, setSaving] = useState(false);
  const [receipt, setReceipt] = useState("");
  const [needsVerify, setNeedsVerify] = useState(false);

  const requestVersion = useRef(0);
  const active = useRef(false);
  const mutating = useRef(false);
  const refreshTimer = useRef<number | undefined>(undefined);
  const [expired, setExpired] = useState(false);
  const discard = useCallback(() => {
    ++requestVersion.current;
    window.clearTimeout(refreshTimer.current);
    setFriend(null); setFriends([]); setFields([]); setDisplayName(""); setReceipt(""); setLensOpen(false); setExpired(true);
  }, []);
  const load = useCallback(async () => {
    const version = ++requestVersion.current;
    window.clearTimeout(refreshTimer.current);
    if (document.visibilityState !== "visible" || !navigator.onLine) { discard(); return null; }
    setExpired(false);
    refreshTimer.current = window.setTimeout(discard, 60_000);
    setFriend(null);
    setLensOpen(false);
    setFriends([]);
    setReceipt("");
    setMissing(false);
    setError("");
    try {
      const [loaded, rows] = await Promise.all([soulCircleApi.getFriend(id), soulCircleApi.listFriends()]);
      if (version !== requestVersion.current) return null;
      if (!Array.isArray(rows) || loaded?.id !== id) { setError("Could not check this friendship. Refresh shared results."); return null; }
      if (!rows.some(row => row.id === id)) { setMissing(true); return null; }
      const currentRows = rows.filter(row => row.id === id);
      if (currentRows.length !== 1 || !friendProjectionsAgree(currentRows[0], loaded)) {
        setError("Sharing changed while this connection was loading. Refresh shared results to check the current permissions.");
        return null;
      }
      setFriends(rows);
      setFriend(loaded);
      setFields(loaded.iShare?.fields ?? []);
      setDisplayName(loaded.myPreview?.displayName ?? "");
      setMissing(false);
      return loaded;
    } catch (failure) {
      if (version !== requestVersion.current) return null;
      setFriend(null);
      setFriends([]);
      setFields([]);
      setDisplayName("");
      if (failure instanceof SoulCircleError && (failure.status === 404 || failure.code === "soul_circle_not_found")) setMissing(true);
      else setError(failure instanceof SoulCircleError ? failure.message : "This friend could not be loaded.");
      return null;
    }
  }, [id, discard]);

  useEffect(() => {
    active.current = true;
    const visibility = () => { if (document.visibilityState !== "visible") discard(); else void load(); };
    const restore = (event: PageTransitionEvent) => { if (event.persisted) void load(); };
    void load();
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("offline", discard);
    window.addEventListener("online", visibility);
    window.addEventListener("pagehide", discard);
    window.addEventListener("pageshow", restore);
    return () => {
      active.current = false; requestVersion.current++; window.clearTimeout(refreshTimer.current);
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("offline", discard); window.removeEventListener("online", visibility);
      window.removeEventListener("pagehide", discard); window.removeEventListener("pageshow", restore);
    };
  }, [load, discard]);

  // Comparison happens here, on this device, against this person's own saved chart.
  const comparison = useMemo(() => {
    const theirs = circleSharedPlacements(friend?.theirChartStatus === "shared" ? friend.theirChart : null);
    const mine = isHydrated ? circleViewerPlacements((profile as any)?.verifiedAstrologyData ?? profile?.astrologyData) : [];
    const result = compareFriendCharts(mine, theirs);
    return { result: result.friendshipMatches.length ? result : null, theirs: theirs.length, mine: mine.length };
  }, [friend?.theirChart, friend?.theirChartStatus, profile, isHydrated]);

  async function confirmSharing(selection: ShareSelection | null) {
    const refreshed = await load();
    if (!active.current || !refreshed) return;
    if (!circleShareMatchesSelection(refreshed, selection)) {
      setError("Sharing changed during the request. Review the current permissions before making another change.");
      return;
    }
    setReceipt(selection ? "Sharing saved. The current disclosure is shown below." : "Sharing stopped. This friend no longer receives your chart.");
  }

  async function saveSharing() {
    if (mutating.current || !friend) return;
    setError(""); setNeedsVerify(false); setReceipt("");
    const built = buildShareSelection(fields, displayName);
    if (!built.ok) { setError(built.message); return; }
    mutating.current = true; setSaving(true);
    try {
      await soulCircleApi.setShare(id, built.selection);
      if (active.current) await confirmSharing(built.selection);
    } catch (failure) {
      if (active.current) {
        if (needsVerification(failure)) {
          // Server explicitly rejected the selection before writing consent.
          setNeedsVerify(true);
          setError((failure as SoulCircleError).message);
        } else {
          // Network/invalid response can follow a completed mutation. Never
          // retain the former preview as proof the mutation did not happen.
          const refreshed = await load();
          if (active.current && refreshed) setError("Could not confirm the sharing request. Review the currently saved permissions before trying again.");
        }
      }
    } finally { mutating.current = false; if (active.current) setSaving(false); }
  }

  async function act(run: () => Promise<void>, failureMessage: string, after?: () => void) {
    if (mutating.current || !friend) return;
    mutating.current = true; setSaving(true); setError(""); setNeedsVerify(false); setReceipt("");
    try { await run(); if (active.current) { after ? after() : await confirmSharing(null); } }
    catch (failure) {
      if (active.current) {
        const refreshed = await load();
        if (active.current && refreshed) setError(`${failureMessage} The current permissions are shown. Review them before trying again.`);
      }
    }
    finally { mutating.current = false; if (active.current) setSaving(false); }
  }

  const identityHref = (profile as any)?.id ? `/profile/${(profile as any).id}` : "/create";
  const visiblePerspectives = comparison.result ? (deeperUnlocked ? comparison.result.friendshipPerspectives : comparison.result.friendshipPerspectives.slice(0, 1)) : [];
  const visibleMoments = comparison.result ? (deeperUnlocked ? comparison.result.conversationMoments : comparison.result.conversationMoments.slice(0, 2)) : [];
  const admittedMatches = comparison.result ? (deeperUnlocked ? comparison.result.friendshipMatches : comparison.result.friendshipMatches.slice(0, 1)) : [];
  const story = circleRelationshipStory(admittedMatches, mode);
  const daily = circleDailyReflection(admittedMatches,mode,today);
  const connectionBasis = story?.basis.find(row => row.key === story.anchorKey);
  const frictionBasis = story?.basis.find(row => row.key === story.frictionKey);
  const differenceBasis = story?.basis.find(row => row.key === story.differenceKey);
  const currentIndex = friends.findIndex(row => row.id === id);
  const previous = currentIndex > 0 ? friends[currentIndex - 1] : undefined;
  const next = currentIndex >= 0 ? friends[currentIndex + 1] : undefined;

  if (missing) {
    return (
      <div className="sc-app-shell"><Navigation /><main className="sc-page">
        <section className="sc-panel max-w-xl p-6" data-testid="circle-friend-missing">
          <h1 className="font-serif text-2xl text-[var(--sc-ivory)]">That friend isn&apos;t in your circle</h1>
          <Link href="/circle" className="sc-button-secondary mt-4 inline-flex no-underline">Back to Soul Circle</Link>
        </section>
      </main></div>
    );
  }

  return (
    <div className="sc-app-shell">
      <Navigation />
      <main className="sc-page">
        <Link href="/circle" className="text-sm text-[var(--sc-gold-bright)] no-underline">← Soul Circle</Link>
        <header className="sca-stage my-3 border border-[var(--sc-line-gold)] p-4 sm:p-6"><AstralSeal kind="connection"/>
          <div className="relative flex flex-wrap items-center justify-between gap-3"><div>
          <p className="sc-eyebrow">You &amp; your friend</p>
          <h1 className="mt-1 font-serif text-[clamp(1.8rem,5vw,2.8rem)] leading-[1.1] text-[var(--sc-ivory)]" data-testid="circle-friend-name">{friend?.displayName ?? (expired ? "Shared view expired" : error ? "Shared view unavailable" : "Loading…")}</h1>
          </div><button type="button" onClick={() => void load()} className="sc-button-secondary" disabled={saving}>Refresh shared results</button></div>
        </header>
        {friends.length > 0 && <nav aria-label="Switch friends" className="sc-panel scr-friend-switcher mt-3 mb-3 p-3" data-testid="circle-friend-switcher">
          <details><summary className="min-h-11 cursor-pointer font-semibold text-[var(--sc-ivory)]">Switch friends <span className="ml-2 text-xs text-[var(--sc-stone)]">{currentIndex+1} of {friends.length}</span></summary>
          <ul className="mt-2 max-h-44 space-y-1 overflow-y-auto overscroll-contain" aria-label="Friends in your circle">
            {friends.map(row=><li key={row.id}><Link href={`/circle/${encodeURIComponent(row.id)}`} aria-current={row.id===id?"page":undefined} data-testid={`circle-switch-friend-${row.id}`} className={`flex min-h-11 items-center gap-3 rounded-lg px-3 py-2 no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sc-gold)] ${row.id===id?"border border-[var(--sc-line-gold)] bg-white/10":"border border-transparent"}`}><span className="flex min-w-0 flex-1 flex-col"><strong className="break-words text-sm text-[var(--sc-ivory)]">{row.displayName}</strong><span className="text-xs text-[var(--sc-stone)]">{row.theirChartStatus==="shared"?"Shared results available":row.theirChartStatus==="unavailable"?"Awaiting verification":"Private"}</span></span>{row.id===id&&<span className="text-xs text-[var(--sc-gold-bright)]">Selected</span>}</Link></li>)}
          </ul></details>
          <div className="mt-2 flex flex-wrap justify-between gap-2">{previous&&<Link href={`/circle/${encodeURIComponent(previous.id)}`} className="sc-button-secondary inline-flex min-h-11">← Previous friend</Link>}{next&&<Link href={`/circle/${encodeURIComponent(next.id)}`} className="sc-button-secondary ml-auto inline-flex min-h-11">Next friend →</Link>}</div>
        </nav>}

        {error ? (
          <p role="alert" className="mb-4 rounded-xl border border-[rgba(255,120,120,.3)] bg-[rgba(255,120,120,.06)] p-3 text-sm text-[var(--sc-ivory-soft)]">
            {error}{needsVerify ? <> <Link href={identityHref} className="font-semibold text-[var(--sc-gold-bright)]">Open your Identity to verify →</Link></> : null}
          </p>
        ) : null}

        {expired && <p role="status" className="mb-3 text-sm text-[var(--sc-stone)]">Shared results are hidden until refreshed. Unsaved sharing selections may need to be re-entered.</p>}
        {friend ? (
          <div className="grid gap-5 lg:grid-cols-2">
            <section className="sc-panel p-5 lg:col-span-2" aria-labelledby="circle-compare-title" data-testid="circle-compare">
              <p className="sc-eyebrow">Friendship &amp; relationships · Compared on your device</p>
              <h2 id="circle-compare-title" className="mt-2 font-serif text-2xl text-[var(--sc-ivory)]">You &amp; {friend.displayName}</h2>
              <fieldset className="mt-4 min-w-0" data-testid="circle-relationship-mode"><legend className="text-sm font-semibold text-[var(--sc-ivory)]">Choose a relationship perspective</legend>
                <div className="mt-2 flex flex-wrap gap-2">{CIRCLE_RELATIONSHIP_MODES.map(value=><label key={value} className="scr-mode inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-[var(--sc-line)] px-3 py-2 text-sm"><input type="radio" name="circle-relationship-perspective" value={value} checked={mode===value} onChange={()=>setMode(value)} className="accent-[var(--sc-gold)]" />{value==="friendship"?"Friendship":value==="romantic"?"Romantic":"Family"}</label>)}</div>
                <p className="mt-2 text-xs text-[var(--sc-stone)]">This changes only your private reflection, not the relationship status, shared information or access permissions.</p>
              </fieldset>
              {!isHydrated ? <p role="status" className="mt-3 text-sm">Loading your saved profile…</p> : comparison.result ? (
                <>
                  {story&&<div className="mt-4 grid gap-3 md:grid-cols-2" data-testid="circle-relationship-story">
                    <div className="min-w-0 rounded-2xl border border-[var(--sc-line)] bg-white/5 p-4"><h3 className="mt-2 font-semibold text-[var(--sc-ivory)]">How you might click</h3>{connectionBasis && <p className="text-xs leading-5 text-[var(--sc-gold-bright)]" data-testid="circle-strength-basis">{connectionBasis.label} · You: {connectionBasis.yours} · Them: {connectionBasis.theirs}</p>}<p className="mt-1 text-base leading-7 text-[var(--sc-ivory-soft)]">{story.connection}</p></div>
                    <div className="min-w-0 rounded-2xl border border-[var(--sc-line)] bg-white/5 p-4"><h3 className="mt-2 font-semibold text-[var(--sc-ivory)]">Where you may clash</h3>{frictionBasis && <p className="text-xs leading-5 text-[var(--sc-gold-bright)]" data-testid="circle-friction-basis">{frictionBasis.label} · You: {frictionBasis.yours} · Them: {frictionBasis.theirs}</p>}<p className="mt-1 text-base leading-7 text-[var(--sc-ivory-soft)]">{story.friction}</p></div>
                    <div className="min-w-0 rounded-2xl border border-[var(--sc-line)] bg-white/5 p-4"><h3 className="mt-2 font-semibold text-[var(--sc-ivory)]">Different approaches</h3>{differenceBasis && <p className="text-xs leading-5 text-[var(--sc-gold-bright)]">{differenceBasis.label} · You: {differenceBasis.yours} · Them: {differenceBasis.theirs}</p>}<p className="mt-1 text-base leading-7 text-[var(--sc-ivory-soft)]">{story.difference}</p></div>
                    <div className="rounded-2xl border border-[var(--sc-line-gold)] p-4"><h3 className="mt-2 font-semibold text-[var(--sc-gold-bright)]">Try this together</h3><p className="mt-1 text-sm leading-6 text-[var(--sc-ivory-soft)]">{story.action}</p></div>
                  </div>}
                  <details className="scd-planet-brief mt-4" data-testid="circle-interactive-comparison" onToggle={event => setLensOpen(event.currentTarget.open)}><summary>Explore your interactive comparison</summary>{lensOpen && <RelationshipLens matches={admittedMatches} mode={mode}/>}</details>
                  {daily&&<section className="scr-daily mt-5 rounded-xl border border-[var(--sc-line)] p-4" aria-label="Today’s relationship practice" data-testid="circle-daily-reflection"><p className="sc-eyebrow"><time dateTime={daily.date}>{daily.date}</time> · {daily.focus}</p><h3 className="mt-2 font-serif text-xl text-[var(--sc-ivory)]">Today’s relationship practice</h3><p className="mt-2 text-sm leading-6 text-[var(--sc-ivory-soft)]">{daily.reflection}</p><p className="mt-2 text-sm font-semibold leading-6 text-[var(--sc-gold-bright)]">{daily.action}</p><details className="mt-2"><summary className="min-h-11 cursor-pointer text-sm">Why this theme?</summary><p className="text-xs leading-5 text-[var(--sc-stone)]">{daily.basis.label}: You — {daily.basis.yours}; them — {daily.basis.theirs}. This rotates existing shared chart themes by your local calendar date, not current planetary transits or a prediction.</p></details></section>}
                  <div className="mt-3 flex flex-wrap gap-2">
                    <span className="sc-trust-chip">Evidence: {admittedMatches.length}/4 friendship placements in this reading</span>
                    <span className="sc-trust-chip">Symbolic comparison, not a relationship rating</span>
                  </div>
                  <details className="mt-4"><summary className="min-h-11 cursor-pointer font-semibold text-[var(--sc-gold-bright)]">Explore your shared chart details</summary>
                  {story&&<div className="mt-2" data-testid="circle-chart-pair"><p className="text-xs text-[var(--sc-stone)]">Side-by-side shared signs only. Exact inter-chart aspects are not calculated.</p><dl className="mt-3 space-y-2">{story.basis.map(row=><div key={row.key} className="rounded-lg border border-[var(--sc-line)] p-3"><dt className="text-sm font-semibold">{row.label}</dt><dd className="mt-2 grid grid-cols-2 gap-2 text-sm"><span className="min-w-0 break-words">You: {row.yours}</span><span className="min-w-0 break-words">Them: {row.theirs}</span></dd></div>)}</dl></div>}
                  <div className="mt-4 grid gap-3 md:grid-cols-2">
                    {visiblePerspectives.map((item) => (
                      <article key={item.key} className="rounded-xl border border-white/10 bg-black/15 p-4">
                        <h3 className="font-serif text-xl text-[var(--sc-ivory)]">{item.label}</h3>
                        <p className="mt-2 text-sm leading-6 text-[var(--sc-ivory-soft)]">{item.youExperienceThem}</p>
                        <p className="mt-2 text-sm leading-6 text-[var(--sc-stone)]">{item.theyExperienceYou}</p>
                        <p className="mt-3 text-sm leading-6"><strong>Potential strength: </strong>{item.strength}</p>
                        <p className="mt-2 text-sm leading-6"><strong>Possible friction: </strong>{item.watchPoint}</p>
                        <p className="mt-2 text-sm leading-6"><strong>Try together: </strong>{item.repair}</p>
                      </article>
                    ))}
                  </div>
                  </details>
                  {visibleMoments.length > 0 ? (
                    <details className="scd-planet-brief mt-5" data-testid="circle-conversation-lab">
                      <summary>Conversation prompts</summary>
                      <div className="mt-3 grid gap-3 md:grid-cols-2">
                        {visibleMoments.map((moment) => (
                          <article key={moment.key} className="rounded-xl border border-white/10 bg-black/15 p-4">
                            <h4 className="font-serif text-lg text-[var(--sc-ivory)]">{moment.label}</h4>
                            <p className="mt-1 text-xs text-[var(--sc-stone)]">{moment.basis}</p>
                            <p className="mt-3 text-base font-semibold leading-7 text-[var(--sc-gold-bright)]">{moment.question}</p>
                            <p className="mt-2 text-sm leading-6 text-[var(--sc-stone)]">{moment.followUp}</p>
                          </article>
                        ))}
                      </div>
                    </details>
                  ) : null}
                  {!deeperUnlocked && (comparison.result.friendshipPerspectives.length > visiblePerspectives.length || comparison.result.conversationMoments.length > visibleMoments.length) ? (
                    <p className="mt-4 text-sm text-[var(--sc-stone)]">Free includes a first look. <Link href="/pricing" className="font-semibold text-[var(--sc-gold-bright)]">Soul Codex+</Link> opens the rest of the supported placements.</p>
                  ) : null}
                  <p className="mt-4 text-xs leading-5 text-[var(--sc-stone)]">Symbolic reflection from placements you both have verified, not a measure of the friendship or a prediction. Your own chart never leaves this device to make this comparison.</p>
                </>
              ) : (
                <p className="mt-3 text-sm leading-6 text-[var(--sc-stone)]" data-testid="circle-compare-unavailable">
                  {comparison.theirs === 0
                    ? "A relationship reflection needs them to share a verified Moon sign or verified friendship placements with you."
                    : comparison.mine === 0 ? <>Verify your own chart to compare shared placements. <Link href={identityHref} className="font-semibold text-[var(--sc-gold-bright)]">Verify your chart →</Link></> : "There are no matching verified friendship placements yet. Missing results are not a negative relationship judgment."}
                </p>
              )}
            </section>

            <section className="sc-panel p-5" aria-labelledby="circle-theirs-title" data-testid="circle-theirs">
              <h2 id="circle-theirs-title" className="font-serif text-2xl text-[var(--sc-ivory)]">What they share with you</h2>
              {friend.theirChartStatus === "shared" ? (
                <>
                  <ChipRow chart={friend.theirChart} label="Their shared signs" all />
                  <PlacementDisclosure chart={friend.theirChart} label="Their shared planets and houses" />
                  <p className="mt-3 text-xs leading-5 text-[var(--sc-stone)]">Only the fields they chose and the verified chart facts available to share. Refresh checks their current permissions.</p>
                </>
              ) : friend.theirChartStatus === "unavailable" ? (
                <p className="mt-3 text-sm leading-6 text-[var(--sc-stone)]">They chose to share, but none of the selected results are currently available. Nothing is guessed in the meantime.</p>
              ) : (
                <p className="mt-3 text-sm leading-6 text-[var(--sc-stone)]">They haven&apos;t shared anything with you yet. You don&apos;t need to do anything; their selected results will appear here if they choose to share.</p>
              )}
            </section>

            <section className="sc-panel p-5" aria-labelledby="circle-mine-title" data-testid="circle-sharing">
              <h2 id="circle-mine-title" className="font-serif text-2xl text-[var(--sc-ivory)]">What you share with them</h2>
              <p className="mt-2 text-sm leading-6 text-[var(--sc-stone)]">Only this friend, only what you tick. Nothing is shared until you save. Chart results are independently verified; selected values may update when your chart changes.</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" className="sc-button-secondary" disabled={saving} onClick={() => setFields(BIG_THREE)}>Sun, Moon &amp; Rising</button>
                <button type="button" className="sc-button-secondary" disabled={saving} onClick={() => setFields(EVERYTHING_VERIFIED)}>Everything verified</button>
                <button type="button" className="sc-button-secondary" disabled={saving} onClick={() => setFields([])}>Clear picks</button>
              </div>
              <fieldset className="mt-4 space-y-3" disabled={saving}>
                <legend className="sr-only">Choose what this friend can see</legend>
                {SHARE_FIELD_OPTIONS.map((option) => (
                  <label key={option.field} className="flex min-h-11 cursor-pointer items-start gap-3 py-1 text-sm text-[var(--sc-ivory-soft)]">
                    <input type="checkbox" className="mt-1 h-5 w-5 shrink-0" checked={fields.includes(option.field)} onChange={() => setFields((current) => toggleField(current, option.field))} data-testid={`circle-field-${option.field}`} />
                    <span><span className="font-semibold">{option.label}</span><span className="block text-xs text-[var(--sc-stone)]">{option.hint}</span></span>
                  </label>
                ))}
              </fieldset>
              {fields.includes("displayName") ? (
                <div className="mt-3">
                  <label htmlFor="circle-display-name" className="text-sm text-[var(--sc-ivory-soft)]">Name this friend sees</label>
                  <input id="circle-display-name" value={displayName} disabled={saving} maxLength={80} onChange={(event) => setDisplayName(event.target.value)} className="mt-2 w-full rounded-xl border border-white/10 bg-black/20 p-3 text-sm text-[var(--sc-ivory)]" autoComplete="off" />
                </div>
              ) : null}
              {!buildShareSelection(fields,displayName).ok && <p className="mt-3 text-sm text-[var(--sc-stone)]" data-testid="circle-sharing-draft-note">{fields.length === 0 ? (friend.iShare ? "No fields selected. Use Stop sharing to withdraw your current permission." : "Select what this friend may see before saving.") : "Enter the chosen name, or untick the name option."}</p>}
              <div className="mt-4 flex flex-wrap gap-2">
                <button type="button" onClick={saveSharing} disabled={saving || !buildShareSelection(fields,displayName).ok} className="sc-button-primary" data-testid="circle-save-sharing">{saving ? "Saving…" : friend.iShare ? "Update or renew sharing" : "Start sharing"}</button>
                {friend.iShare ? <button type="button" className="sc-button-secondary" onClick={() => act(() => soulCircleApi.stopSharing(id), "Could not stop sharing.")} disabled={saving} data-testid="circle-stop-sharing">Stop sharing</button> : null}
              </div>
              {receipt && <p role="status" className="mt-3 text-sm text-[var(--sc-ivory-soft)]" data-testid="circle-sharing-receipt">{receipt}</p>}
              {friend.iShare ? (
                <div className="mt-4 rounded-xl border border-[var(--sc-line-gold)] p-3" data-testid="circle-my-preview">
                  <p className="text-xs font-bold uppercase tracking-[.12em] text-[var(--sc-stone)]">Current permission · not unsaved picks</p>
                  <ChipRow chart={friend.myPreview} label="What this friend sees of you" all />
                  <PlacementDisclosure chart={friend.myPreview} label="Your shared planets and houses" />
                  {disclosedChips(friend.myPreview).length === 0 ? <p className="mt-2 text-xs text-[var(--sc-stone)]">None of the saved choices are currently available to share.</p> : null}
                  <p className="mt-2 text-xs text-[var(--sc-stone)]">Sharing expires {new Date(friend.iShare.expiresAt).toLocaleDateString()}; renew it explicitly or stop at any time.</p>
                </div>
              ) : null}
            </section>

            <section className="sc-panel p-5 lg:col-span-2" aria-label="Leave or block">
              <div className="flex flex-wrap gap-3">
                <button type="button" className="sc-button-secondary" disabled={saving} data-testid="circle-remove" onClick={() => { if (window.confirm(`Remove ${friend.displayName} from your Soul Circle? Both of you stop sharing with each other.`)) void act(() => soulCircleApi.removeFriend(id), "Could not remove this friend.", () => navigate("/circle")); }}>Remove from circle</button>
                <button type="button" className="sc-button-secondary" disabled={saving} data-testid="circle-block" onClick={() => { if (window.confirm(`Block ${friend.displayName}? They won't be told, and sharing stops immediately both ways.`)) void act(() => soulCircleApi.blockFriend(id), "Could not block this person.", () => navigate("/circle")); }}>Block</button>
              </div>
            </section>
          </div>
        ) : null}
      </main>
    </div>
  );
}
