/** Page geometry only. Selection follows the friend id through live list reorder.
 * This module never reads chart, sharing status, profile or private result data. */
export const SOUL_ORBIT_PAGE_SIZE = 6;

export function resolveSoulOrbitPage(
  friends: readonly { id: string }[],
  selectedId: string | null,
  requestedPage: number,
  pageSize = SOUL_ORBIT_PAGE_SIZE,
) {
  if (!Number.isInteger(pageSize) || pageSize < 1) throw new RangeError("Invalid Soul Orbit page size");
  const pageCount = Math.ceil(friends.length / pageSize);
  const selectedIndex = selectedId === null ? -1 : friends.findIndex(friend => friend.id === selectedId);
  const requested = Number.isFinite(requestedPage) ? Math.trunc(requestedPage) : 0;
  const clampedPage = Math.max(0, Math.min(requested, Math.max(0, pageCount - 1)));
  return {
    pageCount,
    selectedIndex,
    currentPage: selectedIndex >= 0 ? Math.floor(selectedIndex / pageSize) : clampedPage,
  };
}

/** A preview is displayable only for the exact friend-list row which initiated it.
 * An updated list invalidates earlier responses immediately at render time, even
 * before React runs effect cleanup. A revoked list row cannot be upgraded by a
 * stale single-friend response claiming its chart was still shared. */
export function isCurrentOrbitProjection<T extends {
  id: string;
  theirChartStatus: "not_shared" | "shared" | "unavailable";
}>(
  currentRow: T,
  loaded: { listRow: T; friend: { id: string; theirChartStatus: "not_shared" | "shared" | "unavailable" } } | null,
): boolean {
  if (!loaded || loaded.listRow !== currentRow || loaded.friend.id !== currentRow.id) return false;
  return currentRow.theirChartStatus === "shared" || loaded.friend.theirChartStatus !== "shared";
}
