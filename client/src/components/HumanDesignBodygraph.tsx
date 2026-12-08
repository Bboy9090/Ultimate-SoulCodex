import BodygraphConstellation from "./BodygraphConstellation";
import {buildHumanDesignGraph} from "@/lib/humanDesignGraph";
import { HD_CENTERS, HD_GATES } from "@soulcodex/astrology/human-design-display-data";
import { hasVerifiedHumanDesignTrust } from "@/lib/profileVerificationReconciliation";
import { humanDesignChannelLabel, humanDesignDefinedChannels, humanDesignGateLabel, humanDesignGateNumber, normalizeHumanDesignCenters } from "@/lib/humanDesignDisplay";

type AnyRecord = Record<string, any>;

const CENTER_POSITIONS: Record<string, { x: number; y: number; shape: "triangle-up" | "triangle-down" | "diamond" | "square" }> = {
  Head: { x: 150, y: 32, shape: "triangle-up" },
  Ajna: { x: 150, y: 76, shape: "triangle-down" },
  Throat: { x: 150, y: 125, shape: "square" },
  G: { x: 150, y: 181, shape: "diamond" },
  Heart: { x: 213, y: 188, shape: "triangle-up" },
  Spleen: { x: 83, y: 231, shape: "triangle-up" },
  "Solar Plexus": { x: 217, y: 231, shape: "triangle-up" },
  Sacral: { x: 150, y: 245, shape: "square" },
  Root: { x: 150, y: 306, shape: "square" },
};

function gateMeta(gate: string | number) {
  return (HD_GATES as Record<number, { name: string; center: string; keywords: string[] }>)[Number(gate)] ?? null;
}

function centerDescription(name: string): string {
  return (HD_CENTERS as Record<string, { description?: string }>)[name]?.description ?? "No governed center description is available.";
}

function activationRows(hd: AnyRecord) {
  const result: Array<{ side: string; body: string; gate: number; line: number }> = [];
  for (const side of ["conscious", "unconscious"]) {
    const rows = hd?.activations?.[side];
    if (!rows || typeof rows !== "object") continue;
    for (const [body, value] of Object.entries(rows as AnyRecord)) {
      const gate = Number((value as AnyRecord)?.gate);
      const line = Number((value as AnyRecord)?.line);
      if (humanDesignGateNumber(value) === gate && Number.isInteger(line) && line >= 1 && line <= 6) result.push({ side, body, gate, line });
    }
  }
  return result;
}

