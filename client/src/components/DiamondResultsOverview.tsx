import type { ReactNode } from "react";
import { ArrowDownRight, Gem, Orbit, ShieldCheck, Sparkles } from "lucide-react";
import type { ClarityReadingModel, EvidenceStatus } from "@/lib/clarityReadingModel";
import type { getSignatureFacets } from "./SoulAtlasInstruments";

const evidenceLabels: Record<EvidenceStatus, string> = {
  "verified-source": "Verified source",
  "stable-across-range": "Range-stable",
  calculated: "Calculated",
  "user-assessed": "Reported",
  "symbolic-only": "Symbolic",
  unresolved: "Unresolved",
};

type Props = {
  profileName: string;
  offline: boolean;
  model: ClarityReadingModel;
  coreFacets: ReturnType<typeof getSignatureFacets>;
  seal: ReactNode;
  onOpenChapters: () => void;
  onOpenSystems: () => void;
  onOpenEvidence: () => void;
};

/** Presents the already entitlement-filtered model, never a new inference engine. */
export default function DiamondResultsOverview({
  profileName, offline, model, coreFacets, seal, onOpenChapters, onOpenSystems, onOpenEvidence,
}: Props) {
  return (
    <header className="scd-results" data-testid="diamond-results-overview">
      <div className="scd-results-hero">
        <div className="scd-results-seal" aria-hidden="true">{seal}</div>
        <p className="scd-results-kicker"><Gem size={16} aria-hidden="true" /> Soul Codex · The Diamond Way</p>
        <h1 id="clarity-reading-title">Your Diamond Results</h1>
        <p className="scd-results-profile">{profileName}{offline ? " · Device-local profile" : ""}</p>
        <div className="scd-results-intro">
          <p className="scd-results-label">Core synthesis</p>
          <h2 id="core-synthesis-title">{model.title}</h2>
          <p data-testid="diamond-brief">{model.diamondBrief ?? model.summary}</p>
        </div>
      </div>
      <dl className="scd-results-facets" aria-label="Core identity results">
        {coreFacets.map(({ id, label, signal }) => {
          const status = signal?.evidenceStatus ?? "unresolved";
          return (
            <div className="scd-results-facet" key={id} data-testid={`diamond-core-${id}`} data-evidence={status}>
              <dt>{label}</dt>
              <dd className="scd-results-value">{signal ? signal.value : "Not available"}</dd>
              <dd className="scd-results-status">{signal ? evidenceLabels[status] : "Not in this reading"}</dd>
            </div>
          );
        })}
      </dl>
      <p className="scd-results-note">Source status describes the calculation or input, not scientific verification of a personality interpretation.</p>
      <nav className="scd-results-nav" aria-label="Explore Diamond results">
        <button type="button" className="scd-results-primary" onClick={onOpenChapters}>Explore your reading <ArrowDownRight size={19} aria-hidden="true" /></button>
        <button type="button" onClick={onOpenSystems}><Orbit size={17} aria-hidden="true" /> Charts &amp; systems</button>
        <button type="button" onClick={onOpenEvidence}><ShieldCheck size={17} aria-hidden="true" /> Evidence trace</button>
      </nav>
      <section className="scd-results-action" aria-labelledby="diamond-truth-title">
        <div>
          <p className="scd-results-label"><Sparkles size={15} aria-hidden="true" /> The Diamond Truth</p>
          <h2 id="diamond-truth-title">Your next move</h2>
          <p>{model.groundedAction}</p>
        </div>
        {model.streetTranslation && <p className="scd-results-street"><strong>Street Translation</strong> {model.streetTranslation}</p>}
        {model.connectionPrompt && <p className="scd-results-connection"><strong>Relationships</strong> {model.connectionPrompt}</p>}
        {model.coreContradiction && (
          <details className="scd-results-tension" aria-label="Cross-system tension">
            <summary>Cross-system tension</summary>
            <p>{model.coreContradiction}</p>
            <p className="scd-results-note">These symbolic themes can coexist. They do not prove an inner conflict, diagnosis or fixed identity.</p>
          </details>
        )}
      </section>
    </header>
  );
}
