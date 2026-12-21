import { Link } from "wouter";
import type { ChartPlacementReading } from "@/lib/chartPlacementReading";

export default function PlanetaryDepthPanel({ depth }: { depth?: ChartPlacementReading["depth"] }) {
  if (!depth) return <aside className="my-4 rounded-xl border border-[var(--sc-line-gold)] bg-[rgba(217,182,111,.04)] p-4" aria-label="Free and Plus placement access">
    <p className="sc-eyebrow">Core clarity · Free</p>
    <p className="mt-2 text-sm leading-6">Free includes placement meanings, strengths, tradeoffs and actions. Plus adds relationship context, decision worksheets and guided reflection.</p>
    <Link href="/pricing" className="mt-3 inline-flex min-h-11 items-center text-sm font-semibold text-[var(--sc-gold-bright)]">Compare Free and Soul Codex+</Link>
  </aside>;
  return <details className="my-4 rounded-xl border border-[var(--sc-line-gold)] bg-[rgba(217,182,111,.04)] p-4" data-testid="planetary-plus-depth">
    <summary className="min-h-11 cursor-pointer break-words font-semibold text-[var(--sc-gold-bright)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2">Explore more · Plus</summary>
    <div className="mt-4 space-y-4 text-sm leading-7 text-[var(--sc-ivory-soft)]">
      <section><h4 className="font-semibold">Relationship context</h4><p>{depth.relationships}</p></section>
      <section><h4 className="font-semibold">Decision worksheet</h4><p>{depth.decisions}</p></section>
      <section><h4 className="font-semibold">Guided reflection</h4><p>{depth.reflection}</p></section>
    </div>
  </details>;
}
