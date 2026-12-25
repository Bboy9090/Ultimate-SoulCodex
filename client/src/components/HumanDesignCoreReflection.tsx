import { humanDesignCoreReading } from "@/lib/humanDesignCoreReading";

/** Free, birth-derived interpretation of the already-admitted core. No advanced
 * fields, questionnaires, network requests or changes to entitlement. */
export default function HumanDesignCoreReflection({ data }: { data: Record<string, unknown> }) {
  const reading=humanDesignCoreReading(data);
  if(!reading)return null;
  return <details className="mt-4 rounded-2xl border border-[var(--sc-line-gold)] p-4" data-testid="hd-core-reflection">
    <summary className="min-h-11 cursor-pointer font-semibold text-[var(--sc-ivory)]">Explore your profile lines and decision themes</summary>
    <p className="mt-2 text-xs leading-5 text-[var(--sc-stone)]">{reading.notice}</p>
    <div className="mt-3 grid gap-3 sm:grid-cols-2">
      {reading.lines.map(line=><article key={line.side} className="min-w-0 rounded-xl border border-[var(--sc-line)] bg-white/[0.025] p-3">
        <p className="sc-eyebrow">{line.side} · Line {line.line}</p>
        <h3 className="mt-1 font-serif text-lg">{line.name}</h3>
        <p className="mt-2 text-sm leading-6"><strong>Possible gift:</strong> {line.gift}</p>
        <p className="mt-2 text-sm leading-6"><strong>Potential shadow:</strong> {line.shadow}</p>
        <p className="mt-2 text-sm leading-6"><strong>Integration:</strong> {line.practice}</p>
      </article>)}
    </div>
    <article className="mt-3 rounded-xl border border-[var(--sc-line)] p-3">
      <p className="sc-eyebrow">Authority · symbolic decision practice</p>
      <h3 className="mt-1 font-serif text-lg">{reading.authority.theme}</h3>
      <p className="mt-2 text-sm leading-6">{reading.authority.practice}</p>
      <p className="mt-2 text-sm leading-6 text-[var(--sc-stone)]"><strong>Limit:</strong> {reading.authority.counterexample}</p>
    </article>
  </details>;
}
