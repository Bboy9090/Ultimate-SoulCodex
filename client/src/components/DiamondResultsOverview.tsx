import type { ReactNode } from "react";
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
  const highlights = [connections.find(item => item.connection.kind === "shared theme"), connections.find(item => item.connection.kind === "competing priorities")].filter((item): item is NonNullable<typeof item> => Boolean(item));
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
      {highlights.length > 0 && <section className="scd-theme-highlights" aria-label="How your systems connect" data-testid="diamond-theme-highlights">
        {highlights.map(({connection,sources,index}) => <article key={index} data-testid={`diamond-theme-${connection.kind === "shared theme" ? "support" : "contrast"}`}>
          <h2>{connection.kind === "shared theme" ? "Where themes reinforce" : "Where priorities may differ"}</h2>
          <p>{connection.reflection}</p>
          <details className="scd-theme-source">
            <summary className="min-h-11 cursor-pointer">Supporting placements</summary>
            <p>{sources.map(source => `${source.label}: ${source.value}`).join(" · ")}</p>
          </details>
        </article>)}
        <p className="scd-results-note">Symbolic connections, not independent proof of behaviour.</p>
      </section>}
      <section className="scd-results-action" aria-labelledby="diamond-truth-title">
        <div>
          <h2 id="diamond-truth-title">Your next move</h2>
          <p>{model.groundedAction}</p>
        </div>
        {model.streetTranslation && <p className="scd-results-street"><strong>Street Translation</strong> {model.streetTranslation}</p>}
        {model.connectionPrompt && <p className="scd-results-connection"><strong>Relationships</strong> {model.connectionPrompt}</p>}
        {model.coreContradiction && (
          <details className="scd-results-tension" aria-label="Cross-system tension">
            <summary>Another symbolic reflection</summary>
            <p>{model.coreContradiction}</p>
            <p className="scd-results-note">These symbolic themes can coexist. They do not prove an inner conflict, diagnosis or fixed identity.</p>
          </details>
        )}
      </section>
      <CompactPlanetResults model={model} />
      <nav className="scd-results-nav" aria-label="Explore Diamond results">
        <button type="button" className="scd-results-primary" onClick={onOpenChapters}>Explore your reading <ArrowDownRight size={19} aria-hidden="true" /></button>
        <button type="button" onClick={onOpenSystems}><Orbit size={17} aria-hidden="true" /> Charts &amp; systems</button>
        <button type="button" onClick={onOpenEvidence}><ShieldCheck size={17} aria-hidden="true" /> Evidence trace</button>
      </nav>
    </header>
  );
}
