/** Candidate policy: foreground private views expire 30 seconds from the
 * request start, not from arrival. Failed or timed-out requests are never cached.
 * Host session/profile binding and server authorization remain mandatory. */
export const GROUP_PRIVATE_FRESHNESS_MS=30_000;
export const GROUP_PRIVATE_REQUEST_TIMEOUT_MS=10_000;
export function groupFreshnessRemaining(start:number,now:number):number{
 if(!Number.isFinite(start)||!Number.isFinite(now)||start<0||now<start)return 0;
 return Math.max(0,GROUP_PRIVATE_FRESHNESS_MS-(now-start));
}
