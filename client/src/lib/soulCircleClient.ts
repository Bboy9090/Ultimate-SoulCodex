import { apiFetch } from "./queryClient";
import { ATLAS_SIGNS, type AtlasSign } from "./astrologyAtlas";
import type { SharedChartPlacement } from "./friendChartCompatibility";
import { personalAtlasOverview } from "./personalAstrologyAtlas";
import { CONNECTION_PLACEMENT_KEYS, placementLabel, type ConnectionPlacementKey } from "./connectionRepository";

/**
 * Client for Soul Circle (server: server/routes/soul-circle.ts, docs/SOUL_CIRCLE.md).
 *
 * Privacy contract this file preserves:
 * - Nothing about a friend is ever typed in; a friend's signs arrive only because
 *   that friend consented to share them with this person.
 * - Joining a circle shares nothing. Sharing is a separate, per-friend choice.
 * - Comparison runs on this device against this person's own saved chart, so the
 *   viewer's chart never has to leave the device to be compared.
 */

export type SoulCircleField =
  | "displayName"
  | "sunSign"
  | "moonSign"
  | "risingSign"
  | "lifePath"
  | "archetypeTitle"
  | "comparisonChart";

export type SoulCircleChart = {
  displayName?: string;
  sunSign?: string;
  moonSign?: string;
  risingSign?: string;
  lifePath?: number;
  archetypeTitle?: string;
  comparisonChart?: Array<{ key: string; sign: string; house: number }>;
};

export type SoulCircleFriend = {
  id: string;
  displayName: string;
  since: string;
  iShare: { fields: SoulCircleField[]; expiresAt: string } | null;
  theirChart: SoulCircleChart | null;
  theirChartStatus: "not_shared" | "shared" | "unavailable";
  /** Only on the single-friend endpoint: exactly what this friend can see of me right now. */
  myPreview?: SoulCircleChart | null;
};

/** Fail closed when two independently fetched Soul Circle endpoints disagree.
 * Both endpoints project the same consent-scoped friend fields on the server.
 * Comparison includes the disclosed chart itself: a "shared" status alone is
 * insufficient if fields were revoked or changed between responses. */
export function friendProjectionsAgree(
  roster: Pick<SoulCircleFriend, "id" | "displayName" | "theirChartStatus" | "theirChart" | "iShare">,
  detail: Pick<SoulCircleFriend, "id" | "displayName" | "theirChartStatus" | "theirChart" | "iShare">,
): boolean {
  return roster.id === detail.id
    && roster.displayName === detail.displayName
    && roster.theirChartStatus === detail.theirChartStatus
    && JSON.stringify(roster.theirChart) === JSON.stringify(detail.theirChart)
    && JSON.stringify(roster.iShare) === JSON.stringify(detail.iShare);
}

export type SoulCircleInviteRow = {
  id: string;
  createdAt: string;
  expiresAt: string;
  status: "open" | "accepted" | "expired" | "cancelled";
};

export type SoulCircleNotification = {
  id: string;
  kind: "friend_joined" | "friend_shared" | string;
  linkId: string;
  createdAt: string;
  read: boolean;
  /** Display-ready and consent-based: a chosen name or the anonymous label, never an account name. */
  friendName: string;
};

export type SoulCircleNotifications = { unread: number; items: SoulCircleNotification[] };

export class SoulCircleError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
    this.name = "SoulCircleError";
  }
}

const CIRCLE_FIELD_SET = new Set<string>(["displayName", "sunSign", "moonSign", "risingSign", "lifePath", "archetypeTitle", "comparisonChart"]);
const SIGN_SET = new Set<string>(ATLAS_SIGNS);
const PLACEMENT_SET = new Set<string>(CONNECTION_PLACEMENT_KEYS);
const RECORD = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === "object" && !Array.isArray(value);
const nonblank = (value: unknown): value is string => typeof value === "string" && Boolean(value.trim());
const validDate = (value: unknown): value is string => typeof value === "string" && Number.isFinite(Date.parse(value));
const uniqueFields = (value: unknown): value is SoulCircleField[] =>
  Array.isArray(value) && value.length > 0 && value.every(field => CIRCLE_FIELD_SET.has(field)) && new Set(value).size === value.length;

