# Soul Circle — consent-based friendship lane

Status: **backend and client lane implemented and tested.** Reachable at `/circle`
(entry card on the People page); invite links open `/circle/join/:token`.

Soul Circle lets two people who both have Soul Codex accounts see each other's
verified chart signs **without either typing anything about the other**. It is built
to satisfy item 4 of `docs/ASTROLOGY_ATLAS_AND_CONNECTIONS.md`: authenticated
durable storage, explicit invitations and acceptance, private defaults, separate
consent for chart sharing, block/remove/revoke, deletion cascade, and server-side
authorization against cross-user reads. No contact upload, no public birth details.

## How a friendship works

1. **Invite.** A signed-in user creates a single-use invite link (valid 7 days, at most
   10 open). The token is shown once; only its SHA-256 is stored.
2. **Accept.** The friend signs in and accepts. Accepting creates the link and **shares
   nothing**. Both sides start private.
3. **Consent, per friend.** Each person separately chooses which fields *this one friend*
   may see (`displayName`, `sunSign`, `moonSign`, `risingSign`, `lifePath`,
   `archetypeTitle`, `comparisonChart`). The response echoes exactly what the friend can
   see. Consent lapses after 180 days unless renewed.
4. **Auto-updating, never copied.** A friend's chart is **recomputed on every read** from
   the sharer's own profile, filtered to the consented fields. No snapshot is stored, so
   re-verifying a chart updates what friends see and revoking cuts access instantly.
5. **Leave any time.** Revoke sharing, remove the friend (deletes the link and both
   consents), or block. Deleting an account removes every invite, link and consent.

## The client lane

- `/circle`: your circle (each friend with the signs they share), and invite creation.
  An invite can carry a name you choose for that invite; the link is shown once.
- `/circle/join/:token`: shows who invited you and exactly what joining does, then joins.
  Signed-out visitors are sent to account settings and the invite is remembered for the
  session (`sessionStorage`) so they can continue after signing in.
- `/circle/:id`: what they share with you; what you share with them (per-field
  checkboxes, presets, a live "they can see right now" preview that is recomputed from
  your verified profile); stop sharing, remove, block.
- **Comparison happens on the viewer's device.** The friend's shared placements are
  compared (existing `compareFriendCharts` and Conversation Lab) with the viewer's own
  locally saved verified chart, so a person never has to share their chart to compare.
  Free keeps the existing first-look limits; Soul Codex+ opens the rest. No billing or
  entitlement behavior changed.

## Updates (in-app notifications)

Built and tested: a per-person feed of Soul Circle updates, shown as an "Updates" list on
`/circle` and an unread badge on the People entry card. It works in the web app and the
native apps because it needs no outside provider.

- **When an update is created:** the inviter is told when a friend accepts their invite
  (`friend_joined`); a friend is told when someone starts or resumes sharing with them
  (`friend_shared`). Tweaking an already-active share, revoking, removing, blocking, and
  expiry create **no** update, so nothing can reveal that someone stopped or blocked.
- **What an update stores:** only the kind, the friendship it belongs to, and timestamps.
  Never a name, a sign, or chart data. Display text is built when it is read, from what the
  other person currently consents to show (a name they chose, else "Soul Circle friend").
- **No stacking:** one unread update per kind and friendship; at most 100 per person.
- **Cleanup:** removing a friend or blocking deletes that friendship's updates for both
  people; deleting an account deletes every update about it. Updates whose friendship no
  longer exists are never shown.
- **Scoped:** marking read only ever affects the caller's own updates.

### Email, SMS and phone push: not built, and what each needs

An audit of the repo found no email provider, no SMS provider, no native push plugin, and no
push handling in the client or service worker. The only push code is a legacy root file whose
routes are non-canonical and that falls back to temporary placeholder VAPID keys, which must
not be reused. Shipping any of these without a real provider would be a simulated feature, so
none exist. All of them should be consumers of the same updates above, with generic content
only ("You have a new Soul Circle update", never a name or sign) and an opt-in per channel.

