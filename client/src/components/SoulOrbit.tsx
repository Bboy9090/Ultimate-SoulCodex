import { useEffect, useState } from "react";
import OmniverseField from "./OmniverseField";
import { Link } from "wouter";
import { useActiveProfile } from "@/hooks/useActiveProfile";
import { useProductAccess } from "@/hooks/useProductAccess";
import { tierAllowsCapability } from "@shared/product-access";
import { circleOrbitInsights, compareFriendCharts } from "@/lib/friendChartCompatibility";
import { circleSharedPlacements, circleViewerPlacements, friendProjectionsAgree, soulCircleApi, type SoulCircleFriend } from "@/lib/soulCircleClient";
import { isCurrentOrbitProjection, resolveSoulOrbitPage, SOUL_ORBIT_PAGE_SIZE } from "@/lib/soulOrbitNavigation";

const PREVIEW_LIFETIME_MS = 60_000;

/** Fresh single-friend projection, discarded on selection/account change, hidden
 * document, or expiry. No extra fields, network writes, or persistent cache. */
function ConnectionPreview({ listFriend }: { listFriend: SoulCircleFriend }) {
  const id = listFriend.id;
  const { profile, isHydrated } = useActiveProfile();
  const { tier } = useProductAccess();
  const [loaded, setLoaded] = useState<{ listRow: SoulCircleFriend; friend: SoulCircleFriend } | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "unavailable" | "expired">("loading");
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    let generation = 0;
    let timer: number | undefined;
    let disposed = false;
    function clear() {
      generation++;
      window.clearTimeout(timer);
      setLoaded(null);
    }
    async function refresh() {
      clear();
      if (document.visibilityState !== "visible") { setState("expired"); return; }
      const ticket = generation;
      setState("loading");
      timer = window.setTimeout(() => {
        clear();
        setState("expired");
      }, PREVIEW_LIFETIME_MS);
      try {
        const row = await soulCircleApi.getFriend(id);
        if (disposed || ticket !== generation) return;
        if (row?.id !== id) { clear(); setState("unavailable"); return; }
        // Both endpoints must agree on the exact consented fields, not merely
        // the broad "shared" status (which can remain shared after a reduction).
        if (!friendProjectionsAgree(listFriend, row)) {
          clear();
          setState("unavailable");
          return;
        }
        setLoaded({ listRow: listFriend, friend: row });
        setState("ready");
      } catch {
        if (!disposed && ticket === generation) { clear(); setState("unavailable"); }
      }
    }
    function visibility() {
      if (document.visibilityState === "visible") void refresh();
      else { clear(); setState("expired"); }
    }
    void refresh();
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("focus", visibility);
    return () => {
      disposed = true;
      generation++;
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("focus", visibility);
    };
  }, [listFriend, revision]);

  // A refreshed list invalidates its previous private preview during render,
  // before the asynchronous effect can clear an older response.
  const friend = isCurrentOrbitProjection(listFriend, loaded) ? loaded!.friend : null;

  const theirs = circleSharedPlacements(friend?.theirChartStatus === "shared" ? friend.theirChart : null);
  const mine = circleViewerPlacements((profile as any)?.verifiedAstrologyData ?? profile?.astrologyData);
  const matches = compareFriendCharts(mine, theirs).friendshipMatches;
  const admitted = tierAllowsCapability(tier, "interpretation_depth") ? matches : matches.slice(0, 1);
  const insights = state === "ready" && isHydrated ? circleOrbitInsights(admitted) : [];
  return <div className="sco-orbit-preview mt-4 space-y-3" aria-live="polite" data-testid="circle-orbit-preview">
    {state === "loading" || !isHydrated ? <p className="text-sm text-[var(--sc-stone)]">Checking shared results…</p> : null}
    {state === "ready" && isHydrated && friend ? <>
      <h3 className="break-words font-serif text-xl text-[var(--sc-ivory)]">{friend.displayName}</h3>
      {insights.length ? <dl className="grid grid-cols-2 gap-2" data-testid="circle-orbit-insights">
        {insights.map(item => <div key={item.key} className="min-w-0 rounded-xl border border-[var(--sc-line)] bg-white/5 p-3">
          <dt className="text-xs font-semibold text-[var(--sc-gold-bright)]">{item.label}</dt>
          <dd className="mt-1 break-words text-sm leading-5 text-[var(--sc-ivory-soft)]">{item.text}</dd>
        </div>)}
      </dl> : <p className="text-sm text-[var(--sc-stone)]">No comparable verified friendship placements are available yet. This is not a relationship judgment.</p>}
      {insights.length > 0 && <p className="text-xs text-[var(--sc-stone)]">Symbolic sign comparison · not exact aspects or a relationship rating.</p>}
      <Link href={`/circle/${encodeURIComponent(id)}`} className="sc-button-primary inline-flex min-h-11 w-full justify-center no-underline" data-testid="circle-orbit-open">Open Combo &amp; Contrast →</Link>
    </> : null}
    {state === "expired" || state === "unavailable" ? <div>
      <p className="text-sm text-[var(--sc-stone)]">{state === "expired" ? "Preview expired. Refresh to check current sharing." : "Shared results could not be loaded."}</p>
      <button type="button" className="sc-button-secondary mt-2 min-h-11" onClick={() => setRevision(v => v + 1)}>Refresh preview</button>
    </div> : null}
  </div>;
}

