import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useLocation, useParams } from "wouter";
import Navigation from "@/components/navigation";
import { SoulCircleError, circleInviteFailure, forgetCircleInvite, rememberCircleInvite, soulCircleApi, validCircleInviteToken } from "@/lib/soulCircleClient";

type CurrentUser = { id: string } | null;
type InvitePreview = { inviterName: string; expiresAt: string };
type InviteState = { state: "loading" } | { state: "ready"; preview: InvitePreview } | { state: "unavailable" } | { state: "own_invite" } | { state: "retryable"; message: string };

function rememberInvite(token: string) {
  try { rememberCircleInvite(window.sessionStorage, token); } catch { /* browser storage may be blocked */ }
}
function forgetInvite(token: string) {
  try { forgetCircleInvite(window.sessionStorage, token); } catch { /* browser storage may be blocked */ }
}

export default function SoulCircleJoinPage() {
  const { token = "" } = useParams<{ token: string }>();
  const account = useQuery<CurrentUser>({ queryKey: ["/api/auth/user"], refetchOnMount: "always" });
  const user = account.isFetching || account.isError ? null : account.data ?? null;
  const retryAccount = account.refetch;

  useEffect(() => { if (validCircleInviteToken(token)) rememberInvite(token); }, [token]);

  return (
    <div className="sc-app-shell">
      <Navigation />
      <main className="sc-page">
        <section className="sc-panel mx-auto max-w-2xl p-6" data-testid="circle-join">
          <p className="sc-eyebrow">Soul Circle invite</p>
          {!validCircleInviteToken(token) ? (
            <>
              <h1 className="mt-3 font-serif text-3xl text-[var(--sc-ivory)]">This invite link is invalid</h1>
              <p className="mt-3 text-sm text-[var(--sc-stone)]">Ask your friend to send the complete invite link.</p>
              <Link href="/circle" className="sc-button-secondary mt-5 inline-flex no-underline">Go to Soul Circle</Link>
            </>
          ) : account.isFetching ? (
            <p role="status" className="mt-4 text-sm text-[var(--sc-stone)]">Checking your account…</p>
          ) : account.isError ? (
            <>
              <h1 className="mt-3 font-serif text-3xl text-[var(--sc-ivory)]">Account check unavailable</h1>
              <p role="alert" className="mt-3 text-sm text-[var(--sc-stone)]">Your invite has not been marked expired. Check the connection and try again.</p>
              <button type="button" className="sc-button-secondary mt-5" onClick={() => void retryAccount()}>Retry account check</button>
            </>
          ) : !user?.id ? (
            <>
              <h1 className="mt-3 font-serif text-3xl text-[var(--sc-ivory)]">You&apos;ve been invited to a Soul Circle</h1>
              <p className="mt-3 text-sm leading-6 text-[var(--sc-stone)]">
                Connect an account to accept. Nothing is shared by joining. Return to the invite after signing in.
              </p>
              <Link href="/settings" className="sc-button-primary mt-5 inline-flex no-underline" data-testid="circle-join-signin">Open account settings</Link>
            </>
          ) : <InviteAccountView key={JSON.stringify([user.id, token])} token={token} />}
        </section>
      </main>
    </div>
  );
}

