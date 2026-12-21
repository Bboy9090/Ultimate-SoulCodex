import React from "react";
import { Sun, Moon, Orbit } from "lucide-react";
import { compactPlacement, compactPlanetRows } from "@/lib/compactChartReading";
import { EXPRESSION_THEMES, type ClarityReadingModel, type EvidenceStatus } from "@/lib/clarityReadingModel";
import { getSignatureFacets } from "./SoulAtlasInstruments";

const evidenceLabels: Record<EvidenceStatus, string> = {
  "verified-source": "Verified source", "stable-across-range": "Range-stable", calculated: "Calculated",
  "user-assessed": "Reported", "symbolic-only": "Symbolic", unresolved: "Unresolved",
};
const ICONS = { sun: Sun, moon: Moon, rising: Orbit };
const ROLES = { sun: "Identity & direction", moon: "Emotional needs", rising: "First impressions & approach" };

/** One shared presentation for Identity and Diamond; no additional inference. */
export function CoreChartResults({ model, prefix = "diamond", showLifePath = false }: {
  model: ClarityReadingModel; prefix?: string; showLifePath?: boolean;
}) {
  const facets = getSignatureFacets(model.signals);
  const planets = compactPlanetRows(model.planetaryReadings ?? []);
  return <div className="scd-core-results" data-testid={`${prefix}-core-results`}>
    <dl className="scd-results-facets" aria-label="Sun, Moon and Rising">
      {facets.filter(f => f.id !== "life-path").map(({ id, label, signal, glyph, color }) => {
        const Icon = ICONS[id];
        const status = signal?.evidenceStatus ?? "unresolved";
        const reading = signal ? compactPlacement(id, signal.value) : null;
        // Rising is an angle, not a planet in a house. Attach only a matching
        // exact qualified planet row to the admitted Sun or Moon signal.
        const house = status === "verified-source" && id !== "rising"
          ? planets.find(row => row.key === id && row.sign === signal?.value && row.evidence === "Verified source" && row.house)
          : undefined;
        return <div className="scd-results-facet" key={id} data-testid={`${prefix}-core-${id}`} data-evidence={status}>
          <dt><Icon size={17} aria-hidden="true" /> {label}<span className="scd-core-glyph" style={{ color }} aria-hidden="true">{glyph + "\uFE0E"}</span></dt>
          <dd className="scd-results-value">{signal?.value ?? "Not available"}</dd>
          <dd className="scd-core-role">{reading?.role ?? ROLES[id]}</dd>
          {reading && <dd className="scd-core-copy">{reading.meaning}</dd>}
          {house && <dd className="scd-core-role" data-testid={`${prefix}-core-${id}-house`}>House {house.house} · {house.houseName}</dd>}
          <dd className="scd-results-status">{signal ? evidenceLabels[status] : "Unresolved"}</dd>
        </div>;
      })}
    </dl>
    {showLifePath && (() => { const facet = facets.find(f => f.id === "life-path")!; const signal = facet.signal;
      const theme = signal ? EXPRESSION_THEMES[Number(signal.value)] : undefined;
      return <dl className="scd-core-secondary"><div data-testid={`${prefix}-core-life-path`} data-evidence={signal?.evidenceStatus ?? "unresolved"}>
        <dt>Life Path</dt><dd>{signal?.value ?? "Not available"}</dd>{theme && <dd className="scd-core-copy">Explore {theme.drive}.</dd>}<dd className="scd-results-status">{signal ? evidenceLabels[signal.evidenceStatus] : "Unresolved"}</dd>
      </div></dl>;
    })()}
    <p className="scd-results-note">Symbolic prompts, not measured traits. Status refers to the calculation.</p>
  </div>;
}

export function CompactPlanetResults({ model, prefix = "diamond" }: { model: ClarityReadingModel; prefix?: string }) {
  const rows = compactPlanetRows(model.planetaryReadings ?? []);
  return <details className="scd-planet-brief" data-testid={`${prefix}-planet-brief`}>
    <summary>Planets &amp; houses <span>{rows.length ? `${rows.length} supported planets` : "Not yet available"}</span></summary>
    {rows.length ? <dl className="scd-planet-rows">{rows.map(row => <div key={row.key} data-testid={`${prefix}-planet-${row.key}`}>
      <dt><strong>{row.key[0].toUpperCase()+row.key.slice(1)} · {row.sign}</strong><span className="scd-results-status">{row.evidence}</span></dt>
      <dd><strong className="font-medium">{row.role}:</strong> {row.meaning}</dd>
      <dd className="scd-planet-house">{row.house ? `House ${row.house} · ${row.houseName} — ${row.houseDomain}.` : "House unresolved"}</dd>
    </div>)}</dl> : <p className="scd-results-note">Verify birth details to see supported placements. No planets or houses are guessed.</p>}
  </details>;
}
