export type CivilTimeStatus = 'valid' | 'nonexistent' | 'ambiguous' | 'invalid';

export type CivilTimeResolution = {
  status: CivilTimeStatus;
  utc: Date | null;
  localTimestamp: string;
  timezone: string;
  candidates: string[];
  candidateUtcOffsetsMinutes: number[];
  conversionMethod: 'standard-iana-tzdb';
  runtimeTzdbVersion: string | null;
  reason: string | null;
};

const HOUR_MS = 60 * 60 * 1000;
const NEIGHBORHOOD_HOURS = [-72, -36, -24, -12, -6, 0, 6, 12, 24, 36, 72];
const FORMATTER_CACHE_LIMIT = 64;
const formatters = new Map<string, Intl.DateTimeFormat>();
const historicalZoneQualification = new WeakMap<Intl.DateTimeFormat, boolean>();

function runtimeTzdbVersion(): string | null {
  const version = (globalThis as any)?.process?.versions?.tz;
  return typeof version === 'string' && version.trim() ? version : null;
}

function getZoneFormatter(timezone: string): Intl.DateTimeFormat {
  // Modern runtimes also support bare numeric offset identifiers, but this
  // resolver's provenance is explicitly IANA tzdb. Never label a fixed offset
  // as a resolved IANA birth zone.
  if (/^[+-]/.test(timezone)) throw new Error('iana_timezone_required');
  const existing = formatters.get(timezone);
  if (existing) return existing;
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    calendar: 'gregory',
    numberingSystem: 'latn',
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  if (formatters.size >= FORMATTER_CACHE_LIMIT) {
    const oldest = formatters.keys().next().value;
    if (oldest !== undefined) formatters.delete(oldest);
  }
  formatters.set(timezone, formatter);
  return formatter;
}

function targetWallClockMilliseconds(formatter: Intl.DateTimeFormat, instant: number): number {
  // Format the actual instant directly in the target zone. Unlike constructing
  // a Date in the device's local timezone, this cannot normalize a clock time
  // just because the device happens to be crossing its own DST transition.
  const fields: Record<string, number> = {};
  for (const part of formatter.formatToParts(instant)) {
    if (part.type !== 'literal') fields[part.type] = Number(part.value);
  }
  const { year, month, day, hour, minute, second } = fields;
  if (![year, month, day, hour, minute, second].every(Number.isInteger) ||
      hour < 0 || hour > 23) {
    throw new Error('timezone_offset_format_failed');
  }
  const wall = new Date(0);
  wall.setUTCFullYear(year, month - 1, day);
  wall.setUTCHours(hour, minute, second, 0);
  return wall.getTime();
}

function historicalZoneAvailable(
  timezone: string,
  localTimestamp: string,
  formatter: Intl.DateTimeFormat,
): boolean {
  // Compact IANA/ICU distributions may collapse distinct pre-1970 histories.
  // This is a specifically demonstrated case, not a blanket date cutoff:
  // ICU 78.3 with tzdb 2026e merged Iceland with Abidjan historical rules,
  // while independent full tzdb (Python zoneinfo 2026c) gives 12:00 local
  // for the 1950-03-20 13:00Z instant in Reykjavik (UTC-1). Qualify the
  // runtime against that known reference rather than substituting an offset.
  // No claim is made that other historical zones have been fully qualified.
  const zone = timezone.toLowerCase();
  if (localTimestamp >= '1970-01-02' || (zone !== 'atlantic/reykjavik' && zone !== 'iceland')) {
    return true;
  }
  const qualified = historicalZoneQualification.get(formatter);
  if (qualified !== undefined) return qualified;
  const available = targetWallClockMilliseconds(formatter, Date.parse('1950-03-20T13:00:00Z')) ===
    Date.parse('1950-03-20T12:00:00Z');
  historicalZoneQualification.set(formatter, available);
  return available;
}

function baseResolutionMetadata(timezone: string) {
  return {
    timezone,
    conversionMethod: 'standard-iana-tzdb' as const,
    runtimeTzdbVersion: runtimeTzdbVersion(),
  };
}

