import React from "react";
import type { BirthMomentCycle } from "../../../packages/astrology/birth-moment-cycle";
import { useQuery } from "@tanstack/react-query";
import BirthMomentLunarPhaseTrack from "./BirthMomentLunarPhaseTrack";

type BirthMomentResponse =
  | {
      status: "verified_calculation";
      astronomicalFacts: {
        utcInstant: string;
        timezoneProvenance: { kind: "explicit_iso_offset"; suppliedOffset: string };
        civilTimeProvenance: {
          ianaTimezone: string;
          localTimestamp: string;
          conversionMethod: "standard-iana-tzdb";
          runtimeTzdbVersion: string | null;
        };
        moonPhase: string;
        illuminationPercent: number;
        elongationDegrees: number;
        // Optional for older server responses during a staggered rollout.
        lunarCycle?: BirthMomentCycle;
        calculationContract: string;
        source: string;
      };
      symbolicInterpretation: null;
    }
  | {
      status: "unavailable";
      reason: string;
      astronomicalFacts: null;
      symbolicInterpretation: null;
    };

const unavailableMessages: Record<string, string> = {
  birth_time_unknown: "No exact birth time was saved. A single birth-moment Moon calculation would be a guess.",
  birth_timezone_unknown: "Birthplace timezone information is missing. An exact astronomical instant cannot be resolved.",
  birth_date_invalid: "The saved birth date needs correction before this calculation can run.",
  birth_time_unresolved: "The saved local birth time is invalid or ambiguous under historical timezone rules. No instant was selected.",
};

export default function BirthMomentPanel({ profileId }: { profileId: string }) {
  const { data, isLoading, isError } = useQuery<BirthMomentResponse>({
    queryKey: ["/api/profiles", profileId, "birth-moment"],
    enabled: Boolean(profileId),
    retry: false,
  });

  return (
    <section className="sc-panel mb-8 p-5 sm:p-6" aria-labelledby="birth-moment-heading">
      <p className="sc-eyebrow">Astronomical evidence · Included on Free</p>
      <h2 id="birth-moment-heading" className="mt-2 font-serif text-xl font-semibold text-[var(--sc-ivory)]">
        The Moon at your birth moment
      </h2>
      {isLoading ? (
        <p className="mt-3 text-sm text-[var(--sc-stone)]" role="status">Calculating verified birth-moment facts…</p>
      ) : isError || !data ? (
        <p className="mt-3 text-sm text-[var(--sc-stone)]" role="status">
          Birth-moment evidence could not be loaded. No lunar result has been assumed.
        </p>
      ) : data.status === "unavailable" ? (
        <p className="mt-3 text-sm leading-7 text-[var(--sc-stone)]" role="status">
          {unavailableMessages[data.reason] ?? "Birth-moment evidence remains unavailable; no substitute result was generated."}
        </p>
      ) : (
        <div className="mt-4 space-y-3 text-sm leading-7 text-[var(--sc-stone)]">
          <p className="font-medium text-[var(--sc-ivory)]">
            {data.astronomicalFacts.lunarCycle?.stage ?? "Lunar cycle stage unavailable"} · {data.astronomicalFacts.illuminationPercent}% illuminated (rounded)
          </p>
          <p>Sun–Moon phase angle: {data.astronomicalFacts.elongationDegrees.toFixed(2)}° (0–360° cycle, rounded).</p>
          {data.astronomicalFacts.lunarCycle?.lunarAge.status === "calculated" ? (
            <div className="rounded-xl border border-white/10 p-3">
              <p className="font-medium text-[var(--sc-ivory)]">
                Lunar age: {data.astronomicalFacts.lunarCycle.lunarAge.daysSinceNewMoon.toFixed(2)} days
              </p>
              <p className="text-xs">Time elapsed since the preceding calculated New Moon, not a fixed-length cycle estimate.</p>
            </div>
          ) : (
            <p role="status" className="text-xs">
              {data.astronomicalFacts.lunarCycle?.lunarAge.status === "unavailable" &&
               data.astronomicalFacts.lunarCycle.lunarAge.reason === "near_new_moon_boundary"
                ? "Lunar age withheld near the New Moon boundary because it resets there."
                : "Lunar age unavailable; no estimate has been substituted."}
            </p>
          )}
          <BirthMomentLunarPhaseTrack phase={data.astronomicalFacts.moonPhase} />
          <details className="rounded-xl border border-white/10 p-3">
            <summary className="cursor-pointer font-medium text-[var(--sc-ivory)]">Source and calculation evidence</summary>
            <dl className="mt-3 space-y-1">
              <div><dt className="inline font-semibold">UTC instant: </dt><dd className="inline">{data.astronomicalFacts.utcInstant}</dd></div>
              <div><dt className="inline font-semibold">Saved IANA timezone: </dt><dd className="inline">{data.astronomicalFacts.civilTimeProvenance.ianaTimezone}</dd></div>
              <div><dt className="inline font-semibold">Local birth clock: </dt><dd className="inline">{data.astronomicalFacts.civilTimeProvenance.localTimestamp}</dd></div>
              <div><dt className="inline font-semibold">Calculated UTC offset: </dt><dd className="inline">{data.astronomicalFacts.timezoneProvenance.suppliedOffset}</dd></div>
              <div><dt className="inline font-semibold">Timezone resolver: </dt><dd className="inline">{data.astronomicalFacts.civilTimeProvenance.conversionMethod}{data.astronomicalFacts.civilTimeProvenance.runtimeTzdbVersion ? ` · tzdb ${data.astronomicalFacts.civilTimeProvenance.runtimeTzdbVersion}` : " · tzdb version unavailable"}</dd></div>
              <div><dt className="inline font-semibold">Engine: </dt><dd className="inline">{data.astronomicalFacts.source}</dd></div>
              <div><dt className="inline font-semibold">Contract: </dt><dd className="inline">{data.astronomicalFacts.calculationContract}</dd></div>
              {data.astronomicalFacts.lunarCycle && (
                <div><dt className="inline font-semibold">Phase boundary band: </dt><dd className="inline">±{data.astronomicalFacts.lunarCycle.boundaryBandDegrees}° around each primary phase (display convention).</dd></div>
              )}
              {data.astronomicalFacts.lunarCycle?.lunarAge.status === "calculated" && (
                <>
                  <div><dt className="inline font-semibold">Preceding New Moon (calculated UTC): </dt><dd className="inline">{data.astronomicalFacts.lunarCycle.lunarAge.previousNewMoonUtc.slice(0, 16).replace("T", " ")} UTC</dd></div>
                  <div><dt className="inline font-semibold">Lunar age source: </dt><dd className="inline">{data.astronomicalFacts.lunarCycle.lunarAge.source} · {data.astronomicalFacts.lunarCycle.lunarAge.calculationContract}</dd></div>
                </>
              )}
            </dl>
          </details>
        </div>
      )}
      <p className="mt-4 text-xs leading-6 text-[var(--sc-stone)]">
        This is an astronomical calculation, not a personality diagnosis or spiritual prediction.
        Eclipse proximity, houses and symbolic meaning require separate evidence.
      </p>
    </section>
  );
}