| Channel | Needs before it can be built |
| --- | --- |
| Email | A chosen provider (for example SES, Resend, Postmark) with a verified sending domain and credentials; per-user opt-in with address confirmation and one-click unsubscribe. |
| Phone push (native apps) | Server side is built and dormant (`docs/PUSH_NOTIFICATIONS.md`). Still needs a Capacitor push plugin, Apple APNs key and Firebase/FCM credentials, native entitlements, and a new store build for each platform. |
| Web push (browsers, installed PWA) | Real VAPID keys in production (no temporary keys), a subscription table, a service-worker push handler. It does not reach the native iPhone/Android apps. |
| SMS | Collecting phone numbers (new sensitive data), carrier registration and per-message cost. Not recommended for this app. |

## What may be shared (doctrine)

The projection is the same one used for public share links
(`server/lib/public-profile-projection.ts`): only **independently verified, evidence-bound**
placements are ever emitted. Unverified or user-asserted data is dropped, so a person
who has not verified online has nothing to share and sees why
(`verified_profile_required` / `no_verified_fields`). Human Design, birth date, birth
time, birthplace, coordinates, legal name, email and username are **never** included.
Local-only profiles stay on-device until their owner chooses online verification.

## Privacy and authorization rules enforced (and tested)

- Every endpoint requires a signed-in user and sends `Cache-Control: private, no-store`.
- Links are addressed by an opaque link id; callers who are not members get `404`
  (existence is never revealed). Other users' ids are never returned.
- A blocked person cannot tell they were blocked: new invites from them look like any
  other unavailable invite (`410`).
- **Names come only from consent.** Account names (a sign-in provider can supply a full
  legal name) are never shown. A friend appears as "Soul Circle friend" unless they chose a
  display name for you; an invitee sees only a name the inviter typed for that invite;
  the block list is anonymous.
- **Consent writes are atomic with the friendship.** The link is re-checked under a row lock
  when consent is written, and removal/blocking take the same lock, so a request authorized
  before a friendship ended cannot leave a consent behind. A new friendship never inherits
  consent from an earlier one.
- Block deletes consents both ways; only the blocker can lift it, and lifting deletes the
  link, so the pair must be re-invited and must consent again.
- Invite acceptance is limited to 20 attempts / 15 min and is single-use under a row lock.

