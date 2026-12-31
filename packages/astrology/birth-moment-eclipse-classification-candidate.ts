import { calculateEclipsePeakCandidate, type EclipsePeak, type EclipsePeakCandidate } from './birth-moment-eclipse-candidate';

export const ECLIPSE_CLASSIFICATION_CONTRACT = 'SOUL-BIRTH-MOMENT-ECLIPSE-REFERENCE-CANDIDATE-v1' as const;
const MATCH_MS = 120_000;
type ReferenceCommon = { referencePeakUtc: string; sourceUrl: string; publisher: 'NASA GSFC' | 'timeanddate' };
type Reference = ReferenceCommon & (
  | { family: 'solar'; kind: 'partial' | 'annular' | 'total' | 'hybrid'; scope: 'whole_solar_path' }
  | { family: 'lunar'; kind: 'penumbral' | 'partial' | 'total'; scope: 'global_lunar_shadow_classification' }
);
// A small, explicitly incomplete set of published reference facts, NOT an
// exhaustive ephemeris or a substitute for engine calculation. UT converted
// from published UT (not TD/TDT); nearest-event identity must still match.
const REFERENCES: readonly Reference[] = [
  {family:'lunar',kind:'penumbral',scope:'global_lunar_shadow_classification',referencePeakUtc:'1987-10-07T04:01:34.600Z',publisher:'NASA GSFC',sourceUrl:'https://eclipse.gsfc.nasa.gov/LEplot/LEplot1951/LE1987Oct07N.pdf'},
  {family:'lunar',kind:'penumbral',scope:'global_lunar_shadow_classification',referencePeakUtc:'1988-03-03T16:12:45.000Z',publisher:'NASA GSFC',sourceUrl:'https://eclipse.gsfc.nasa.gov/LEplot/LEplot1951/LE1988Mar03N.pdf'},
  {family:'solar',kind:'annular',scope:'whole_solar_path',referencePeakUtc:'1992-01-04T23:04:38.700Z',publisher:'NASA GSFC',sourceUrl:'https://eclipse.gsfc.nasa.gov/SEbeselm/SEbeselm1951/SE1992Jan04Abeselm.html'},
  {family:'lunar',kind:'partial',scope:'global_lunar_shadow_classification',referencePeakUtc:'1992-06-15T04:56:58.000Z',publisher:'timeanddate',sourceUrl:'https://www.timeanddate.com/eclipse/lunar/1992-june-15'},
  {family:'solar',kind:'hybrid',scope:'whole_solar_path',referencePeakUtc:'2023-04-20T04:16:44.800Z',publisher:'NASA GSFC',sourceUrl:'https://eclipse.gsfc.nasa.gov/SEbeselm/SEbeselm2001/SE2023Apr20Hbeselm.html'},
];
type Comparison =
  | { status:'unavailable'; reason:'event_not_in_reference_subset' | 'ambiguous_reference_match' }
  | {
      status:'compared_candidate';
      reference:Reference;
      absolutePeakDifferenceSeconds:number;
      relation:'matching_kind' | 'different_scope_hybrid' | 'classification_disagreement';
      // No definitive reading label when published and engine same-scope
      // classifications disagree. Hybrid remains catalog-only whole-path.
      referenceClassificationEligible:boolean;
    };
type ComparedPeak = { modelPeak:EclipsePeak; comparison:Comparison };
export type EclipseClassificationCandidate =
  | Extract<EclipsePeakCandidate,{status:'unavailable'}>
  | {
      status:'calculated_candidate'; calculationContract:typeof ECLIPSE_CLASSIFICATION_CONTRACT;
      sourceScope:'limited_published_reference_subset'; referenceCount:number; matchToleranceSeconds:120;
      birthUtc:string; nearest:'precedingOrAt'|'following'|'equidistant';
      precedingOrAt:ComparedPeak; following:ComparedPeak;
    };

function compare(modelPeak:EclipsePeak):ComparedPeak {
  const ms=Date.parse(modelPeak.peakUtc);
  const matches=REFERENCES.filter(r=>r.family===modelPeak.family && Math.abs(Date.parse(r.referencePeakUtc)-ms)<=MATCH_MS);
  if(matches.length!==1) return {modelPeak,comparison:{status:'unavailable',reason:matches.length===0?'event_not_in_reference_subset':'ambiguous_reference_match'}};
  // Copied as a new object so callers cannot mutate the reference corpus.
  const reference={...matches[0]};
  const relation=reference.kind===modelPeak.peakKind?'matching_kind':
    reference.family==='solar' && reference.kind==='hybrid' &&
    (modelPeak.peakKind==='total' || modelPeak.peakKind==='annular')?'different_scope_hybrid':'classification_disagreement';
  return {modelPeak,comparison:{status:'compared_candidate',reference,
    absolutePeakDifferenceSeconds:Math.abs(Date.parse(reference.referencePeakUtc)-ms)/1000,
    relation,referenceClassificationEligible:relation!=='classification_disagreement'}};
}

/** Computes real bracketing model events first and compares only exact
 * families and bounded instant matches in the limited reference dataset.
 * Does not replace engine peak/phase math, declare an unlisted event invalid,
 * establish visibility, infer a spiritual meaning or enable a reading.
 */
export function calculateEclipseClassificationCandidate(birth:Date):EclipseClassificationCandidate {
  const result=calculateEclipsePeakCandidate(birth);
  if(result.status==='unavailable') return result;
  return {status:'calculated_candidate',calculationContract:ECLIPSE_CLASSIFICATION_CONTRACT,
    sourceScope:'limited_published_reference_subset',referenceCount:REFERENCES.length,matchToleranceSeconds:120,
    birthUtc:result.birthUtc,nearest:result.nearest,
    precedingOrAt:compare(result.precedingOrAt),following:compare(result.following)};
}
