import { z } from "zod";
import { groupProjectedFieldsSchema } from "./soulCircleGroupConsentCandidate";

const uuid=z.string().uuid();
const snapshot=z.object({
  id:uuid,kind:z.enum(["friends","partners","family"]),revision:z.number().int().positive(),
  myMemberRef:uuid,eligibleAudienceRefs:z.array(uuid).max(11),
  audienceMembers:z.array(z.object({memberRef:uuid,friendshipId:z.string().min(1).max(128).optional(),displayName:z.string().min(1).max(80).optional()}).strict()).max(11),
  shares:z.array(z.object({memberRef:uuid,fields:groupProjectedFieldsSchema}).strict()).max(11)
}).strict();
export type GroupReadingScope={groupId:string;myMemberRef:string;revision:number};
type Fields=z.infer<typeof groupProjectedFieldsSchema>;
type Sign=NonNullable<Fields["sunSign"]>;
type Element="fire"|"earth"|"air"|"water";
const elements:Record<Sign,Element>={Aries:"fire",Leo:"fire",Sagittarius:"fire",Taurus:"earth",Virgo:"earth",Capricorn:"earth",Gemini:"air",Libra:"air",Aquarius:"air",Cancer:"water",Scorpio:"water",Pisces:"water"};
const signOrder=["Aries","Taurus","Gemini","Cancer","Leo","Virgo","Libra","Scorpio","Sagittarius","Capricorn","Aquarius","Pisces"] as const;
const styles:Record<Element,string>={fire:"acting or expressing a view quickly",earth:"grounding a decision in practical details",air:"talking through possibilities",water:"checking the emotional impact"};
type Dimension="sun"|"moon"|"rising"|"mercury"|"venus"|"mars"|"lifePath";
const themes:Record<Dimension,{label:string;question:string;practice:string}> = {
  sun:{label:"Shared priorities",question:"What matters most to each person in this circle?",practice:"Name one common goal before deciding how to reach it."},
  moon:{label:"Emotional rhythm",question:"When tension rises, what helps each person feel heard?",practice:"Ask whether each person wants listening, space or practical help before responding."},
  rising:{label:"Social approach",question:"How does each person prefer to enter a new situation?",practice:"Agree on how to welcome quieter voices without forcing participation."},
  mercury:{label:"Communication",question:"Does each person prefer a direct answer, examples or time to think?",practice:"Repeat back the other person's meaning before answering; correct misunderstandings together."},
  venus:{label:"Care and values",question:"What makes support feel meaningful to each person?",practice:"Ask for one specific way to show appreciation rather than guessing."},
  mars:{label:"Disagreement and action",question:"How should the circle handle different priorities under pressure?",practice:"Agree on a pause signal and a time to return to the discussion."},
  lifePath:{label:"Life priorities reflection",question:"What does progress mean to each person right now?",practice:"Share one personal goal and one practical way others can support it."}
};
function admittedSign(fields:Fields,key:Exclude<Dimension,"lifePath">):Sign|undefined{
  const direct=key==="sun"?fields.sunSign:key==="moon"?fields.moonSign:key==="rising"?fields.risingSign:undefined;
  const placement=fields.comparisonChart?.find(p=>p.key===key)?.sign;
  if(direct&&placement&&direct!==placement)return undefined;
  return direct??placement;
}
export type GroupTheme={dimension:Dimension;label:string;contributors:number;evidence:{value:string;count:number}[];pattern:"same sign"|"same element"|"mixed elements"|"same life path"|"different life paths";reflection:string;question:string;practice:string};
export type GroupReading={status:"available"|"insufficient";themes:GroupTheme[];contributors:number};
/** A private view of the viewer's authorized data, not mutual consent or a full-group verdict.
 * Host must fetch a fresh authenticated snapshot and discard it on scope change/offline.
 * No profile, name, user ID, cache, network request, or entitlement mutation in this engine.
 */
