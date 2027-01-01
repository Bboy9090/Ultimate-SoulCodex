import assert from 'node:assert/strict';
import test from 'node:test';
import {calculateEclipseClassificationCandidate as classify} from '../packages/astrology/birth-moment-eclipse-classification-candidate';
import {calculateEclipsePeakCandidate} from '../packages/astrology/birth-moment-eclipse-candidate';
import {calculateLunarEclipseContactsCandidate} from '../packages/astrology/birth-moment-lunar-eclipse-contacts-candidate';
function around(utc:string,offsetHours:number){
  const date=new Date(Date.parse(utc)+offsetHours*3_600_000);
  const r=classify(date), original=calculateEclipsePeakCandidate(date);
  if(r.status!=='calculated_candidate'||original.status!=='calculated_candidate') throw new Error('candidate unavailable');
  const which=offsetHours<0?'following':'precedingOrAt';
  assert.deepEqual(r[which].modelPeak,original[which]);
  assert.equal(r.referenceCount,5);
  assert.equal(r.sourceScope,'limited_published_reference_subset');
  return r[which];
}
for(const [utc,family,kind] of [
  ['1987-10-07T04:01:34.600Z','lunar','penumbral'],
  ['1992-01-04T23:04:38.700Z','solar','annular'],
  ['1992-06-15T04:56:58.000Z','lunar','partial'],
] as const) test('published reference agrees: '+utc,()=>{
  for(const offset of [-1,1]){
    const p=around(utc,offset);
    assert.equal(p.modelPeak.family,family);
    assert.equal(p.modelPeak.peakKind,kind);
    if(p.comparison.status!=='compared_candidate') throw new Error('reference unavailable');
    assert.equal(p.comparison.reference.kind,kind);
    assert.equal(p.comparison.reference.referencePeakUtc,utc);
    assert.equal(p.comparison.relation,'matching_kind');
    assert.ok(p.comparison.absolutePeakDifferenceSeconds<120);
    assert.equal(p.comparison.referenceClassificationEligible,true);
  }
});
test('grazing 1988 lunar event exposes NASA/engine disagreement and withholds definitive label',()=>{
  for(const offset of [-1,1]){
    const p=around('1988-03-03T16:12:45Z',offset);
    assert.equal(p.modelPeak.peakKind,'partial');
    if(p.comparison.status!=='compared_candidate') throw new Error('reference unavailable');
    assert.equal(p.comparison.reference.kind,'penumbral');
    assert.equal(p.comparison.relation,'classification_disagreement');
    assert.equal(p.comparison.referenceClassificationEligible,false);
    assert.ok(p.comparison.absolutePeakDifferenceSeconds<2);
  }
  const lunar=calculateLunarEclipseContactsCandidate(new Date('1988-03-03T16:12:45Z'));
  if(lunar.status!=='calculated_candidate') throw new Error('model contacts unavailable');
  assert.ok(lunar.phases.partial);
  assert.ok(lunar.umbralObscurationFractionAtMaximum>0 && lunar.umbralObscurationFractionAtMaximum<0.001);
  // Engine receipt is not overwritten by the external classification.
});
test('solar hybrid retains distinct catalog scope and raw engine peak type',()=>{
  const p=around('2023-04-20T04:16:44.800Z',1);
  assert.equal(p.modelPeak.peakKind,'total');
  if(p.comparison.status!=='compared_candidate') throw new Error('reference unavailable');
  assert.equal(p.comparison.reference.kind,'hybrid');
  assert.equal(p.comparison.reference.scope,'whole_solar_path');
  assert.equal(p.comparison.relation,'different_scope_hybrid');
  assert.equal(p.comparison.referenceClassificationEligible,true);
});
test('uncovered event is not declared absent, classified by catalog, or silently substituted',()=>{
  const p=around('2024-04-08T18:17:20Z',1);
  assert.equal(p.modelPeak.peakKind,'total');
  assert.deepEqual(p.comparison,{status:'unavailable',reason:'event_not_in_reference_subset'});
  assert.deepEqual(classify(new Date(NaN)),{status:'unavailable',reason:'invalid_instant'});
});
test('subsequent calls are unaffected by callers editing returned reference',()=>{
  const p=around('1987-10-07T04:01:34.600Z',1);
  if(p.comparison.status!=='compared_candidate') throw new Error('reference unavailable');
  p.comparison.reference.sourceUrl='invalid';
  const next=around('1987-10-07T04:01:34.600Z',1);
  if(next.comparison.status!=='compared_candidate') throw new Error('reference unavailable');
  assert.match(next.comparison.reference.sourceUrl,/^https:\/\/eclipse\.gsfc\.nasa\.gov\//);
});
