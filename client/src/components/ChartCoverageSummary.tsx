/** Presentation-only count of already admitted rows. Never upgrades evidence. */
export default function ChartCoverageSummary({rows}:{rows:readonly {key:string;house?:number|null}[]}){
 const distinct=rows.filter((r,i)=>rows.findIndex(x=>x.key===r.key)===i);
 const housed=distinct.filter(r=>Number.isInteger(r.house)&&Number(r.house)>=1&&Number(r.house)<=12).length;
 const signOnly=distinct.length-housed;
 return <div className="mt-4 rounded-xl border border-[var(--sc-line)] bg-white/[0.035] p-3 sm:p-4" data-testid="chart-coverage-summary" aria-label="Personal planetary result coverage">
   <p className="text-xs font-semibold uppercase tracking-wide text-[var(--sc-gold-bright)]">Available chart results</p>
   <div className="mt-3 grid grid-cols-2 gap-3">
    <div><p className="font-serif text-2xl" data-testid="chart-house-count">{housed}</p><p className="text-xs leading-5 text-[var(--sc-ivory-soft)]">Planets with reconciled houses</p></div>
    <div><p className="font-serif text-2xl" data-testid="chart-sign-only-count">{signOnly}</p><p className="text-xs leading-5 text-[var(--sc-ivory-soft)]">Planets with sign-only results</p></div>
   </div>
   <p className="mt-3 text-sm leading-6 text-[var(--sc-stone)]">These counts describe available results, not the strength of your chart. Missing house information does not invalidate an independently admitted sign.</p>
 </div>;
}
