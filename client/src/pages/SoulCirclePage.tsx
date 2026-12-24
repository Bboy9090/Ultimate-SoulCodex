import {AstralSeal} from "@/components/SoulAtlasInstruments";
import SoulOrbit from "@/components/SoulOrbit";
import { useCallback, useEffect, useRef, useState } from "react";
import PhoneAlertsCard from "@/components/PhoneAlertsCard";
import { Capacitor } from "@capacitor/core";
import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { Copy, Share2, UsersRound } from "lucide-react";
import Navigation from "@/components/navigation";
import {
  SoulCircleError,
  chartChips,
  currentCircleUpdates,
  circleInviteOriginForRuntime,
  disclosedPlacementRows,
  inviteMessage,
  inviteUrl,
  notificationText,
  pendingCircleInvite,
  soulCircleApi,
  splitUpdates,
  type SoulCircleFriend,
  type SoulCircleInviteRow,
  type SoulCircleNotifications,
} from "@/lib/soulCircleClient";

type CurrentUser = { id: string } | null;

function readPendingInvite(): string | null {
  try { return pendingCircleInvite(window.sessionStorage); } catch { return null; }
}

function friendStatus(friend: SoulCircleFriend): string {
  if (friend.theirChartStatus === "shared") return "Shared with you";
  if (friend.theirChartStatus === "unavailable") return "Shared, but nothing is verified yet";
  return "Hasn't shared with you yet";
}

export default function SoulCirclePage() {
  const account = useQuery<CurrentUser>({ queryKey: ["/api/auth/user"], refetchOnMount: "always" });
  const user = account.isError || account.isFetching ? null : account.data ?? null;
  const retryAccount = account.refetch;
  if (account.isError) return <div className="sc-app-shell"><Navigation /><main className="sc-page"><section className="sc-panel p-6" data-testid="circle-account-error"><h1 className="font-serif text-2xl">Couldn’t check your account</h1><p className="mt-3 text-sm">Your circle stays private until the account is confirmed.</p><button type="button" className="sc-button-primary mt-4" onClick={() => void retryAccount()}>Retry account check</button></section></main></div>;
  return <SoulCircleAccountView key={JSON.stringify([user?.id ?? null, account.isFetching])} user={user} userLoading={account.isFetching} />;
}

