import { useProductAccess } from "@/hooks/useProductAccess";
import { tierAllowsCapability } from "@shared/product-access";
import PlanetaryDepthPanel from "./PlanetaryDepthPanel";
import { chartPlacementReading } from "@/lib/chartPlacementReading";
import { layoutPlanetaryMarkers, planetaryPoint as pointFor } from "@/lib/planetaryMarkerLayout";
import { useId, useMemo, useState } from "react";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { usePlanetariumMotion } from "@/hooks/usePlanetariumMotion";
import "@/theme/planetarium.css";
import type { UltimateCodexPlacement, UltimateCodexSynthesis } from "@/lib/ultimateCodexSynthesis";

const GLYPH: Record<string, string> = {
  sun: "☉",
  moon: "☽",
  mercury: "☿",
  venus: "♀",
  mars: "♂",
  jupiter: "♃",
  saturn: "♄",
  uranus: "♅",
  neptune: "♆",
  pluto: "♇",
};

// A 32-unit radius stays above 44 CSS px when the 360-unit SVG
// scales to about 260 px on a narrow phone. The visible glyph remains small.
// Controls are spaced separately from true longitude anchors.
const VERIFIED_PLANET_HIT_RADIUS = 32;

const SIGN_GLYPH = ["♈","♉","♊","♋","♌","♍","♎","♏","♐","♑","♒","♓"];
const SIGN_NAMES = ["Aries","Taurus","Gemini","Cancer","Leo","Virgo","Libra","Scorpio","Sagittarius","Capricorn","Aquarius","Pisces"];

function placementSummary(placement: UltimateCodexPlacement) {
  const degree = placement.degree === null ? "" : ` · ${placement.degree.toFixed(2)}°`;
  const house = placement.house === null ? "" : ` · House ${placement.house}`;
  const evidence = placement.evidenceState === "verified" ? "verified" : "stable across birth-time range";
  return `${placement.sign}${degree}${house} · ${evidence}`;
}