## Endpoints

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/api/soul-circle/invites` | Create an invite (token returned once) |
| GET | `/api/soul-circle/invites` | List my invites (never returns tokens) |
| DELETE | `/api/soul-circle/invites/:id` | Cancel an invite |
| GET | `/api/soul-circle/invites/:token/preview` | Who is inviting me |
| POST | `/api/soul-circle/invites/accept` | Accept `{ token }` |
| GET | `/api/soul-circle/friends` | My friends with what they currently share |
| GET | `/api/soul-circle/friends/:id` | One friend |
| PUT | `/api/soul-circle/friends/:id/share` | Set what this friend may see |
| DELETE | `/api/soul-circle/friends/:id/share` | Stop sharing with this friend |
| DELETE | `/api/soul-circle/friends/:id` | Remove friend |
| POST | `/api/soul-circle/friends/:id/block` | Block |
| GET / DELETE | `/api/soul-circle/blocks[/:id]` | List / lift my blocks |

Tables: `soul_circle_invites`, `soul_circle_links`, `soul_circle_shares`
(`shared/schema.ts`, `migrations/0004_soul_circle.sql`, and the idempotent startup
script `scripts/ensure-public-share-schema.mjs` that production runs before boot).

## Validation (actually run)

- `tests/soul-circle-routes.test.ts`: 19 scenarios against `MemStorage` and the same 19
  against `PostgresStorage` on a real local PostgreSQL 16 (38/38). The in-memory half is in
  the CI gate; the Postgres half runs wherever `DATABASE_URL` is set. Invite and
  removal-during-share races were repeated against Postgres. The SQL migration and the
  idempotent startup script were applied to clean databases.
- `tests/soul-circle-client.test.ts` (10 tests, in the CI gate): share-selection rules,
  presets, chips never inventing values, safe invite URLs, error mapping, and a source
  contract that the pages never read birth data, never store friends on-device, never touch
  Human Design or contacts, and keep the entitlement gate.
- **Real browser run (Chromium, mobile viewport, production build, real PostgreSQL 16):**
  two real email accounts with seeded verified profiles went through invite, join, consent,
  live preview, on-device comparison with the Conversation Lab, revoke, and block: 17/17
  checks, including that a full account name, birth time, birthplace, coordinates, email,
  and unconsented fields never appear on the friend's screen. This harness lives outside the
  repository and is **not** part of CI. Verification data was seeded directly because the
  independent ephemeris is unreachable from the sandbox.

## Not included / open

- Signed-out visitors cannot sign in from the invite page itself; they are sent to account
  settings. An inline sign-in is not built.
- Email and SMS: not built. Phone push: server side built but dormant and unverified; no native client yet (see `docs/PUSH_NOTIFICATIONS.md`).
- Group views, and per-friend naming nudges: not built.
- Production has not run this against its real database; the Postgres evidence is a local
  PostgreSQL 16 only.

## Multi-person consent — candidate only

A future group is distinct from a friendship. Membership alone grants no chart access; existing pairwise consents must never be reused for a group. The candidate server policy is in server/lib/soul-circle-group-consent-candidate.ts. Each grant is bound to the exact group, membership revision, consenting subject, selected fields, named audience IDs and expiry. Revocation, expiry, either-direction blocks, stale revision, invalid or ambiguous grants withhold fields. Only current active members can read; a member reference, not a raw user ID, is returned. Group scopes exclude Human Design, legacy archetype titles, all unqualified systems and private birth inputs. Current Life Path is recomputed from the profile date rather than from cached numerology.

Before enabling: durable tables, migrations and transaction/locking contract, atomic membership revision increments, invitation accept/leave/remove/block lifecycle, group-specific consent screen and preview, expiry and deletion cascades, rate limits, no-store authenticated endpoints, revalidation before response, two- and three-account integration tests including concurrent revoke/leave/block, account isolation and offline failure behavior. The candidate is not a routable feature, and no claim of production group storage or consent is made.


## Narrative-first friend browsing candidate

The friend detail view now presents a vertical, account-scoped friend switcher with current selection and previous/next navigation. Selecting a different friend remounts the private view, fetches fresh detail and membership, and clears prior results. The relationship reflection precedes sharing controls: how you may connect, where approaches may differ, and one actionable conversation. Technical placements are inspectable separately. A mutually available verified Moon sign can support a sign-only emotional-rhythm reflection even without full house sharing; contradictory or missing Moon evidence is withheld. No compatibility percentages, invented houses, new consent scopes, birth-data transmission or group activation. Existing depth restrictions remain in effect. Browser fixture acceptance includes switching between distinct friend readings, revocation and account switching; synthetic identities are not proof of real production authorization.


## Durable group repository candidate (not activated)

The isolated repository `server/lib/soul-circle-group-postgres-candidate.ts` implements real PostgreSQL transactions for create, targeted invite, accept, cancel, field/audience-specific share, revoke, leave and read. Candidate schema `governance/candidates/soul-circle-group-v1.sql` is deliberately outside the production migration journal and startup preflight. It must not be applied to live databases until separately authorized and integrated.

Decisions: 10 groups per creator, 12 people including pending invitations, creator-only invitations through an existing active friendship, targeted single-use hashed token, seven-day expiry, explicit opaque member refs, 180-day share limit. Joining or leaving invalidates every existing grant in that group. Deleting a member account also increments the revision and removes grants; deleting the creator deletes that group. Creator leaving closes the group. No automatic transfer or expansion of consent. Existing friendship tables are not modified. Group membership refs may be visible to current unblocked group members; chart fields require independent consent. No raw user IDs or chart inputs in view results. Existing blocks in either direction suppress disclosure. Group reads and writes use the group row lock; existing friendship rows are locked during checks. An already-authorized response can precede a concurrent revocation; the contract is subsequent reads, not retroactive erasure of delivered data.

The isolated CI workflow provisions a disposable PostgreSQL 16 database using the existing schema preflight, applies the candidate SQL and exercises actual transactions. No in-memory fallback. Routes, authenticated session injection, rate limits, user-facing preview/consent, member identification design, deployed migrations, deletion endpoint acceptance and real-account browser verification remain separate gates. No production route imports this repository.

The candidate schema also installs a block-invalidation trigger on the existing friendship table in the disposable database only. On a block transition, every affected group grant is deleted, including other audiences of that grant, conservatively. Lifting the block must not resurrect consent. No group-specific blocking or member removal endpoint exists yet. The real PostgreSQL suite covers hash-only single-use invites and concurrent acceptance, precise selected audiences, third-member invalidation, cancellation/expiry/revoke, block/unblock, concurrent leave and share, deletion cascades, ambiguous profile denial and group/member caps. No production SQL installation, no database connection outside explicitly named local CI database.

## Isolated group HTTP candidate

The candidate router in server/routes/soul-circle-group-candidate.ts is not mounted in the canonical app. It obtains actor identity exclusively from the session, rejects disabled service, rejects mutation requests without the explicit configured origin and JSON content, validates strict request shapes, rate limits by account, returns uniform unavailable responses, and applies no-store/no-referrer headers even to rejected requests. Invite secrets are submitted in request bodies, not URL paths. The HTTP tests run real Express cookie sessions and PostgreSQL on loopback with an explicitly isolated test-only sign-in fixture; they are not proof of production sign-in or production CSRF configuration. Decisions: exact configured same-origin policy, 60 requests/15 minutes/account in candidate process, JSON POST for cancellation/revoke/leave. Before production mounting, qualify actual session lifecycle, native origin compatibility, shared rate limiting, account deletion transaction integration, safe member identity labels and consent UI. The candidate schema must remain outside production migrations until approved.

## Group consent preview candidate

Before choosing to share, a member can request the exact currently available selected fields and explicitly unavailable fields for the chosen opaque audience refs and current membership revision. The isolated POST share-preview endpoint never writes a grant; it uses the same group-lock, audience validation and evidence-filtered projection as actual sharing. The result is a current snapshot, not a promise that the values will never update. Missing/ambiguous profiles yield no invented fields. Real database HTTP tests cover private preview, zero grant writes, exact projection parity with subsequent explicit consent, invalid/stale/blocked audiences, and no unsupported birth data. Safe recipient identification, accessible consent UI, session integration and production activation remain outstanding. No new production migration or route registration.

## Viewer-scoped group recipient identification candidate

Group views retain the existing eligibleAudienceRefs and additionally return audienceMembers with the same opaque member refs, an optional friendshipId only for an active friendship directly involving the requesting viewer, and an optional displayName only from the viewer's currently authorized group projection. The client can use its own existing friend list to resolve the link privately; no other pair's link, account name, raw user ID, or new chart field is returned. Unknown recipients remain unidentified, and must not be presented as identified people in a future consent UI. Group names disappear after revoke or expiry; blocked recipients disappear from the eligible audience in both directions. No new route, migration, permission, or production mount. Regression added to the disposable PostgreSQL HTTP suite; qualification remains pending for this candidate.

## Isolated interactive group consent candidate

The unmounted React consent form and same-origin candidate transport start with empty recipient/field choices. Only uniquely identified current recipients are selectable; unidentified and ambiguous recipients remain unavailable. Changes invalidate previews, and confirmation requires matching selected fields/audience/revision, no unavailable fields, an explicit acknowledgement, and an actual successful HTTP 204. Preview is not a grant. Requests are aborted when the account/group/revision/recipient scope remounts; the host must supply fresh account-scoped group and friendship data and unmount on sign-out/offline/stale data. No storage, production route, or automatic sharing. Profile values can change later, so the interface discloses dynamic values, replacement of prior grants and expiry. This is a client gate, not a server-enforced preview token; atomic preview-to-commit binding and real session/browser verification remain release gates. Unit/SSR contracts and a real PostgreSQL HTTP integration regression are wired into the existing candidate workflow. No claim of browser interaction or production readiness until separately qualified.

## Atomic preview confirmation candidate

The isolated share mutation requires a five-minute single-use receipt. Only fully available projections issue a receipt. The database stores a token hash and token-salted fingerprint binding session, membership revision, audience, selection and exact projected values. Confirmation recomputes the projection under existing transaction locks and consumes the receipt atomically with the grant. New previews replace old ones; revocation, membership changes and blocking invalidate pending receipts. No raw preview chart or token is persisted. This does not freeze later profile updates, prove deployed session rotation, or resolve all database concurrency risks. Candidate schema only; fresh CI and actual-account/browser qualification required.

## Private multi-person reading candidate

A pure client model accepts only a validated, current viewer-scoped group response and matching group/member/revision. Two or more contributors on the same field are required per theme. Available Sun, Moon, Rising, Mercury, Venus, Mars and Life Path fields yield countable evidence and original symbolic reflections, questions and practices. Contradictory aliases are withheld, malformed/duplicate/ineligible shares fail closed. No score, degree/aspect, inferred role, reciprocal consent, chart of unshared members, name or raw birth data in output. The unmounted React component renders partial coverage and evidence details, never stores a snapshot or sends a group reading. The host must fetch current account-scoped data, invalidate on account changes/revocation/offline and enforce product access before mounting. No entitlement or production routing change. Four unit/SSR tests plus a real three-member HTTP/PostgreSQL revocation case are wired to CI. Runtime/browser qualification pending.

## Membership discovery and private explorer candidate

The unmounted group router now provides GET / with a membership-only 25-row keyset page (group ID, kind, revision, viewer's own member ref). No creator ID, other member data, chart or grant details. The isolated React explorer fetches each page and refreshes group projection when selecting an individual or overview. It clears on account scope changes, focus, visibility and network transitions, aborts outstanding requests when unmounted and never persists data. Member views use group-consented names only and never borrow other members' fields. Missing fields remain unavailable; member reflections do not compare against the viewer or establish reciprocal consent. The current revision is bound to the list entry: membership changes require reloading the list. Names are not invented for circles; page ordinal is a navigation aid only. No production route mount, schema or access-tier changes. Four unit/SSR contracts and two real PostgreSQL cases added. Rendered interaction, live session lifecycle and bounded revocation freshness remain release gates; no claim of immediate remote revocation while a page remains open.

## Cinematic group explorer candidate

Scoped midnight/violet/gold visual layer, decorative one-shot orbital motion, luminous current-member tiles, responsive layout, explicit theme filters, real contributor counts and evidence meters, practical reflection cards and expandable evidence. No fabricated compatibility percentages or decorative geometry presented as astrology. No exit animation retains a previous private reading. Reduced-motion preference suppresses candidate animation; keyboard focus and text labels remain. CSS is scoped and loaded by the canonical stylesheet, but the group explorer is still unmounted. New isolated Chromium desktop and 320px WebKit browser fixture tests exercise member navigation, theme filtering, refresh after simulated revocation, sign-out, overflow and reduced motion, and save screenshots. Fixture data is test-only; this does not prove production authentication or real-device behavior. Existing PostgreSQL tests independently exercise actual authorization. No backend, entitlement, production route or schema changes.


## Relationship perspectives

Friendship, Romantic and Family are private user-selected reading perspectives, not inferred or shared relationship labels. Mode selection does not change the admitted source subset, entitlement, server consent or friendship. It resets on friend/account remount. Each mode changes the practical context and conversation action for the same admitted matches. Shared sign pairs appear side by side in the existing disclosure; no degree-based overlay or inter-chart aspect is claimed. Missing house comparisons explicitly remain unavailable. Existing generic conversation questions are labeled separately. Tests cover distinct mode output, same source subset, no overlap, invalid mode, missing houses and friend-switch reset. No billing or production group activation.

## Daily relationship practice

A private, deterministic calendar rotation over the currently admitted shared placement subset. Three practice variants per available theme, stable within the local calendar day and refreshed on focus, visibility change or the minute timer. It does not compute transits or predict a day, and makes no new requests, stores no friend data and never expands sharing or access. Missing matches suppress the practice. Same-source and different-friend tests, date/invalid/duplicate input tests, and the existing revocation browser journey cover the new surface. The mode-specific story remains separate.

## Relationship immersion consolidation
Integrates qualified #739/#741 implementation and regression files from fbe0cadd07b23eeff2ec4e627dbb9bc63cef92dc after confirming no overlapping edits in the four source/test files. Existing story, mode choices, daily rotation and access bounds retained. RelationshipLens uses the same admitted match subset, one theme at a time, with actual sign labels, symbolic story/action and original Aureon art. Geometry is decorative and equal scale, never an aspect chart or strength metric. The existing canonical account/revocation browser journey now checks the new lens and mode/consent reset. No new endpoint, group mount, billing, deployment or access expansion. Fresh CI required.

## Viewer-to-member candidate comparison
Optional host-bound viewer context (account scope, locally held verified astrology and birth date, current tier). The selected member projection is strictly validated and re-fetched before comparison. Reuses canonical viewer placement admission and the pairwise symbolic relationship story for Moon, Mercury, Venus and Jupiter; contradictory Moon aliases are withheld. Life Path is recalculated from a valid local birth date, compared only to the member's shared deterministic number. No house claims, scores, inferred behavior or reciprocal consent. Free admits the first supported theme, Plus admits the rest; group-kind selects reflection context. Other members' values never contribute. Host must establish actual account-to-profile binding and verified current access before passing context; no production mount, no storage/network from comparison engine. Regression coverage includes invalid date, incomplete evidence, conflicting aliases, tier bounds, wrong account/revision, real HTTP projection and revocation, browser switching. Production authentication, bounded remote-revocation freshness and manual visual/device qualification remain outstanding.

## Bounded private reading freshness candidate
Foreground list and detail snapshots expire 30 seconds from request start and are removed before revalidation; 10-second request deadline, no automatic retry after a failed read, no stale-data fallback. A late response is ignored even if the transport fails to honor abort. Window offline/pagehide clears the mounted explorer; visibility/focus/pageshow/online reopens through a fresh list. Transport changes use layout cleanup, and existing account/member keys remain isolated. This is a foreground scheduling target, not a hard real-time guarantee when a browser event loop is blocked or an OS suspends the process. Polling consumes at most about 30 successful automatic reads per 15 minutes of continuous foreground use, excluding navigation and manual requests; the existing 60/15min account rate limit stays unchanged and a 429 fails closed. Revalidation temporarily removes focus within the private content and may interrupt reading; manual visual/accessibility refinement and consent editor integration remain future work. Browser tests use real elapsed time and an intentionally abort-ignoring fixture to verify automatic revoke and timeout. No server/schema/production mount/account binding or billing changes.

## Authenticated viewer experience boundary candidate
The candidate GET /:groupId/experience endpoint uses authenticated session actor only, validates current membership using existing repository, and returns strict account scope, existing authorized group snapshot, own minimized verified Moon/comparison chart and calculated Life Path (or null for absent/ambiguous account-owned profile), plus current server-resolved tier. No client-chosen owner/profile, raw date, name, location or profile ID. Uses existing unique user_id query and public projection quarantine; no guest migration or local profile reassignment. The candidate transport uses this combined endpoint per detail refresh, so no extra group rate quota. The explorer refuses mismatched account or malformed envelope and never falls back to local viewer input when the experience endpoint is present. The host must still supply canonical entitlement resolver and authenticated lifecycle; server snapshot and profile/access lookups are sequential/parallel separate transactions, not a single atomic snapshot. Legacy fixture transport remains only for isolated compatibility tests. No production mount, migration, deployment, or billing change. Real PostgreSQL HTTP tests cover distinct accounts, outsider, injected owner query, missing/ambiguous ownership, exact projection and revocation. Fresh CI pending.

## Integrated sharing management candidate
The authenticated experience transport now exposes the existing exact preview/share and 204-only revoke/leave endpoints. Management is accessible only inside a fresh validated experience snapshot; the legacy fixture-only view cannot mount it. Uses group-consented names only, unidentified/ambiguous recipients disabled, no automatic selection, preview and explicit acknowledgment required. Share/withdraw confirmed response refreshes the group and leaves a receipt message outside the private form; leave returns to a fresh list. Expiry, navigation or account change unmounts the form and aborts active requests; interruption does not guarantee a server mutation was cancelled. Existing 30s snapshot lifetime intentionally clears unfinished forms; user experience needs refinement and there is no durable pending draft. Revoke/leave 10s deadline, explicit confirmation and exact status; no optimistic success. Browser fixture exercises the integrated flow with a strict test-only receipt, existing real HTTP tests cover actual durable mutation semantics. Not production-mounted; actual session lifecycle, recipient identity bootstrap, native origin, real browser-to-DB end-to-end and physical-device checks remain pending.

## Isolated real browser / PostgreSQL qualification
Dedicated loopback-only CI host requires explicit disposable database opt-in and uses actual candidate router, repository, PostgresStorage entitlement resolver, browser transport and rendered explorer. Fixture-only credential issuance and session rotation seed users and one friendship; production authentication, UI creation/invitation flow, native origin and deployment remain outside this qualification. Browser request context exercises real create/invite/accept and recipient name bootstrap; actual rendered controls perform preview/ack/share, compare, account switching, withdraw and leave. Independent SQL asserts no grant before confirmation, preview consumption, grant creation/deletion and membership removal. Outsider, replay and sign-out are negative checks. Two browser projects, no retries. New workflow must pass at exact head; screenshots require manual review. No production route or migration changes.

### Integrated gate startup correction
Initial exact-head run 46379131593 failed before browser execution: Playwright's config-directory default cwd duplicated tests/pwa in the webServer module path. Set explicit repository-root cwd, root test-results output, module-relative stylesheet paths, and native ESM fixture bundle. No test assertions removed, no retries added. Fresh exact-head CI required; earlier 14 successful workflows do not qualify this new head.

## Circle enrollment candidate
Actual create/join controls use strict receipts, group-id-bound private invitation codes and same-origin no-store mutations. Creator-only invite options read active pairwise links and unexpired explicitly consented names, exclude current members, generic labels and duplicates. A code is targeted by the existing server and replaces an outstanding invite for the same friend. No automatic sharing, no token persistence, no account names. Invite choice freshness uses request-start 30s and parent snapshot lifecycle. This discovery is not a proof that permission remains unchanged at the instant of issuing a code; server rechecks active friendship and membership, but does not require a pairwise name to remain shared on direct invite. The user may need to ask a friend to share their chosen pairwise name first. Group consent recipient bootstrap still uses group names only, pending explicit scoped pairwise fallback. Browser qualification now exercises rendered create/invite/join before existing grant/compare/withdraw/leave assertions; fixture only seeds a pre-existing pairwise consented name. No production mount or migration. Fresh qualification required.

## Celestial observatory design candidate
Replaces generic orbit ornament with original deterministic engraved/faceted SVG instrument (decorative, not a chart). Distinct friends/partners/family materials, midnight ink and parchment-gold typography, private control console, responsive member navigation and editorial reading plane, map as secondary navigation, shared equal-scale pair artwork across canonical pairwise and candidate group comparisons. Group copy distinguishes account-owned projection from local input. Inputs, focus and error treatment upgraded, existing no-store/consent boundaries unchanged. Aureon preserves approved portrait and now uses finite state motion and local still/system reduced preference; no fabricated avatar capabilities. Browser tests add layout bounds, still mode, account provenance copy and actual comparison content. No generated artwork substitution, no measured geometry, no production group mount. Exact-head CI and manual screenshot review pending; art remains vector/CSS rather than rendered 3D and no physical-device visual qualification claimed.