function InviteAccountView({ token }: { token: string }) {
  const [, navigate] = useLocation();
  const [attempt, setAttempt] = useState(0);
  const [preview, setPreview] = useState<InviteState>({ state: "loading" });
  const [acceptError, setAcceptError] = useState("");
  const [joining, setJoining] = useState(false);
  const active = useRef(false);
  const accepting = useRef(false);

  useEffect(() => {
    active.current = true;
    return () => { active.current = false; };
  }, []);

  useEffect(() => {
    let cancelled = false;
    setPreview({ state: "loading" });
    setAcceptError("");
    soulCircleApi.previewInvite(token)
      .then((result) => {
        if (cancelled) return;
        if (typeof result?.inviterName !== "string" || !result.inviterName.trim() || typeof result.expiresAt !== "string" || !Number.isFinite(Date.parse(result.expiresAt))) {
          setPreview({ state: "retryable", message: "The invite could not be checked. Please try again." });
          return;
        }
        setPreview({ state: "ready", preview: result });
      })
      .catch((failure) => {
        if (cancelled) return;
        const state = circleInviteFailure(failure);
        if (state === "unavailable") { forgetInvite(token); setPreview({ state }); }
        else if (state === "own_invite") setPreview({ state });
        else setPreview({ state, message: failure instanceof SoulCircleError ? failure.message : "The connection failed while checking this invite. Try again." });
      });
    return () => { cancelled = true; };
  }, [token, attempt]);

  async function join() {
    if (preview.state !== "ready" || accepting.current) return;
    accepting.current = true;
    setJoining(true); setAcceptError("");
    try {
      const joined = await soulCircleApi.acceptInvite(token);
      if (!active.current) return;
      if (typeof joined?.id !== "string" || !joined.id) throw new Error("Missing friendship identifier.");
      forgetInvite(token);
      navigate(`/circle/${encodeURIComponent(joined.id)}`);
    } catch (failure) {
      if (!active.current) return;
      const state = circleInviteFailure(failure);
      if (state === "unavailable") { forgetInvite(token); setPreview({ state }); }
      else if (state === "own_invite") setPreview({ state });
      else setAcceptError(failure instanceof SoulCircleError ? failure.message : "Could not confirm that you joined. Check your circle or try again.");
    } finally {
      accepting.current = false;
      if (active.current) setJoining(false);
    }
  }

  if (preview.state === "loading") return <p role="status" className="mt-4 text-sm">Loading your invite…</p>;
  if (preview.state === "unavailable") return <>
    <h1 className="mt-3 font-serif text-3xl text-[var(--sc-ivory)]">This invite is no longer available</h1>
    <p className="mt-3 text-sm leading-6 text-[var(--sc-stone)]">It may have expired, been used, or been cancelled. If you already joined, check your circle.</p>
    <Link href="/circle" className="sc-button-secondary mt-5 inline-flex no-underline">Go to Soul Circle</Link>
  </>;
  if (preview.state === "own_invite") return <>
    <h1 className="mt-3 font-serif text-3xl text-[var(--sc-ivory)]">This is your own invite</h1>
    <p className="mt-3 text-sm text-[var(--sc-stone)]">Send the link to your friend instead.</p>
    <Link href="/circle" className="sc-button-secondary mt-5 inline-flex no-underline">Go to Soul Circle</Link>
  </>;
  if (preview.state === "retryable") return <>
    <h1 className="mt-3 font-serif text-3xl text-[var(--sc-ivory)]">Invite check unavailable</h1>
    <p role="alert" className="mt-3 text-sm text-[var(--sc-stone)]">{preview.message} Your invite has not been marked expired.</p>
    <button type="button" className="sc-button-primary mt-5" data-testid="circle-join-retry" onClick={() => setAttempt(value => value + 1)}>Retry invite</button>
    <Link href="/circle" className="sc-button-secondary mt-5 ml-2 inline-flex no-underline">Go to Soul Circle</Link>
  </>;

  return <>
    <h1 className="mt-3 font-serif text-3xl text-[var(--sc-ivory)]">{preview.preview.inviterName} invited you</h1>
    <ul className="mt-4 list-disc space-y-2 pl-5 text-sm leading-6 text-[var(--sc-stone)]">
      <li>Joining shares nothing from either of you.</li>
      <li>You each choose what this one friend can see. Only independently verified signs can be shared.</li>
      <li>Your account name stays private. You can stop sharing, remove or block at any time.</li>
    </ul>
    {acceptError ? <p role="alert" className="mt-4 text-sm text-[var(--sc-ivory-soft)]">{acceptError} <Link href="/circle" className="font-semibold text-[var(--sc-gold-bright)]">Check your circle</Link>.</p> : null}
    <button type="button" onClick={join} disabled={joining} className="sc-button-primary mt-5 disabled:opacity-50" data-testid="circle-join-accept">
      {joining ? "Joining…" : "Join this circle"}
    </button>
  </>;
}