export default function InteractivePlanetarySystem({
  synthesis,
}: {
  synthesis: UltimateCodexSynthesis;
}) {
  const { tier } = useProductAccess();
  const expanded = tierAllowsCapability(tier, "interpretation_depth");
  const prefersReducedMotion = useReducedMotion();
  const [motionPaused, setMotionPaused] = useState(false);
  const planetariumMotion = usePlanetariumMotion(prefersReducedMotion, motionPaused);
  const coreGradientId = useId().replace(/[^A-Za-z0-9_-]/g, "");
  const rimGradientId = coreGradientId + "rim";
  const [selectedKey, setSelectedKey] = useState<string | null>(
    synthesis.placements[0]?.key ?? null,
  );

  const drawable = useMemo(
    () => synthesis.placements.filter((placement) => placement.longitude !== null),
    [synthesis.placements],
  );
  const markerLayout = useMemo(() => layoutPlanetaryMarkers(drawable), [drawable]);
  const markers = useMemo(() => new Map(markerLayout.map(marker => [marker.key, marker])), [markerLayout]);
  const signOnly = useMemo(
    () => synthesis.placements.filter((placement) => placement.longitude === null),
    [synthesis.placements],
  );
  const selected =
    synthesis.placements.find((placement) => placement.key === selectedKey) ??
    synthesis.placements[0] ??
    null;

  const activeGeometry = selected ? markers.get(selected.key) : undefined;
  const selectedReading = selected ? chartPlacementReading(selected.key, selected.sign, selected.house, placementSummary(selected), expanded) : null;

  return (
    <section className="sc-panel sc-panel-gold sco-planetarium mb-6 overflow-hidden p-5 sm:p-7" data-testid="interactive-planetary-system">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-3xl">
          <p className="sc-eyebrow">Interactive planetary system</p>
          <h2 className="mt-2 font-serif text-3xl font-medium text-[var(--sc-ivory)]">
            Your planetary chart
          </h2>
          <p className="mt-3 text-sm leading-6 text-[var(--sc-stone)]">
            Select a planet to explore its placement. Motion is interface animation only—not a claim about real-time transit speed.
          </p>
        </div>
        <span className="rounded-full border border-[var(--sc-line-gold)] bg-[rgba(217,182,111,.05)] px-3 py-1 text-xs font-semibold text-[var(--sc-gold-bright)]">
          {synthesis.placements.length} supported placement{synthesis.placements.length === 1 ? "" : "s"}
        </span>
      </div>

      <div className="mt-5 grid gap-6 lg:grid-cols-[minmax(0,520px)_minmax(0,1fr)] lg:items-start">
        <div className="min-w-0">
        <div ref={planetariumMotion.ref} className="sco-planetarium-stage relative mx-auto aspect-square w-full max-w-[520px]" data-motion-state={planetariumMotion.state} data-testid="planetarium-stage">
          <div aria-hidden="true" className="sco-planetarium-halo" />
          {/* These two decorative HTML layers rotate on the compositor. The
              SVG instrument below never depends on WebKit SVG transforms. */}
          <div aria-hidden="true" className="sco-planetarium-far-stars" />
          <div aria-hidden="true" className="sco-planetarium-orbital-light" />
          <svg viewBox="0 0 360 360" className="h-full w-full overflow-visible" role="group" aria-label="Interactive zodiac planetary map">
            <defs>
              <radialGradient id={coreGradientId} cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#efcd89" stopOpacity=".2" />
                <stop offset="52%" stopColor="#535084" stopOpacity=".15" />
                <stop offset="100%" stopColor="#08060d" stopOpacity="0" />
              </radialGradient>
              <linearGradient id={rimGradientId} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop stopColor="#ead19b" stopOpacity=".85" />
                <stop offset=".37" stopColor="#7566ab" stopOpacity=".4" />
                <stop offset=".65" stopColor="#7bd4d2" stopOpacity=".64" />
                <stop offset="1" stopColor="#e6bc89" stopOpacity=".8" />
              </linearGradient>
            </defs>

            <g aria-hidden="true" pointerEvents="none" className="sco-planetarium-star-map">
              {Array.from({length: 36}, (_, i) => { const star = pointFor(i * 137.508, 35 + (i * 31 % 125)); return <circle key={i} cx={star.x} cy={star.y} r={i % 3 === 0 ? 1.3 : 0.7} fill={i % 2 ? "#c4b5fd" : "#99f6e4"} opacity={0.25 + (i % 4) * 0.12} />; })}
            </g>
            <g aria-hidden="true" pointerEvents="none">
              <circle cx="180" cy="180" r="174" fill="none" stroke={`url(#${rimGradientId})`} strokeWidth="1.2" />
              <circle cx="180" cy="180" r="166" fill="none" stroke="#bca8d3" strokeOpacity=".36" strokeWidth=".6" />
              <circle cx="180" cy="180" r="141" fill="none" stroke="#dbc9e7" strokeOpacity=".29" strokeWidth=".8" />
              <circle cx="180" cy="180" r="132" fill="none" stroke="#dbc395" strokeOpacity=".54" strokeWidth=".8" />
              <circle cx="180" cy="180" r="94" fill="none" stroke="#a99bda" strokeOpacity=".25" strokeDasharray="3 7" />
              {Array.from({length: 72}, (_, i) => {
                const inner = pointFor(i * 5, i % 6 === 0 ? 167 : 170);
                const outer = pointFor(i * 5, 173);
                return <line key={i} x1={inner.x} y1={inner.y} x2={outer.x} y2={outer.y} stroke="#ead19b" strokeOpacity={i % 6 === 0 ? .9 : .32} strokeWidth={i % 6 === 0 ? 1.1 : .7}/>;
              })}
              {SIGN_GLYPH.map((_, index) => {
                const from = pointFor(index * 30, 141);
                const to = pointFor(index * 30, 165);
                return <line key={index} x1={from.x} y1={from.y} x2={to.x} y2={to.y} stroke="#d7c6e7" strokeOpacity=".42" strokeWidth=".8" />;
              })}
              <circle cx="180" cy="180" r="68" fill={`url(#${coreGradientId})`} />
              {activeGeometry && selected && <g data-testid="planetarium-active-longitude">
                <line x1="180" y1="180" x2={activeGeometry.anchor.x} y2={activeGeometry.anchor.y} stroke="#ead19b" strokeWidth="1" strokeOpacity=".55" strokeDasharray="2 4" />
                <circle cx={activeGeometry.anchor.x} cy={activeGeometry.anchor.y} r="6" fill="none" stroke="#f4d59f" strokeWidth="1.5" />
              </g>}
            </g>

            {SIGN_GLYPH.map((glyph, index) => {
              const p = pointFor(index * 30 + 15, 154);
              return (
                <g key={SIGN_NAMES[index]} aria-hidden="true">
                  <text x={p.x} y={p.y} textAnchor="middle" dominantBaseline="middle" fill="rgba(245,234,215,.62)" fontSize="13">
                    {glyph}
                  </text>
                </g>
              );
            })}

            <circle className="sco-planetarium-beacon" pointerEvents="none" aria-hidden="true" cx="180" cy="180" r="28" fill="#d9b66f" fillOpacity=".08" stroke="#d9b66f" strokeOpacity=".42"/>
            <circle cx="180" cy="180" r="21" fill="#111523" fillOpacity=".8" stroke="#eacb94" strokeOpacity=".5" pointerEvents="none" aria-hidden="true" />
            <text x="180" y="181" textAnchor="middle" dominantBaseline="middle" fill="#efd08d" fontSize="18" pointerEvents="none" aria-hidden="true">✦</text>

            {/* These stationary dots and connecting lines preserve the actual
                admitted longitude even when the tap control needs more room. */}
            <g aria-hidden="true" pointerEvents="none">
              {markerLayout.map(({ key, anchor, marker, displaced }) => displaced && (
                <g key={key}>
                  <line x1={anchor.x} y1={anchor.y} x2={marker.x} y2={marker.y} stroke="rgba(239,208,141,.65)" strokeWidth="1.2" />
                </g>
              ))}
            </g>
            {drawable.map((placement) => {
              const layout = markers.get(placement.key);
              if (!layout) return null;
              const p = layout.marker;
              const active = selected?.key === placement.key;
              return (
                <g
                  key={placement.key}
                  role="button"
                  tabIndex={0}
                  aria-label={`${placement.label} in ${placement.sign}; ${placement.evidenceState === "verified" ? "verified" : "stable across birth-time range"}`}
                  aria-pressed={active}
                  onClick={() => setSelectedKey(placement.key)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      setSelectedKey(placement.key);
                    }
                  }}
                  className="cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
                  style={{ scrollMarginBlock: "100px" }}
                  data-longitude={placement.longitude!}
                  data-marker-displaced={layout.displaced}
                >
                  <circle
                    cx={p.x}
                    cy={p.y}
                    r={VERIFIED_PLANET_HIT_RADIUS}
                    fill="transparent"
                    stroke="none"
                    data-testid={`verified-planet-hit-target-${placement.key}`}
                  />
                  <circle
                    cx={p.x}
                    cy={p.y}
                    r={active ? 15 : 12}
                    pointerEvents="none"
                    fill={active ? "rgba(217,182,111,.20)" : "rgba(8,6,13,.88)"}
                    stroke={active ? "rgba(239,208,141,.9)" : "rgba(245,234,215,.28)"}
                    strokeWidth={active ? 2 : 1}
                  />
                  <text
                    x={p.x}
                    y={p.y + 0.5}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fill={active ? "#efd08d" : "#f5ead7"}
                    fontSize={active ? 16 : 14}
                    pointerEvents="none"
                  >
                    {GLYPH[placement.key] ?? placement.label.slice(0, 1)}
                  </text>
                </g>
              );
            })}

            <g aria-hidden="true" pointerEvents="none">
              {markerLayout.map(({ key, anchor, displaced }) => displaced && (
                <circle key={key} cx={anchor.x} cy={anchor.y} r="2.5" fill="#efd08d" data-testid={`verified-planet-longitude-anchor-${key}`} />
              ))}
            </g>
          </svg>
        </div>
          {!planetariumMotion.suppressed && <button type="button" className="sc-button-ghost sco-planetarium-pause mt-3 min-h-11 text-sm" aria-pressed={motionPaused} onClick={() => setMotionPaused(!motionPaused)}>{motionPaused ? "Resume cosmic motion" : "Pause cosmic motion"}</button>}
          {planetariumMotion.suppressed && <p className="mt-3 text-xs text-[var(--sc-stone)]">Decorative motion is off.</p>}
          {markerLayout.some((marker) => marker.displaced) && (
            <p className="mt-2 text-xs leading-5 text-[var(--sc-stone)]" data-testid="planetary-marker-legend">
              Gold dots show exact longitude. Nearby controls are spaced for touch.
            </p>
          )}
        </div>

        <div className="space-y-3 min-w-0">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {synthesis.placements.map((placement) => (
              <button
                type="button"
                key={placement.key}
                aria-pressed={selected?.key === placement.key}
                onClick={() => setSelectedKey(placement.key)}
                className="sco-planetarium-picker min-h-12 rounded-xl px-3 py-3 text-left"
              >
                <span className="block text-sm font-semibold text-[var(--sc-ivory)]">
                  {GLYPH[placement.key]} {placement.label}
                </span>
                <span className="mt-1 block text-xs text-[var(--sc-stone)]">
                  {placement.sign} · {placement.evidenceState === "verified" ? "verified" : "stable range"}
                </span>
              </button>
            ))}
          </div>

          {selected ? (
            <article
              key={selected.key}
              className="sco-planetarium-inspector rounded-2xl p-4 sm:p-5"
              data-testid="planetary-system-selection"
            >
              <p className="text-xs font-bold uppercase tracking-[.14em] text-[var(--sc-gold)]">
                Selected placement
              </p>
              <h3 className="mt-2 font-serif text-2xl text-[var(--sc-ivory)]">
                {selected.label} in {selected.sign}
              </h3>
              <p className="mt-3 text-sm leading-6 text-[var(--sc-stone)]">{placementSummary(selected)}</p>
              {selectedReading && <div className="mt-4 space-y-4 text-sm leading-7 text-[var(--sc-ivory-soft)]" aria-live="polite">
                <p>{selectedReading.meaning}</p>
                <div><h4 className="font-semibold text-[var(--sc-gold-bright)]">Possible strength</h4><p>{selectedReading.gift}</p></div>
                <div><h4 className="font-semibold text-[var(--sc-gold-bright)]">Watch the tradeoff</h4><p>{selectedReading.tension}</p></div>
                <div><h4 className="font-semibold text-[var(--sc-gold-bright)]">Try this in your life</h4><p>{selectedReading.action}</p></div>
              </div>}
              <PlanetaryDepthPanel depth={selectedReading?.depth} />
            </article>
          ) : (
            <div className="rounded-2xl border border-dashed border-[var(--sc-line)] p-5 text-sm text-[var(--sc-stone)]">
              No evidence-qualified planetary placement is available yet. Verify profile astronomy to populate this system.
            </div>
          )}



          {signOnly.length > 0 ? (
            <p className="text-xs leading-5 text-[var(--sc-stone)]">
              {signOnly.length} placement{signOnly.length === 1 ? "" : "s"} shown in the controls have a supported sign but no exact drawable longitude. Soul Codex intentionally leaves them off the wheel rather than placing them at an invented degree.
            </p>
          ) : null}
        </div>
      </div>
    </section>
  );
}
