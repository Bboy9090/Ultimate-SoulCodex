import test from "node:test";
import assert from "node:assert/strict";
import { assess, animalFor, items, paths, signs, stages, type Answer, type Answers } from "../shared/archetype-ascension.ts";
function fill(score: 0|1|2|3): Answers {
  return Object.fromEntries(items.map(q=>[q.id,q.reverse ? 3-score : score]));
}
test("all 12 paths have 36 unique named creatures and distinct practices",()=>{
  assert.equal(signs.length,12);
  const forms=Object.values(paths).flat();
  assert.equal(forms.length,36);
  assert.equal(new Set(forms.map(f=>f[0])).size,36);
  assert.equal(new Set(forms.map(f=>f[3])).size,36);
  assert.deepEqual(paths.Scorpio.map(f=>f[0]),["Scorpion","Eagle","Phoenix"]);
  assert.equal(new Set(items.map(q=>q.id)).size,21);
});
test("independent uniform-score anchors and reverse wording",()=>{
  for(const [score,stage] of [[0,"Survival"],[1,"Survival"],[2,"Awakening"],[3,"Embodiment"]] as const){
    const r=assess(fill(score));
    assert.equal(r.stage,stage);
    assert.ok(r.dimensions.every(d=>d.mean===score));
    for(const sign of signs) assert.equal(animalFor(sign,r),paths[sign][stages.indexOf(stage)]);
  }
  const straight=Object.fromEntries(items.map(q=>[q.id,3]));
  assert.notEqual(assess(straight).stage,"Embodiment");
});
test("partial, declined, malformed, and unknown sign fail closed",()=>{
  assert.equal(assess({}).status,"incomplete");
  const blank=Object.fromEntries(items.map(q=>[q.id,null]));
  assert.equal(assess(blank).status,"insufficient");
  assert.equal(animalFor("Virgo",assess(blank)),null);
  assert.equal(animalFor("unknown",assess(fill(3))),null);
  assert.equal(animalFor("__proto__",assess(fill(3))),null);
  for(const value of [-1,4,NaN,"3",undefined,true]) assert.throws(()=>assess({r1:value as Answer}));
  assert.throws(()=>assess({...fill(3),bogus:3}));
});
test("one missed context or dimension cannot be averaged away",()=>{
  const a=fill(3); for(const q of items.filter(q=>q.context==="Relationships")) a[q.id]=null;
  assert.equal(assess(a).status,"insufficient");
  const b=fill(3); for(const q of items.filter(q=>q.dimension==="Boundaries")) b[q.id]=null;
  assert.equal(assess(b).status,"insufficient");
});
test("strong differences in life areas abstain; no animal",()=>{
  const a=fill(3); for(const q of items.filter(q=>q.context==="Relationships")) a[q.id]=q.reverse?3:0;
  assert.equal(assess(a).status,"mixed");
  assert.equal(animalFor("Scorpio",assess(a)),null);
  const b=fill(3); for(const q of items.filter(q=>q.dimension==="Boundaries")) b[q.id]=q.reverse?3:0;
  assert.equal(assess(b).status,"mixed");
});
test("allowed missing opportunities do not turn into zeroes",()=>{
  const a=fill(3); a.r1=null; a.w2=null; a.s3=null;
  const r=assess(a); assert.equal(r.answered,18); assert.equal(r.stage,"Embodiment");
  assert.ok(r.dimensions.every(d=>d.mean===3));
});
test("sign has no effect on stage; repeat assessment can change",()=>{
  const first=assess(fill(1)), second=assess(fill(3));
  assert.equal(first.stage,"Survival"); assert.equal(second.stage,"Embodiment");
  assert.equal(animalFor("Capricorn",second)?.[0],"Earth Dragon");
  assert.equal(animalFor("Virgo",second)?.[0],"Kirin");
});