/** The actual server projection promises an independently verified sign and exact
 * house for every comparison-chart row. A malformed response is not a partial
 * reading: withhold it rather than promoting malformed data as consented truth. */
export function validCircleChartProjection(value: unknown): value is SoulCircleChart {
  if (!RECORD(value) || !Object.keys(value).length || !Object.keys(value).every(key => CIRCLE_FIELD_SET.has(key))) return false;
  for (const [key, field] of Object.entries(value)) {
    if (key === "displayName") { if (!nonblank(field) || field.length > 80) return false; }
    else if (key === "archetypeTitle") { if (!nonblank(field)) return false; }
    else if (key === "lifePath") { if (typeof field !== "number" || !Number.isInteger(field) || ![1,2,3,4,5,6,7,8,9,11,22,33].includes(field)) return false; }
    else if (key === "comparisonChart") {
      if (!Array.isArray(field) || !field.length) return false;
      const keys = new Set<string>();
      for (const row of field) {
        if (!RECORD(row) || Object.keys(row).length !== 3 || typeof row.key !== "string" || !PLACEMENT_SET.has(row.key) || keys.has(row.key) || typeof row.sign !== "string" || !SIGN_SET.has(row.sign) || typeof row.house !== "number" || !Number.isInteger(row.house) || row.house < 1 || row.house > 12) return false;
        keys.add(row.key);
      }
    } else if (typeof field !== "string" || !SIGN_SET.has(field)) return false;
  }
  // Two representations of the same planet must not contradict one another.
  const chart = value as SoulCircleChart;
  return !chart.comparisonChart?.some(row =>
    (row.key === "sun" && chart.sunSign && chart.sunSign !== row.sign) ||
    (row.key === "moon" && chart.moonSign && chart.moonSign !== row.sign));
}
export function validCircleFriendProjection(value: unknown, detail = false): value is SoulCircleFriend {
  if (!RECORD(value) || !nonblank(value.id) || !nonblank(value.displayName) || !validDate(value.since)) return false;
  if (value.iShare !== null && (!RECORD(value.iShare) || !uniqueFields(value.iShare.fields) || !validDate(value.iShare.expiresAt))) return false;
  if (value.theirChartStatus === "shared") {
    if (!validCircleChartProjection(value.theirChart)) return false;
    if (value.theirChart.displayName !== undefined && value.theirChart.displayName !== value.displayName) return false;
  } else if ((value.theirChartStatus !== "not_shared" && value.theirChartStatus !== "unavailable") || value.theirChart !== null) return false;
  // The independently loaded outgoing preview must fit the same confirmed grant.
  if (detail && value.iShare !== null && !Object.hasOwn(value, "myPreview")) return false;
  if (value.myPreview !== undefined && value.myPreview !== null) {
    if (!validCircleChartProjection(value.myPreview) || !RECORD(value.iShare) || !Array.isArray(value.iShare.fields) ||
        !Object.keys(value.myPreview).every(key => (value.iShare as { fields: string[] }).fields.includes(key))) return false;
  }
  return true;
}
export function validCircleRoster(value: unknown): value is SoulCircleFriend[] {
  return Array.isArray(value) && value.every(row => validCircleFriendProjection(row)) && new Set(value.map(row => row.id)).size === value.length;
}
function validInviteRow(value: unknown): value is SoulCircleInviteRow {
  return RECORD(value) && nonblank(value.id) && validDate(value.createdAt) && validDate(value.expiresAt) &&
    ["open", "accepted", "expired", "cancelled"].includes(String(value.status));
}
function validNotifications(value: unknown): value is SoulCircleNotifications {
  if (!RECORD(value) || !Array.isArray(value.items)) return false;
  const rows = value.items;
  return rows.every(item => RECORD(item) && nonblank(item.id) && nonblank(item.kind) && nonblank(item.linkId) && validDate(item.createdAt) && typeof item.read === "boolean" && nonblank(item.friendName))
    && new Set(rows.map(item => item.id)).size === rows.length
    && value.unread === rows.filter(item => !item.read).length;
}
/** An update's name and link must still agree with the separately loaded roster.
 * Neither a revoked name nor an inaccessible link is retained from a racing read. */
