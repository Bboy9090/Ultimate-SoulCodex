import React from "react";
import { AlertCircle, BookOpen, ChevronDown } from "lucide-react";
import type { ClarityReadingModel } from "@/lib/clarityReadingModel";

type Provenance = NonNullable<ClarityReadingModel["summaryProvenance"]>;

const readingDate = new Intl.DateTimeFormat("en-US", {
  year: "numeric", month: "long", day: "numeric",
  hour: "numeric", minute: "2-digit", second: "2-digit",
  timeZone: "UTC", timeZoneName: "short",
});

/** Presentation only: the admitted model supplies all narrative and provenance. */
export default function SavedReadingCard({ narrative, historical, provenance }: {
  narrative: string;
  historical: boolean;
  provenance: Provenance;
}) {
  const matched = provenance.inputBinding === "matches";
  const needsReview = historical || provenance.inputBinding === "mismatch" || provenance.inputBinding === "unsupported";
  const updatedLater = provenance.profileUpdateRelation === "updated-after-generation";
  const hasDate = provenance.generatedAt && Number.isFinite(Date.parse(provenance.generatedAt));
  return (
    <section className="scd-saved-reading mb-6" aria-label="Saved deeper interpretation" data-testid="diamond-saved-depth-summary" data-review={needsReview ? "historical" : "current"}>
      <header className="scd-saved-heading">
        <BookOpen aria-hidden="true" size={20} />
        <p>Soul Codex+ · Saved interpretation</p>
      </header>
      <h2 className="scd-saved-title">{needsReview ? "Historical reading · review required" : "Your deeper reading"}</h2>
      {needsReview ? (
        <aside className="scd-reading-notice" data-testid="diamond-summary-visible-warning" aria-label="Historical reading warning">
          <AlertCircle aria-hidden="true" size={20} />
          <p>This saved reading no longer matches its recorded inputs or supported policy. It is kept for review, <strong>not used in your current reading chapters.</strong></p>
        </aside>
      ) : matched ? (
        <p className="scd-reading-status" data-testid="diamond-summary-visible-status">Saved inputs and narrative match the recorded generation.</p>
      ) : (
        <p className="scd-reading-status" data-testid="diamond-summary-visible-warning">An exact match to the original inputs is not established.</p>
      )}
      {!needsReview && provenance.status === "not-established" && <p className="scd-reading-status" data-testid="diamond-summary-visible-references">A matching evidence reference record is not established.</p>}
      {updatedLater && <p className="scd-reading-status" data-testid="diamond-summary-visible-update">Your profile was updated after this reading. Review the original inputs before relying on it.</p>}
      <p className="scd-saved-narrative" data-testid="diamond-summary-narrative">{narrative}</p>
      <p className="scd-saved-limit">A symbolic reflection, not proof of your personality or behavior.</p>
      <details className="scd-reading-receipt" data-testid="diamond-summary-receipt">
        <summary>Reading sources &amp; details <ChevronDown aria-hidden="true" size={18} /></summary>
        <div className="scd-reading-receipt-body">
          <p data-testid="diamond-summary-provenance">
            {provenance.status === "references-linked"
              ? `Source trail: ${provenance.linkedReferences} saved evidence reference(s) matched. This supports traceability, not proof of a behavioral claim or that the sources are still current.`
              : "Source trail: a matching evidence record for this saved interpretation is not established. Treat it as a reflection, not a verified personal finding."}
          </p>
          <p data-testid="diamond-summary-input-binding">
            {matched
              ? "Local generation receipt: saved inputs and narrative match the recorded generation. This is an integrity check, not independent verification of astrology, Human Design, or behavior."
              : needsReview
                ? "Local generation receipt: the saved narrative cannot be matched to its recorded inputs and policy. It is retained here as historical text and excluded from current reading chapters."
                : "Local generation receipt: not established for this saved narrative. No exact source-input match is claimed."}
          </p>
          <p data-testid="diamond-summary-currency">
            {hasDate
              ? <>Narrative generated (UTC): <time dateTime={provenance.generatedAt} title={provenance.generatedAt}>{readingDate.format(new Date(provenance.generatedAt!))}</time>. <span className="scd-receipt-exact-time">Exact record: <code>{provenance.generatedAt}</code>. </span></>
              : "Narrative generation time is not established. "}
            {updatedLater
              ? "The saved profile was updated after this narrative was generated. Review its source inputs before relying on the interpretation."
              : provenance.profileUpdateRelation === "no-later-update-recorded"
                ? "No later profile update is recorded. This does not establish that the original source inputs or interpretation remain current."
                : "A comparable profile-update timestamp is unavailable. Source-input currency cannot be established."}
          </p>
        </div>
      </details>
    </section>
  );
}