/** Six selectable positions per page; the existing accessible list stays available. */
export default function SoulOrbit({ friends }: { friends: SoulCircleFriend[] }) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const { pageCount, currentPage, selectedIndex } = resolveSoulOrbitPage(friends, selectedId, page);
  const visible = friends.slice(currentPage * SOUL_ORBIT_PAGE_SIZE, (currentPage + 1) * SOUL_ORBIT_PAGE_SIZE);
  const selected = visible.find(row => row.id === selectedId);
  const selectAdjacentFriend = (direction: -1 | 1) => {
    const nextIndex = selectedIndex + direction;
    if (selectedIndex < 0 || nextIndex < 0 || nextIndex >= friends.length) return;
    setPage(Math.floor(nextIndex / SOUL_ORBIT_PAGE_SIZE));
    setSelectedId(friends[nextIndex].id);
  };
  if (!friends.length) return null;
  return <section className="sc-panel p-4" aria-label="Soul Orbit" data-testid="circle-orbit">
    <p className="sc-eyebrow">Soul Orbit</p>
    <h3 className="mt-1 font-serif text-2xl text-[var(--sc-ivory)]">Select a connection</h3>
    <div className="sco-orbit-stage sco-stage relative mx-auto mt-3 aspect-square w-full max-w-[22rem]">
      <OmniverseField palette="connection" pulseKey={selected?.id??"none"}/>
      <svg viewBox="0 0 320 320" className="sco-orbit-lines absolute inset-0 h-full w-full" aria-hidden="true">
        {[68, 109, 128].map(radius => <circle key={radius} cx="160" cy="160" r={radius} fill="none" stroke="currentColor" strokeOpacity=".28" className="text-[var(--sc-gold)]" strokeDasharray={radius === 128 ? "3 5" : undefined}/>)}
        {visible.map((row, index) => {
          const angle = (index * 60 - 90) * Math.PI / 180;
          return <line key={row.id} x1="160" y1="160" x2={160 + 109 * Math.cos(angle)} y2={160 + 109 * Math.sin(angle)} stroke="currentColor" strokeWidth={selected?.id === row.id ? 2.3 : .7} strokeOpacity={selected?.id === row.id ? ".95" : ".22"} className="text-[var(--sc-gold)]"/>;
        })}
      </svg>
      <div className="sco-orbit-core absolute left-1/2 top-1/2 flex aspect-square w-[22%] -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-full border border-[var(--sc-line-gold)] bg-[var(--sc-surface,#161c2a)] text-center">
        <span aria-hidden="true" className="text-xl text-[var(--sc-gold-bright)]">◇</span><span className="text-xs">You</span>
      </div>
      {visible.map((row, index) => {
        const angle = (index * 60 - 90) * Math.PI / 180;
        return <button key={row.id} type="button" aria-label={`Select ${row.displayName}`} aria-pressed={selected?.id === row.id}
          data-testid={`circle-orbit-select-${row.id}`} onClick={() => setSelectedId(row.id)}
          style={{ left: `${50 + 34 * Math.cos(angle)}%`, top: `${50 + 34 * Math.sin(angle)}%` }}
          className={`sco-orbit-node absolute flex min-h-11 w-[28%] -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-xl border p-1 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sc-gold)] ${selected?.id === row.id ? "border-[var(--sc-gold)] bg-[#353044] text-[var(--sc-ivory)]" : "border-[var(--sc-line)] bg-[#202538] text-[var(--sc-ivory-soft)]"}`}>
          <span aria-hidden="true" className="text-base text-[var(--sc-gold-bright)]">◇</span>
          <span className="block w-full truncate">{row.displayName}</span>
        </button>;
      })}
    </div>
    {selectedIndex >= 0 && friends.length > 1 && <nav className="sco-friend-step mt-3 flex items-center justify-between gap-2" aria-label="Switch between friends" data-testid="circle-friend-stepper">
      <button type="button" className="sc-button-secondary min-h-11" disabled={selectedIndex === 0} onClick={() => selectAdjacentFriend(-1)}>Previous friend</button>
      <span className="text-xs text-[var(--sc-stone)]" aria-live="polite">{selectedIndex + 1} of {friends.length}</span>
      <button type="button" className="sc-button-secondary min-h-11" disabled={selectedIndex === friends.length - 1} onClick={() => selectAdjacentFriend(1)}>Next friend</button>
    </nav>}
    {pageCount > 1 && <nav className="flex items-center justify-between gap-2" aria-label="Orbit pages">
      <button type="button" disabled={currentPage === 0} onClick={() => { setPage(currentPage - 1); setSelectedId(null); }} className="sc-button-secondary min-h-11">Previous page</button>
      <span className="text-xs">{currentPage + 1} / {pageCount}</span>
      <button type="button" disabled={currentPage + 1 === pageCount} onClick={() => { setPage(currentPage + 1); setSelectedId(null); }} className="sc-button-secondary min-h-11">Next page</button>
    </nav>}
    {selected ? <ConnectionPreview key={selected.id} listFriend={selected}/> : <p className="text-sm text-[var(--sc-stone)]">Choose a friend for a short preview, then open the full comparison.</p>}
  </section>;
}