export default function HumanDesignBodygraph({ data }: { data: Record<string, any> }) {
  if (!hasVerifiedHumanDesignTrust(data)) {
    return (
      <section className="sc-panel p-6">
        <p className="sc-eyebrow">Human Design bodygraph</p>
        <h2 className="mt-2 font-serif text-2xl">Unresolved until the governed core is verified.</h2>
        <p className="mt-3 text-sm leading-6 text-[var(--sc-stone)]">
          Soul Codex does not draw a sample bodygraph or promote candidate Human Design values into a verified chart.
        </p>
      </section>
    );
  }

  const graph=buildHumanDesignGraph(data);
  if(!graph.coherent)return <section className="sc-panel p-6" data-testid="human-design-topology-unresolved"><h2 className="font-serif text-2xl">BodyGraph evidence unresolved</h2><p role="status">The stored activation, gate, channel or center inventory is incomplete or inconsistent. Your existing core reading is not changed; advanced geometry is withheld.</p></section>;
  const normalizedCenters = normalizeHumanDesignCenters(data.centers);
  const centers = {
    defined: new Set(normalizedCenters.defined),
    undefined: new Set(normalizedCenters.undefined),
  };
  const channels = humanDesignDefinedChannels(data.channels);
  const gates: Array<{ value: unknown; label: string; gateNumber: number | null }> = Array.isArray(data.activatedGates)
    ? data.activatedGates
        .map((value: unknown) => ({
          value,
          label: humanDesignGateLabel(value),
          gateNumber: humanDesignGateNumber(value),
        }))
        .filter((row: { label: string; gateNumber: number | null }) => Boolean(row.label) && row.gateNumber !== null)
    : [];
  const activations = activationRows(data);
  const knownGates = new Set(gates.flatMap(row => row.gateNumber === null ? [] : [row.gateNumber]));
  const expectedBodies = ["sun","earth","moon","northNode","southNode","mercury","venus","mars","jupiter","saturn","uranus","neptune","pluto"];
  const completeActivations = activations.length === 26 && ["conscious","unconscious"].every(side=>expectedBodies.every(body=>activations.some(row=>row.side===side&&row.body===body))) && new Set(activations.map(row=>row.gate)).size === knownGates.size && activations.every(row=>knownGates.has(row.gate));
  const centerState = (name:string) => centers.defined.has(name) ? "defined" : !centers.undefined.has(name) ? "unresolved" : !completeActivations ? "undefined · gate coverage unresolved" : [...knownGates].some(gate=>gate!==null&&gateMeta(gate)?.center===name) ? "undefined · activated gate" : "completely open";

  return (
    <section className="sc-panel p-5 sm:p-6" data-testid="verified-human-design-bodygraph">
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="sc-eyebrow">Verified Human Design bodygraph</p>
          <h2 className="mt-2 font-serif text-2xl text-[var(--sc-ivory)]">Centers, channels, gates, and decision architecture</h2>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-[var(--sc-stone)]">
            The verified core covers gates, lines, Type, Strategy, Authority, Profile, channels, and centers.
            Definition, Variables, and Incarnation Cross naming remain outside the independently verified core. Definition may be displayed below as a calculated-only engine result.
          </p>
        </div>
        <span className="sc-trust-chip">HUMAN-DESIGN-CORE-v1</span>
      </div>

      <div className="grid gap-5 xl:grid-cols-[330px_1fr]">
        <div className="mx-auto w-full max-w-[330px]">
          <BodygraphConstellation model={graph}/>

          <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
            <div className="rounded-xl border border-[var(--sc-line-gold)] bg-[rgba(217,182,111,.05)] p-3">
              <strong className="text-[var(--sc-ivory)]">Defined</strong>
              <p className="mt-1 leading-5 text-[var(--sc-stone)]">{[...centers.defined].join(", ") || (centers.undefined.size===9 ? "None" : "None resolved")}</p>
            </div>
            <div className="rounded-xl border border-[var(--sc-line)] bg-white/[0.02] p-3">
              <strong className="text-[var(--sc-ivory)]">Undefined</strong>
              <p className="mt-1 leading-5 text-[var(--sc-stone)]">{[...centers.undefined].join(", ") || "None resolved"}</p>
            </div>
          </div>
          <details className="mt-3 rounded-xl border border-[var(--sc-line)] bg-white/[0.02] p-3">
            <summary className="cursor-pointer text-xs font-semibold text-[var(--sc-ivory)]">What each center represents</summary>
            <div className="mt-3 space-y-2">
              {Object.keys(CENTER_POSITIONS).map((name) => (
                <div key={name} className="rounded-lg border border-[var(--sc-line)] px-3 py-2">
                  <div className="flex items-center justify-between gap-2">
                    <strong className="text-xs text-[var(--sc-ivory)]">{name}</strong>
                    <span className="text-[10px] uppercase tracking-[.08em] text-[var(--sc-gold)]">{centerState(name)}</span>
                  </div>
                  <p className="mt-1 text-[11px] leading-5 text-[var(--sc-stone)]">{centerDescription(name)}</p>
                </div>
              ))}
            </div>
          </details>
        </div>

        <div className="space-y-4">
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {[
              ["Type", data.type],
              ["Strategy", data.strategy],
              ["Authority", data.authority],
              ["Profile", data.profile],
              ["Definition · calculated only", data.definition],
              ["Stored unique gates", knownGates.size],
            ].map(([label, value]) => (
              <div key={String(label)} className="rounded-xl border border-[var(--sc-line)] bg-white/[0.025] p-3">
                <p className="text-[10px] font-bold uppercase tracking-[.12em] text-[var(--sc-stone)]">{String(label)}</p>
                <p className="mt-1 text-sm font-semibold text-[var(--sc-ivory)]">{String(value ?? "Unresolved")}</p>
              </div>
            ))}
          </div>

          <details className="rounded-xl border border-[var(--sc-line)] bg-white/[0.02] p-4">
            <summary className="cursor-pointer font-semibold text-[var(--sc-ivory)]">Defined channels</summary>
            <ul className="mt-3 grid gap-2 sm:grid-cols-2 text-sm text-[var(--sc-stone)]">
              {channels.length ? channels.map((channel: unknown, index: number) => <li key={index}>{humanDesignChannelLabel(channel)}</li>) : <li>No defined channel was stored.</li>}
            </ul>
          </details>

          <details className="rounded-xl border border-[var(--sc-line)] bg-white/[0.02] p-4">
            <summary className="cursor-pointer font-semibold text-[var(--sc-ivory)]">Activated gates · names, centers, and keywords</summary>
            {gates.length ? (
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {gates.map((gate, index) => {
                  const meta = gate.gateNumber ? gateMeta(gate.gateNumber) : null;
                  return (
                    <div key={`${gate.label}-${index}`} className="rounded-xl border border-[var(--sc-line)] bg-black/10 p-3">
                      <div className="flex items-center justify-between gap-2">
                        <strong className="text-sm text-[var(--sc-ivory)]">Gate {gate.label}{meta ? " · " + meta.name : ""}</strong>
                        {meta && <span className="text-[10px] uppercase tracking-[.08em] text-[var(--sc-gold)]">{meta.center}</span>}
                      </div>
                      <p className="mt-1 text-xs leading-5 text-[var(--sc-stone)]">
                        {meta ? meta.keywords.join(" · ") : "Verified activation; descriptive metadata unavailable."}
                      </p>
                    </div>
                  );
                })}
              </div>
            ) : <p className="mt-3 text-sm text-[var(--sc-stone)]">No verified activated gates were stored.</p>}
          </details>

          <details className="rounded-xl border border-[var(--sc-line)] bg-white/[0.02] p-4">
            <summary className="cursor-pointer font-semibold text-[var(--sc-ivory)]">Conscious and unconscious activations</summary>
            {activations.length ? (
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {activations.map((row, index) => (
                  <div key={row.side + "-" + row.body + "-" + index} className="rounded-lg border border-[var(--sc-line)] px-3 py-2 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="capitalize text-[var(--sc-stone)]">{row.side} · {row.body}</span>
                      <strong className="text-[var(--sc-ivory)]">Gate {row.gate}.{row.line}</strong>
                    </div>
                    {gateMeta(row.gate) && <p className="mt-1 text-[11px] leading-5 text-[var(--sc-stone)]">{gateMeta(row.gate)?.name} · {gateMeta(row.gate)?.center} · {gateMeta(row.gate)?.keywords.join(" · ")}</p>}
                  </div>
                ))}
              </div>
            ) : <p className="mt-3 text-sm text-[var(--sc-stone)]">Activation rows are not stored in this verified profile snapshot.</p>}
          </details>
        </div>
      </div>
    </section>
  );
}