export function parseGroupReadingSnapshot(raw:unknown,scope:GroupReadingScope){
  const parsed=snapshot.safeParse(raw);
  if(!parsed.success)return null;
  const v=parsed.data;
  if(v.id!==scope.groupId||v.myMemberRef!==scope.myMemberRef||v.revision!==scope.revision)return null;
  const allowed=new Set(v.eligibleAudienceRefs),members=new Set(v.audienceMembers.map(m=>m.memberRef)),shared=new Set(v.shares.map(m=>m.memberRef));
  if(allowed.size!==v.eligibleAudienceRefs.length||members.size!==v.audienceMembers.length||members.size!==allowed.size||shared.size!==v.shares.length||allowed.has(v.myMemberRef)||[...members].some(id=>!allowed.has(id))||[...shared].some(id=>!allowed.has(id)))return null;
  // The only group-sourced name must match the viewer's authorized projection.
  if(v.audienceMembers.some(m=>m.displayName!==v.shares.find(s=>s.memberRef===m.memberRef)?.fields.displayName))return null;
  return v;
}
export function buildGroupReadingCandidate(raw:unknown,scope:GroupReadingScope):GroupReading|null{
  const v=parseGroupReadingSnapshot(raw,scope);
  if(!v)return null;
  const output:GroupTheme[]=[],used=new Set<string>();
  for(const dimension of Object.keys(themes) as Dimension[]){
    const values=v.shares.flatMap(row=>{
      const value=dimension==="lifePath"?row.fields.lifePath:admittedSign(row.fields,dimension);
      return value===undefined?[]:[{memberRef:row.memberRef,value}];
    });
    if(values.length<2)continue;
    values.forEach(v=>used.add(v.memberRef));
    const counts=new Map<string,number>();
    for(const {value} of values){const k=String(value);counts.set(k,(counts.get(k)??0)+1);}
    const evidence=[...counts].sort(([a],[b])=>dimension==="lifePath"?Number(a)-Number(b):signOrder.indexOf(a as Sign)-signOrder.indexOf(b as Sign)).map(([value,count])=>({value,count}));
    let pattern:GroupTheme["pattern"],reflection:string;
    if(dimension==="lifePath"){
      pattern=counts.size===1?"same life path":"different life paths";
      reflection=counts.size===1?"The shared numerology value offers a common symbolic starting point. Do not assume the same goals or experiences.":"Different numerology values can open a discussion about personal priorities; they do not establish compatibility.";
    }else{
      const groupElements=[...new Set(values.map(x=>elements[x.value as Sign]))].sort() as Element[];
      pattern=counts.size===1?"same sign":groupElements.length===1?"same element":"mixed elements";
      const approaches=groupElements.map(e=>styles[e]).join("; ");
      reflection=pattern==="mixed elements"?("The admitted signs suggest contrasting symbolic approaches: "+approaches+". Ask which approaches actually fit before drawing conclusions."):("The admitted signs share a symbolic approach to "+approaches+". Similar symbolism is not evidence that people react identically.");
    }
    output.push({dimension,...themes[dimension],contributors:values.length,evidence,pattern,reflection});
  }
  return {status:output.length?"available":"insufficient",themes:output,contributors:used.size};
}

export function buildPrivateMemberReflection(raw:unknown,scope:GroupReadingScope,memberRef:string){
  const v=parseGroupReadingSnapshot(raw,scope);
  if(!v||!v.eligibleAudienceRefs.includes(memberRef))return null;
  const fields=v.shares.find(s=>s.memberRef===memberRef)?.fields;
  const reflections=fields?(Object.keys(themes) as Dimension[]).flatMap(dimension=>{
    const value=dimension==="lifePath"?fields.lifePath:admittedSign(fields,dimension);
    if(value===undefined)return [];
    const reflection=dimension==="lifePath"?"This numerology value is a symbolic conversation starter, not a verdict on their goals.":("This sign is symbolically associated with "+styles[elements[value as Sign]]+". Ask whether that fits their lived experience.");
    return [{dimension,label:themes[dimension].label,value:String(value),reflection,question:themes[dimension].question,practice:themes[dimension].practice}];
  }):[];
  return {status:reflections.length?"available" as const:"insufficient" as const,reflections};
}
