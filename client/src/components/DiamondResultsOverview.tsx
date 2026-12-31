import React, { type ReactNode } from "react";
import { ArrowDownRight, Gem, Orbit, ShieldCheck } from "lucide-react";
import type { ClarityReadingModel } from "@/lib/clarityReadingModel";
import { CoreChartResults, CompactPlanetResults } from "./CompactChartResults";
import { reflectionReceipts } from "./SynthesisReflectionInspector";

type Props = {
  profileName: string;
  offline: boolean;
  model: ClarityReadingModel;
  seal: ReactNode;
  onOpenChapters: () => void;
  onOpenSystems: () => void;
  onOpenEvidence: () => void;
};

/** Presents the already entitlement-filtered model, never a new inference engine. */
export default function DiamondResultsOverview({
  profileName, offline, model, seal, onOpenChapters, onOpenSystems, onOpenEvidence,
}: Props) {
  const connections = reflectionReceipts(model.diamondConnections ?? [], model.signals);
  const highlights = [connections.find(item => item.connection.kind === "shared theme"), connections.find(item => item.connection.kind === "competing priorities"), connections.find(item => item.connection.kind === "decision reflection")].filter((item): item is NonNullable<typeof item> => Boolean(item));
  return (
    <header className="scd-results" data-testid="diamond-results-overview">
      <div className="scd-results-hero">
        <div className="scd-results-seal" aria-hidden="true">{seal}</div>
        <p className="scd-results-kicker"><Gem size={16} aria-hidden="true" /> Soul Codex</p>
        <h1 id="clarity-reading-title">Your Diamond Results</h1>
        <p className="scd-results-profile">{profileName}{offline ? " · Device-local profile" : ""}</p>
        <CoreChartResults model={model} showLifePath />
        <div className="scd-results-intro">
          <h2 id="core-synthesis-title">{model.coreTitle ?? "Your supported core pattern"}</h2>
          <details className="scd-planet-brief scd-brief-detail"><summary>Read your combined interpretation</summary><p data-testid="diamond-brief">{model.diamondBrief ?? model.summary}</p></details>
        </div>
      </div>
      <section className="scd-results-action" aria-labelledby="diamond-truth-title">
        <div>
          <h2 id="diamond-truth-title">Your next move</h2>
          <p>{model.groundedAction}</p>
        </div>
        {model.connectionPrompt && <details className="scd-results-tension">
          <summary>Try this in a relationship</summary>
          <p className="scd-results-connection">{model.connectionPrompt}</p>
        </details>}
      </section>
      {highlights.length > 0 && <details className="scd-planet-brief" data-testid="diamond-theme-highlights">
        <summary>How your themes connect <span>Optional symbolic reflection</span></summary>
        <div className="scd-theme-highlights pb-3">
          {highlights.map(({connection,sources,index}) => <article key={index} data-testid={`diamond-theme-${connection.kind === "shared theme" ? "support" : connection.kind === "competing priorities" ? "contrast" : "decision"}`}>
            <h2>{connection.kind === "shared theme" ? "Where themes reinforce" : connection.kind === "competing priorities" ? "Where priorities may differ" : "A decision practice"}</h2>
            <p>{connection.reflection}</p>
            <details className="scd-theme-source">
              <summary className="min-h-11 cursor-pointer">Supporting results</summary>
              <p>{sources.map(source => `${source.label}: ${source.value}`).join(" · ")}</p>
              {connection.counterexample && <p className="mt-2">{connection.counterexample}</p>}
            </details>
          </article>)}
          <p className="scd-results-note">Symbolic connections, not independent proof of behaviour.</p>
        </div>
      </details>}
      <CompactPlanetResults model={model} />
      <nav className="scd-results-nav" aria-label="Explore Diamond results">
        <button type="button" className="scd-results-primary" onClick={onOpenChapters}>Explore your reading <ArrowDownRight size={19} aria-hidden="true" /></button>
        <button type="button" onClick={onOpenSystems}><Orbit size={17} aria-hidden="true" /> Charts &amp; systems</button>
        <button type="button" onClick={onOpenEvidence}><ShieldCheck size={17} aria-hidden="true" /> Evidence trace</button>
      </nav>
    </header>
  );
}