function normalizeLocalTimestamp(date: string, time: string): string | null {
  const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date.trim());
  const timeMatch = /^(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(time.trim());
  if (!dateMatch || !timeMatch) return null;

  const [, year, month, day] = dateMatch;
  const [, hour, minute, second = '00'] = timeMatch;
  const y = Number(year);
  const m = Number(month);
  const d = Number(day);
  const h = Number(hour);
  const min = Number(minute);
  const sec = Number(second);
  if (
    m < 1 || m > 12 ||
    d < 1 || d > 31 ||
    h < 0 || h > 23 ||
    min < 0 || min > 59 ||
    sec < 0 || sec > 59
  ) {
    return null;
  }

  const calendarCheck = new Date(Date.UTC(y, m - 1, d, h, min, sec));
  if (
    calendarCheck.getUTCFullYear() !== y ||
    calendarCheck.getUTCMonth() !== m - 1 ||
    calendarCheck.getUTCDate() !== d
  ) {
    return null;
  }

  return `${year}-${month}-${day}T${hour}:${minute}:${second}`;
}

/**
 * Resolve a local civil birth time without silently normalizing gaps or
 * repeated-hour ambiguity. Every returned candidate must round-trip to the
 * exact requested wall clock in the requested IANA zone, regardless of the
 * server/device timezone.
 */
export function resolveCivilTimeStrict(
  birthDate: string,
  birthTime: string,
  timezone: string,
): CivilTimeResolution {
  const localTimestamp = normalizeLocalTimestamp(birthDate, birthTime);
  if (!localTimestamp || !timezone.trim()) {
    return {
      status: 'invalid',
      utc: null,
      localTimestamp: localTimestamp ?? `${birthDate}T${birthTime}`,
      ...baseResolutionMetadata(timezone),
      candidates: [],
      candidateUtcOffsetsMinutes: [],
      reason: 'invalid_local_date_time_or_timezone',
    };
  }

  let matches: Array<{ instant: number; offset: number }>;
  try {
    const formatter = getZoneFormatter(timezone);
    if (!historicalZoneAvailable(timezone, localTimestamp, formatter)) {
      return {
        status: 'invalid',
        utc: null,
        localTimestamp,
        ...baseResolutionMetadata(timezone),
        candidates: [],
        candidateUtcOffsetsMinutes: [],
        reason: 'historical_timezone_data_unavailable',
      };
    }
    // Explicitly interpret the civil fields as a UTC-shaped number, not a
    // physical instant. Derive possible UTC instants from target-zone offsets
    // observed around it (including historical non-hour/date-line changes).
    const wallClock = Date.parse(localTimestamp + 'Z');
    const offsets = new Set(
      NEIGHBORHOOD_HOURS.map((hours) => {
        const instant = wallClock + hours * HOUR_MS;
        return targetWallClockMilliseconds(formatter, instant) - instant;
      }),
    );
    matches = [...offsets]
      .map((offset) => ({ instant: wallClock - offset, offset }))
      .filter(({ instant }) => targetWallClockMilliseconds(formatter, instant) === wallClock)
      .sort((left, right) => left.instant - right.instant);
  } catch {
    return {
      status: 'invalid',
      utc: null,
      localTimestamp,
      ...baseResolutionMetadata(timezone),
      candidates: [],
      candidateUtcOffsetsMinutes: [],
      reason: 'timezone_resolution_failed',
    };
  }

  // A nonexistent time has no real UTC candidates. In particular, do not
  // expose a normalized gap timestamp in the evidence as though it were one.
  const candidates = matches.map(({ instant }) => new Date(instant).toISOString());
  const offsetsMinutes = matches.map(({ offset }) => offset / 60_000);

  if (matches.length !== 1) {
    const ambiguous = matches.length > 1;
    return {
      status: ambiguous ? 'ambiguous' : 'nonexistent',
      utc: null,
      localTimestamp,
      ...baseResolutionMetadata(timezone),
      candidates,
      candidateUtcOffsetsMinutes: offsetsMinutes,
      reason: ambiguous
        ? 'local_time_occurs_more_than_once_in_timezone'
        : 'local_time_does_not_exist_in_timezone',
    };
  }

  return {
    status: 'valid',
    utc: new Date(matches[0].instant),
    localTimestamp,
    ...baseResolutionMetadata(timezone),
    candidates,
    candidateUtcOffsetsMinutes: offsetsMinutes,
    reason: null,
  };
}