export function currentCircleUpdates(notifications: SoulCircleNotifications, friends: SoulCircleFriend[]): SoulCircleNotifications {
  const names = new Map(friends.map(friend => [friend.id, friend.displayName]));
  const items = notifications.items.filter(item => names.get(item.linkId) === item.friendName);
  return { items, unread: items.filter(item => !item.read).length };
}

function invalidResponse(): SoulCircleError {
  return new SoulCircleError(502, "invalid_response", "Soul Circle did not return a usable response. Refresh to check current sharing.");
}

async function request<T>(method: string, path: string, body?: unknown, validate?: (value: unknown) => boolean, expectedStatus = 200): Promise<T> {
  const response = await apiFetch(`/api/soul-circle${path}`, {
    method,
    cache: "no-store",
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (response.status === 204 && expectedStatus === 204) return undefined as T;
  let payload: any = null;
  try { payload = await response.json(); } catch { payload = null; }
  if (!response.ok) {
    throw new SoulCircleError(response.status, String(payload?.code ?? "request_failed"), explainSoulCircleError(response.status, payload?.code, payload?.message));
  }
  if (response.status !== expectedStatus || payload === null || (validate && !validate(payload))) throw invalidResponse();
  return payload as T;
}
const nonEmptyId = (value: unknown) => RECORD(value) && nonblank(value.id);

export const soulCircleApi = {
  listFriends: () => request<SoulCircleFriend[]>("GET", "/friends", undefined, validCircleRoster),
  getFriend: (id: string) => request<SoulCircleFriend>("GET", `/friends/${encodeURIComponent(id)}`, undefined, value => validCircleFriendProjection(value, true) && value.id === id),
  listInvites: () => request<SoulCircleInviteRow[]>("GET", "/invites", undefined, value => Array.isArray(value) && value.every(validInviteRow) && new Set(value.map(row => row.id)).size === value.length),
  createInvite: (displayName?: string) =>
    request<{ id: string; token: string; path: string; expiresAt: string }>("POST", "/invites", displayName?.trim() ? { displayName: displayName.trim() } : {}, value => RECORD(value) && nonblank(value.id) && validCircleInviteToken(value.token) && value.path === `/circle/join/${value.token}` && validDate(value.expiresAt), 201),
  cancelInvite: (id: string) => request<void>("DELETE", `/invites/${encodeURIComponent(id)}`, undefined, undefined, 204),
  previewInvite: (token: string) => request<{ inviterName: string; expiresAt: string }>("GET", `/invites/${encodeURIComponent(token)}/preview`, undefined, value => RECORD(value) && nonblank(value.inviterName) && validDate(value.expiresAt)),
  acceptInvite: (token: string) => request<{ id: string }>("POST", "/invites/accept", { token }, nonEmptyId),
  setShare: (id: string, selection: ShareSelection) =>
    request<{ fields: SoulCircleField[]; expiresAt: string; preview: SoulCircleChart }>("PUT", `/friends/${encodeURIComponent(id)}/share`, selection, value =>
      RECORD(value) && uniqueFields(value.fields) && validDate(value.expiresAt) && validCircleChartProjection(value.preview) && value.fields.length === selection.fields.length && selection.fields.every(field => (value.fields as string[]).includes(field)) && Object.keys(value.preview).every(key => (value.fields as string[]).includes(key))),
  stopSharing: (id: string) => request<void>("DELETE", `/friends/${encodeURIComponent(id)}/share`, undefined, undefined, 204),
  removeFriend: (id: string) => request<void>("DELETE", `/friends/${encodeURIComponent(id)}`, undefined, undefined, 204),
  blockFriend: (id: string) => request<void>("POST", `/friends/${encodeURIComponent(id)}/block`, undefined, undefined, 204),
  listNotifications: () => request<SoulCircleNotifications>("GET", "/notifications", undefined, validNotifications),
  markNotificationsRead: (ids: string[] | "all") =>
    request<{ marked: number }>("POST", "/notifications/read", ids === "all" ? { all: true } : { ids }, value => RECORD(value) && typeof value.marked === "number" && Number.isInteger(value.marked) && value.marked >= 0),
};

export const PENDING_CIRCLE_INVITE_KEY = "soulcodex.pendingCircleInvite";
export function validCircleInviteToken(token: unknown): token is string {
  return typeof token === "string" && /^[A-Za-z0-9_-]{32,96}$/.test(token);
}
export function pendingCircleInvite(storage: Pick<Storage, "getItem">): string | null {
  try { const token = storage.getItem(PENDING_CIRCLE_INVITE_KEY); return validCircleInviteToken(token) ? token : null; }
  catch { return null; }
}
export function rememberCircleInvite(storage: Pick<Storage, "setItem">, token: string) {
  if (!validCircleInviteToken(token)) return;
  try { storage.setItem(PENDING_CIRCLE_INVITE_KEY, token); } catch { /* storage unavailable */ }
}
/** A superseded request must not delete the newer token. Temporary network,
 * auth, rate-limit, or storage errors never prove the invitation was consumed. */
export function forgetCircleInvite(storage: Pick<Storage, "getItem" | "removeItem">, token: string) {
  try { if (pendingCircleInvite(storage) === token) storage.removeItem(PENDING_CIRCLE_INVITE_KEY); } catch { /* storage unavailable */ }
}
export function circleInviteFailure(error: unknown): "unavailable" | "own_invite" | "retryable" {
  if (error instanceof SoulCircleError && error.status === 410 && error.code === "invite_unavailable") return "unavailable";
  if (error instanceof SoulCircleError && error.status === 400 && error.code === "own_invite") return "own_invite";
  return "retryable";
}

export type ShareSelection = { fields: SoulCircleField[]; displayName?: string };

/** What a person may choose to show one friend, in the order the sheet lists them. */
export const SHARE_FIELD_OPTIONS: ReadonlyArray<{ field: SoulCircleField; label: string; hint: string }> = [
  { field: "displayName", label: "A name for this friend to see", hint: "Otherwise you appear as \"Soul Circle friend\". Your account name is never shown." },
  { field: "sunSign", label: "Sun sign", hint: "Only shown if independently verified." },
  { field: "moonSign", label: "Moon sign", hint: "Only shown if independently verified." },
  { field: "risingSign", label: "Rising sign", hint: "Only shown if independently verified." },
  { field: "lifePath", label: "Life Path number", hint: "Calculated from your birth date." },
  { field: "archetypeTitle", label: "Archetype title", hint: "The headline of your reading, not the reading itself." },
  { field: "comparisonChart", label: "Verified planets and houses", hint: "Lets this friend compare charts with you." },
];

export const BIG_THREE: SoulCircleField[] = ["sunSign", "moonSign", "risingSign"];
export const EVERYTHING_VERIFIED: SoulCircleField[] = ["sunSign", "moonSign", "risingSign", "lifePath", "archetypeTitle", "comparisonChart"];

export function toggleField(fields: SoulCircleField[], field: SoulCircleField): SoulCircleField[] {
  return fields.includes(field) ? fields.filter((value) => value !== field) : [...fields, field];
}

export type ShareSelectionResult =
  | { ok: true; selection: ShareSelection }
  | { ok: false; message: string };

/** Builds the request body, refusing combinations the server would reject. */
export function buildShareSelection(fields: SoulCircleField[], displayName: string): ShareSelectionResult {
  const unique = [...new Set(fields)];
  if (unique.some(field => !CIRCLE_FIELD_SET.has(field))) return { ok: false, message: "Choose only the sharing options shown here." };
  if (unique.length === 0) return { ok: false, message: "Choose at least one thing to share, or stop sharing." };
  const name = displayName.trim();
  if (unique.includes("displayName")) {
    if (!name) return { ok: false, message: "Type the name you want this friend to see, or untick it." };
    if (name.length > 80) return { ok: false, message: "Keep the name under 80 characters." };
    return { ok: true, selection: { fields: unique, displayName: name } };
  }
  return { ok: true, selection: { fields: unique } };
}

export type ChartChip = { key: string; label: string; value: string };

/** Display chips for a friend's shared chart, in a stable order. Never invents a missing value. */
export function chartChips(chart: SoulCircleChart | null | undefined): ChartChip[] {
  if (!chart) return [];
  const chips: ChartChip[] = [];
  if (chart.sunSign) chips.push({ key: "sun", label: "Sun", value: chart.sunSign });
  if (chart.moonSign) chips.push({ key: "moon", label: "Moon", value: chart.moonSign });
  if (chart.risingSign) chips.push({ key: "rising", label: "Rising", value: chart.risingSign });
  if (typeof chart.lifePath === "number") chips.push({ key: "lifePath", label: "Life Path", value: String(chart.lifePath) });
  if (chart.archetypeTitle) chips.push({ key: "archetype", label: "Archetype", value: chart.archetypeTitle });
  return chips;
}

/**
 * Everything a friend can currently see of the caller, including the fields that are not
 * signs (a chosen name, shared planets and houses). The consent preview must describe the
 * full disclosure, so emptiness is decided from this, never from signs alone.
 */
export function disclosedChips(chart: SoulCircleChart | null | undefined): ChartChip[] {
  if (!chart) return [];
  const chips = chartChips(chart);
  if (chart.displayName) chips.unshift({ key: "name", label: "Name", value: chart.displayName });
  const placements = chart.comparisonChart?.length ?? 0;
  if (placements > 0) chips.push({ key: "placements", label: "Planets & houses", value: `${placements} shared` });
  return chips;
}

/** Placements a friend shared, shaped for compareFriendCharts. Unknown signs are dropped, not guessed. */
export function comparablePlacements(chart: SoulCircleChart | null | undefined): SharedChartPlacement[] {
  const rows = Array.isArray(chart?.comparisonChart) ? chart.comparisonChart : [];
  return CONNECTION_PLACEMENT_KEYS.flatMap(key => {
    const matches = rows.filter(row => row && row.key === key);
    if (matches.length !== 1 || !SIGN_SET.has(matches[0].sign)) return [];
    const row = matches[0];
    const house = Number.isInteger(row.house) && row.house >= 1 && row.house <= 12 ? row.house : undefined;
    return [{key: key as ConnectionPlacementKey, sign: row.sign as AtlasSign, ...(house === undefined ? {} : {house})}];
  });
}

/** Render the exact consented chart, not only a count or a comparison score. */
export function disclosedPlacementRows(chart: SoulCircleChart | null | undefined) {
  return comparablePlacements(chart).filter(row => row.house !== undefined).map(row => ({
    key: row.key,
    label: placementLabel(row.key as ConnectionPlacementKey),
    sign: row.sign,
    house: row.house!,
  }));
}

/** Verify the refreshed grant rather than claiming that a mutation response
 * proves what the other person currently sees. Unverified selected fields may
 * be absent from preview, but selected name and grant must match. */
export function circleShareMatchesSelection(friend: SoulCircleFriend, selection: ShareSelection | null): boolean {
  if (!selection) return friend.iShare === null && friend.myPreview == null;
  return Boolean(friend.iShare && friend.iShare.fields.length === selection.fields.length
    && selection.fields.every(field => friend.iShare!.fields.includes(field))
    && (!selection.fields.includes("displayName") || friend.myPreview?.displayName === selection.displayName));
}

/** The packaged app's WebView origin is not a shareable link. Store builds
 * provide the canonical public app/API origin. Fail closed when it is absent
 * or local; do not issue an invite that another device cannot open. */
export function circleInviteOriginForRuntime(webOrigin: string, native: boolean, configuredApiBase?: string): string | null {
  try {
    const base = new URL(native ? configuredApiBase?.trim() ?? "" : webOrigin);
    if (!/^https?:$/.test(base.protocol) || base.username || base.password || base.search || base.hash || base.pathname !== "/") return null;
    if (native && (base.protocol !== "https:" || !base.hostname.includes(".") || /^(localhost|127\.|0\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2[0-9]|3[01])\.)/i.test(base.hostname) || /\.(localhost|local|test|invalid)$/i.test(base.hostname))) return null;
    return base.origin;
  } catch { return null; }
}

export function inviteUrl(origin: string, path: string): string {
  const base = new URL(origin);
  if (!/^https?:$/.test(base.protocol)) throw new RangeError("Invite origin must use HTTP or HTTPS.");
  if (!/^\/circle\/join\/[A-Za-z0-9_-]{32,96}$/.test(path)) throw new RangeError("Unexpected invite path.");
  return new URL(path, base).toString();
}

export function inviteMessage(url: string): string {
  return `Join my Soul Codex circle. We each choose what to share, and nothing is shared until you decide: ${url}`;
}

export function explainSoulCircleError(status: number, code?: unknown, message?: unknown): string {
  switch (code) {
    case "sign_in_required": return "Sign in to use Soul Circle.";
    case "invite_unavailable": return "This invite is no longer available. Ask your friend for a new one.";
    case "own_invite": return "This is your own invite. Send it to a friend instead.";
    case "verified_profile_required": return "Save and verify your chart online before sharing it. Nothing leaves your device until you do.";
    case "no_verified_fields": return "None of the things you picked are independently verified yet, so there is nothing to share.";
    case "soul_circle_invite_limit": return "You have too many open invites. Cancel one first.";
    case "soul_circle_full": return "A Soul Circle is full.";
    case "soul_circle_rate_limited": return "Too many requests. Wait a few minutes and try again.";
    case "soul_circle_not_found": return "That friend is no longer in your circle.";
  }
  if (status === 401) return "Sign in to use Soul Circle.";
  if (status === 503) return "Soul Circle needs durable storage and is unavailable right now.";
  if (typeof message === "string" && message.trim() && message.length < 200) return message.trim();
  return "Something went wrong. Please try again.";
}

/** Whether a failure means the person should go verify their chart rather than retry. */
export function needsVerification(error: unknown): boolean {
  return error instanceof SoulCircleError && (error.code === "verified_profile_required" || error.code === "no_verified_fields");
}

const ANONYMOUS_FRIEND = "Soul Circle friend";

/** Plain-language text for an update. Unknown kinds degrade to a neutral line, never to raw data. */
export function notificationText(item: Pick<SoulCircleNotification, "kind" | "friendName">): string {
  const named = item.friendName && item.friendName !== ANONYMOUS_FRIEND;
  switch (item.kind) {
    case "friend_joined": return named ? `${item.friendName} joined your circle.` : "A friend accepted your invite and joined your circle.";
    case "friend_shared": return named ? `${item.friendName} started sharing with you.` : "A friend started sharing with you.";
    default: return "You have a new Soul Circle update.";
  }
}

export const UPDATES_COLLAPSED_COUNT = 10;

/**
 * Splits updates into what is shown and what is folded away. Anything unread that is folded
 * away is counted, so the unread badge can never point at updates the person cannot reach.
 */
export function splitUpdates<T extends { read: boolean }>(items: T[], showAll: boolean, collapsed = UPDATES_COLLAPSED_COUNT) {
  const visible = showAll ? items : items.slice(0, collapsed);
  const hidden = showAll ? [] : items.slice(collapsed);
  return { visible, hiddenCount: hidden.length, hiddenUnread: hidden.filter((item) => !item.read).length };
}


/** A separately consented Moon sign is sufficient for a sign-only reflection.
 * No house is invented, and disagreement between two admitted sources is withheld.
 */
export function circleSharedPlacements(chart: SoulCircleChart | null | undefined): SharedChartPlacement[] {
  const rows = comparablePlacements(chart).filter(row => row.key !== "moon");
  const rawMoons = Array.isArray(chart?.comparisonChart) ? chart.comparisonChart.filter(row => row?.key === "moon") : [];
  const moons = comparablePlacements(chart).filter(row => row.key === "moon");
  if (rawMoons.length > 1 || (rawMoons.length === 1 && moons.length !== 1)) return rows;
  const sign = typeof chart?.moonSign === "string" && SIGN_SET.has(chart.moonSign) ? chart.moonSign as AtlasSign : undefined;
  if (moons.length > 1 || (moons.length === 1 && sign && moons[0].sign !== sign)) return rows;
  if (moons.length === 1) return [...rows, moons[0]];
  return sign ? [...rows, {key:"moon",sign}] : rows;
}
/** Only the viewer's own verified signs; a missing house is not a missing sign.
 * This does not change the fields a friend may share. */
export function circleViewerPlacements(astrology: any): SharedChartPlacement[] {
  return personalAtlasOverview(astrology ?? {})
    .filter(row => row.kind !== "angle" && row.evidenceState === "verified")
    .map(({key,sign,house}) => ({key,sign,...(house === undefined ? {} : {house})}));
}