function SoulCircleAccountView({ user, userLoading }: { user: CurrentUser; userLoading: boolean }) {
  const [friends, setFriends] = useState<SoulCircleFriend[] | null>(null);
  const [invites, setInvites] = useState<SoulCircleInviteRow[]>([]);
  const [updates, setUpdates] = useState<SoulCircleNotifications>({ unread: 0, items: [] });
  const [showAllUpdates, setShowAllUpdates] = useState(false);
  const [error, setError] = useState("");
  const [loadFailed, setLoadFailed] = useState(false);
  const [expired, setExpired] = useState(false);
  const [inviterName, setInviterName] = useState("");
  const [createdInvite, setCreatedInvite] = useState<{ id: string; url: string; expiresAt: string } | null>(null);
  const createdLink = createdInvite?.url ?? "";
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [pendingToken] = useState(() => (typeof window === "undefined" ? null : readPendingInvite()));
  const signedIn = Boolean(user);
  const inviteOrigin = circleInviteOriginForRuntime(typeof window === "undefined" ? "" : window.location.origin, Capacitor.isNativePlatform(), import.meta.env?.VITE_API_URL);
  const requestVersion = useRef(0);
  const freshnessTimer = useRef<number | undefined>(undefined);
  const active = useRef(false);
  const writing = useRef(false);
  const discard = useCallback(() => {
    ++requestVersion.current;
    window.clearTimeout(freshnessTimer.current);
    setExpired(true);
    setLoadFailed(false);
    setError("");
    setFriends(null);
    setInvites([]);
    setUpdates({ unread: 0, items: [] });
  }, []);

  const load = useCallback(async () => {
    if (document.visibilityState !== "visible" || !navigator.onLine) { discard(); return; }
    const version = ++requestVersion.current;
    window.clearTimeout(freshnessTimer.current);
    freshnessTimer.current = window.setTimeout(discard, 60_000);
    setExpired(false);
    setFriends(null);
    setInvites([]);
    setUpdates({ unread: 0, items: [] });
    setLoadFailed(false);
    setError("");
    try {
      const [friendRows, inviteRows, updateRows] = await Promise.all([
        soulCircleApi.listFriends(),
        soulCircleApi.listInvites(),
        soulCircleApi.listNotifications(),
      ]);
      if (version !== requestVersion.current) return;
      if (!Array.isArray(friendRows) || !Array.isArray(inviteRows) || !Array.isArray(updateRows?.items) || !Number.isInteger(updateRows.unread)) {
        throw new Error("Invalid circle response");
      }
      setFriends(friendRows);
      setInvites(inviteRows);
      setUpdates(currentCircleUpdates(updateRows,friendRows));
      // A successful roster proves whether the one-time link remains open.
      // A network failure, in contrast, is not proof that the token is invalid.
      setCreatedInvite(previous => previous && inviteRows.some(row => row.id === previous.id && row.status === "open") ? previous : null);
      setError("");
    } catch (failure) {
      if (version !== requestVersion.current) return;
      window.clearTimeout(freshnessTimer.current);
      setError(failure instanceof SoulCircleError ? failure.message : "Soul Circle could not be loaded.");
      setFriends(null);
      setLoadFailed(true);
      setInvites([]);
      setUpdates({ unread: 0, items: [] });
      // A link successfully created immediately before a roster refresh is
      // still a real created link. Do not lose the only copy on a list error.
    }
  }, [discard]);

  useEffect(() => {
    if (!signedIn) return;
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
      active.current = false; requestVersion.current++; window.clearTimeout(freshnessTimer.current);
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("offline", discard); window.removeEventListener("online", visibility);
      window.removeEventListener("pagehide", discard); window.removeEventListener("pageshow", restore);
    };
  }, [signedIn, load, discard]);

  useEffect(() => {
    if (!createdInvite) return;
    const remaining = Math.max(0, Date.parse(createdInvite.expiresAt) - Date.now());
    const timer = window.setTimeout(() => setCreatedInvite(previous => previous?.id === createdInvite.id ? null : previous), remaining);
    return () => window.clearTimeout(timer);
  }, [createdInvite]);

  async function createInvite() {
    if (writing.current || !active.current || !inviteOrigin) return;
    writing.current = true; setBusy(true); setError(""); setCopied(false);
    try {
      const created = await soulCircleApi.createInvite(inviterName);
      if (!active.current) return;
      setCreatedInvite({id: created.id, url: inviteUrl(inviteOrigin, created.path), expiresAt: created.expiresAt});
      await load();
    } catch (failure) {
      if (active.current) {
        setError(failure instanceof SoulCircleError ? failure.message : "Could not confirm that the invite was created. Refresh before trying again.");
      }
    } finally { writing.current = false; if (active.current) setBusy(false); }
  }

  async function copyLink() {
    try { await navigator.clipboard.writeText(inviteMessage(createdLink)); setCopied(true); }
    catch { setError("Copy is not available here. Select the link and copy it manually."); }
  }

  async function shareLink() {
    try { await navigator.share({ title: "Join my Soul Codex circle", text: inviteMessage(createdLink) }); }
    catch (failure) {
      if (!(failure instanceof Error && failure.name === "AbortError")) setError("Sharing isn't available here. Copy the invite link instead.");
    }
  }

  async function markRead(ids: string[] | "all") {
    if (writing.current || !active.current) return;
    writing.current = true; setBusy(true);
    try { await soulCircleApi.markNotificationsRead(ids); if (active.current) await load(); }
    catch { if (active.current) setError("This update could not be marked read. Please try again."); }
    finally { writing.current = false; if (active.current) setBusy(false); }
  }

  async function cancelInvite(id: string) {
    if (writing.current || !active.current) return;
    writing.current = true; setBusy(true);
    try {
      await soulCircleApi.cancelInvite(id);
      if (!active.current) return;
      setCreatedInvite(previous => previous?.id === id ? null : previous);
      await load();
    }
    catch (failure) {
      if (active.current) {
        await load();
        if (active.current) setError("Could not confirm the invite was cancelled. Review the current open invites.");
      }
    }
    finally { writing.current = false; if (active.current) setBusy(false); }
  }

  const openInvites = invites.filter((invite) => invite.status === "open");
  const canNativeShare = typeof navigator !== "undefined" && typeof navigator.share === "function";

  return (
    <div className="sc-app-shell">
      <Navigation />
      <main className="sc-page">
        <header className="sca-stage mb-6 max-w-4xl border border-[var(--sc-line-gold)] p-6 sm:p-9"><AstralSeal kind="connection"/>
          <p className="sc-eyebrow">Soul Circle</p>
          <h1 className="mt-4 font-serif text-[clamp(2.4rem,7vw,4.5rem)] font-medium leading-[1] tracking-[-.03em] text-[var(--sc-ivory)]">Your circle, by choice.</h1>
          <p className="sc-lede mt-4">Invite friends, compare what they choose to share, and stop sharing at any time.</p>
        </header>

        {error ? <p role="alert" className="mb-4 rounded-xl border border-[rgba(255,120,120,.3)] bg-[rgba(255,120,120,.06)] p-3 text-sm text-[var(--sc-ivory-soft)]">{error}</p> : null}

        {userLoading ? (
          <p className="text-sm text-[var(--sc-stone)]">Checking your account…</p>
        ) : !signedIn ? (
          <section className="sc-panel max-w-2xl p-6" data-testid="circle-signed-out">
            <h2 className="font-serif text-2xl text-[var(--sc-ivory)]">Connect an account to start a circle</h2>
            <p className="mt-3 text-sm leading-6 text-[var(--sc-stone)]">
              Your profile still works without one. Soul Circle needs an account so that only the friends you invite can ever see what you choose to share.
            </p>
            <Link href="/settings" className="sc-button-primary mt-5 inline-flex no-underline">Open account settings</Link>
          </section>
        ) : (
          <div className="grid gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
            <section aria-labelledby="circle-friends-title" className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3"><h2 id="circle-friends-title" className="font-serif text-2xl text-[var(--sc-ivory)]">Your circle</h2><button type="button" className="sc-button-secondary min-h-11" disabled={busy} onClick={() => void load()} data-testid="circle-refresh-roster">Refresh circle</button></div>
              {pendingToken ? (
                <Link href={`/circle/join/${pendingToken}`} className="sc-panel sc-panel-gold block p-4 text-sm text-[var(--sc-ivory)] no-underline" data-testid="circle-pending-invite">
                  You have an invite waiting. Continue to join →
                </Link>
              ) : null}
              <PhoneAlertsCard userId={user!.id} />
              {updates.items.length > 0 ? (
                <div className="sc-panel p-4" data-testid="circle-updates">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-bold uppercase tracking-[.12em] text-[var(--sc-stone)]">Updates{updates.unread > 0 ? ` · ${updates.unread} new` : ""}</h3>
                    {updates.unread > 0 ? <button type="button" disabled={busy} onClick={() => markRead("all")} className="min-h-11 text-sm text-[var(--sc-gold-bright)] underline" data-testid="circle-updates-read-all">Mark all read</button> : null}
                  </div>
                  <ul className="mt-3 space-y-2">
                    {splitUpdates(updates.items, showAllUpdates).visible.map((item) => (
                      <li key={item.id}>
                        <Link
                          href={`/circle/${item.linkId}`}
                          onClick={() => { if (!item.read) void markRead([item.id]); }}
                          className={`block text-sm no-underline ${item.read ? "text-[var(--sc-stone)]" : "font-semibold text-[var(--sc-ivory)]"}`}
                          data-testid={`circle-update-${item.id}`}
                        >
                          {item.read ? null : <span aria-hidden="true" className="mr-2 inline-block h-2 w-2 rounded-full bg-[var(--sc-gold)]" />}
                          {notificationText(item)}
                        </Link>
                      </li>
                    ))}
                  </ul>
                  {(() => {
                    const { hiddenCount, hiddenUnread } = splitUpdates(updates.items, showAllUpdates);
                    if (showAllUpdates) {
                      return updates.items.length > 10 ? <button type="button" onClick={() => setShowAllUpdates(false)} className="mt-3 text-xs text-[var(--sc-gold-bright)] underline">Show fewer</button> : null;
                    }
                    return hiddenCount > 0 ? (
                      <button type="button" onClick={() => setShowAllUpdates(true)} className="mt-3 text-xs text-[var(--sc-gold-bright)] underline" data-testid="circle-updates-show-all">
                        Show {hiddenCount} earlier {hiddenCount === 1 ? "update" : "updates"}{hiddenUnread > 0 ? ` (${hiddenUnread} unread)` : ""}
                      </button>
                    ) : null;
                  })()}
                </div>
              ) : null}
              {expired && <section className="sc-panel p-4" data-testid="circle-roster-expired"><h3 className="font-semibold">Shared results need a refresh</h3><p className="mt-1 text-sm text-[var(--sc-stone)]">Names, results and updates stay hidden until we can check the current permissions.</p><button type="button" className="sc-button-secondary mt-3" disabled={busy} onClick={() => void load()}>Refresh shared results</button></section>}
              {loadFailed ? <section className="sc-panel p-4" data-testid="circle-load-failed"><h3 className="font-semibold">Couldn’t check your circle</h3><p className="mt-1 text-sm text-[var(--sc-stone)]">Your friendships are not marked missing. Shared results stay hidden until a fresh check succeeds.</p><button type="button" onClick={() => void load()} className="sc-button-secondary mt-3" data-testid="circle-retry">Retry</button></section> : friends === null && !expired ? <p role="status" className="text-sm text-[var(--sc-stone)]">Loading…</p> : null}
              {friends?.length === 0 ? (
                <div className="sc-panel p-5" data-testid="circle-empty">
                  <UsersRound className="h-6 w-6 text-[var(--sc-gold)]" aria-hidden="true" />
                  <p className="mt-3 text-sm leading-6 text-[var(--sc-stone)]">No one is in your circle yet. Create an invite link and send it to a friend.</p>
                </div>
              ) : null}
              {friends && friends.length > 0 ? <SoulOrbit friends={friends} /> : null}
              {friends?.map((friend) => (
                <Link key={friend.id} href={`/circle/${friend.id}`} className="sc-panel sc-card-link block p-5 text-[var(--sc-ivory)] no-underline" data-testid={`circle-friend-${friend.id}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <strong className="font-serif text-xl">{friend.displayName}</strong>
                    <span className="text-xs text-[var(--sc-stone)]">{friendStatus(friend)}</span>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {chartChips(friend.theirChartStatus === "shared" ? friend.theirChart : null).map((chip) => (
                      <span key={chip.key} className="sc-trust-chip">{chip.label}: {chip.value}</span>
                    ))}
                    {friend.theirChartStatus === "shared" && disclosedPlacementRows(friend.theirChart).length > 0 && <span className="sc-trust-chip">{disclosedPlacementRows(friend.theirChart).length} shared planets &amp; houses</span>}
                  </div>
                  <p className="mb-0 mt-3 text-xs text-[var(--sc-stone)]">
                    {friend.iShare ? `You allow ${friend.iShare.fields.length} selected ${friend.iShare.fields.length === 1 ? "field" : "fields"}.` : "You haven't shared anything with them yet."}
                  </p>
                </Link>
              ))}
            </section>

            <aside aria-labelledby="circle-invite-title" className="sc-panel h-fit p-5">
              <h2 id="circle-invite-title" className="font-serif text-2xl text-[var(--sc-ivory)]">Invite a friend</h2>
              <p className="mt-2 text-sm leading-6 text-[var(--sc-stone)]">
                One link per friend, good for 7 days. Joining shares nothing.
              </p>
              <label className="mt-4 block text-sm text-[var(--sc-ivory-soft)]" htmlFor="circle-inviter-name">
                Name your friend will see (optional)
              </label>
              <input
                id="circle-inviter-name"
                value={inviterName}
                maxLength={80}
                onChange={(event) => setInviterName(event.target.value)}
                className="mt-2 w-full rounded-xl border border-white/10 bg-black/20 p-3 text-sm text-[var(--sc-ivory)]"
                disabled={busy}
                placeholder="Leave blank to stay anonymous"
                autoComplete="off"
              />
              <p className="mt-2 text-xs leading-5 text-[var(--sc-stone)]">Your account name is never shown to anyone.</p>
              {!inviteOrigin && <p className="mt-3 text-sm text-[var(--sc-stone)]" role="status">Invite links aren’t available in this build. Open the web app to create a shareable link.</p>}
              <button type="button" onClick={createInvite} disabled={busy || !inviteOrigin} className="sc-button-primary mt-4 w-full" data-testid="circle-create-invite">
                {busy ? "Creating…" : "Create invite link"}
              </button>

              {createdLink ? (
                <div className="mt-4 rounded-xl border border-[var(--sc-line-gold)] p-3" data-testid="circle-created-invite">
                  <label className="text-xs text-[var(--sc-stone)]" htmlFor="circle-invite-link">Send this link. It is shown only now.</label>
                  {(loadFailed || expired) && <p className="mt-2 text-xs text-[var(--sc-stone)]">Current status is not confirmed. Refresh before sending if anything changed.</p>}
                  <input id="circle-invite-link" readOnly value={createdLink} onFocus={(event) => event.currentTarget.select()} className="mt-2 w-full rounded-lg border border-white/10 bg-black/30 p-2 text-xs text-[var(--sc-ivory-soft)]" />
                  <div className="mt-3 flex gap-2">
                    <button type="button" onClick={copyLink} className="sc-button-secondary inline-flex flex-1 items-center justify-center gap-2"><Copy className="h-4 w-4" aria-hidden="true" />{copied ? "Copied" : "Copy"}</button>
                    {canNativeShare ? <button type="button" onClick={shareLink} className="sc-button-secondary inline-flex flex-1 items-center justify-center gap-2"><Share2 className="h-4 w-4" aria-hidden="true" />Share</button> : null}
                  </div>
                </div>
              ) : null}

              {openInvites.length > 0 ? (
                <div className="mt-5">
                  <h3 className="text-xs font-bold uppercase tracking-[.12em] text-[var(--sc-stone)]">Open invites</h3>
                  <ul className="mt-2 space-y-2">
                    {openInvites.map((invite) => (
                      <li key={invite.id} className="flex items-center justify-between gap-2 text-sm text-[var(--sc-ivory-soft)]">
                        <span>Expires {new Date(invite.expiresAt).toLocaleDateString()}</span>
                        <button type="button" disabled={busy} onClick={() => cancelInvite(invite.id)} className="min-h-11 text-sm text-[var(--sc-gold-bright)] underline">Cancel</button>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </aside>
          </div>
        )}
      </main>
    </div>
  );
}
