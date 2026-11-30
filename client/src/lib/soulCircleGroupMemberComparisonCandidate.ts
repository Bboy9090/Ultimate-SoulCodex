import {calcLifePath} from "@soulcodex/core";
import {z} from "zod";
import {groupProjectedFieldsSchema} from "./soulCircleGroupConsentCandidate";
import {tierAllowsCapability,type SoulCodexTier} from "../../../shared/product-access";
import {circleViewerPlacements} from "./soulCircleClient";
import {compareFriendCharts,circleRelationshipStory,type SharedChartPlacement,type CircleRelationshipMode} from "./friendChartCompatibility";
import {parseGroupReadingSnapshot,type GroupReadingScope} from "./soulCircleGroupSynthesisCandidate";

/** Host must bind this local profile to the currently authenticated account.
 * The scope check prevents accidental reuse across accounts; it does not itself authenticate a profile.
 */
const viewerFieldsSchema=groupProjectedFieldsSchema.pick({moonSign:true,comparisonChart:true,lifePath:true}).strict();
type ViewerFields=z.infer<typeof viewerFieldsSchema>;
export type GroupViewerContext={accountScope:string;astrology:unknown;birthDate?:string;tier:SoulCodexTier;ownedFields?:ViewerFields};
const envelope=z.object({accountScope:z.string().min(1).max(128),snapshot:z.unknown(),viewerFields:viewerFieldsSchema.nullable(),tier:z.enum(["free","plus"])}).strict();
export function parseGroupExperience(raw:unknown,scope:GroupReadingScope,accountScope:string){
 const parsed=envelope.safeParse(raw);
 if(!parsed.success||parsed.data.accountScope!==accountScope)return null;
 const snapshot=parseGroupReadingSnapshot(parsed.data.snapshot,scope);
 if(!snapshot)return null;
 const viewer:GroupViewerContext|null=parsed.data.viewerFields===null?null:{accountScope,astrology:null,tier:parsed.data.tier,ownedFields:parsed.data.viewerFields};
 return {snapshot,viewer};
}
export type MemberConnectionTheme={key:string;label:string;yours:string;theirs:string;connection:string;friction:string;action:string};
const keys=["moon","mercury","venus","jupiter"] as const;
function lifePath(date:unknown){
 if(typeof date!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(date))return undefined;
 const ms=Date.parse(date+"T00:00:00Z");
 if(!Number.isFinite(ms)||new Date(ms).toISOString().slice(0,10)!==date)return undefined;
 try{const n=calcLifePath(date);return Number.isInteger(n)&&((n>=1&&n<=9)||[11,22,33].includes(n))?n:undefined;}catch{return undefined;}
}
export function buildGroupMemberComparison(raw:unknown,scope:GroupReadingScope,memberRef:string,accountScope:string|null,viewer:GroupViewerContext|null){
 if(!accountScope||!viewer||viewer.accountScope!==accountScope||!["free","plus"].includes(viewer.tier))return null;
 const v=parseGroupReadingSnapshot(raw,scope);
 if(!v||!v.eligibleAudienceRefs.includes(memberRef))return null;
 const fields=v.shares.find(s=>s.memberRef===memberRef)?.fields;
 const mode:CircleRelationshipMode=v.kind==="partners"?"romantic":v.kind==="family"?"family":"friendship";
 const themes:MemberConnectionTheme[]=[];
 if(fields){
   const theirs:SharedChartPlacement[]=keys.flatMap(key=>{
     const direct=key==="moon"?fields.moonSign:undefined;
     const chart=fields.comparisonChart?.find(p=>p.key===key)?.sign;
     if(direct&&chart&&direct!==chart)return [];
     const sign=direct??chart;
     return sign?[{key,sign}]:[];
   });
   const mine:SharedChartPlacement[]=viewer.ownedFields?keys.flatMap(key=>{
     const direct=key==="moon"?viewer.ownedFields?.moonSign:undefined;
     const chart=viewer.ownedFields?.comparisonChart?.find(p=>p.key===key)?.sign;
     if(direct&&chart&&direct!==chart)return [];
     const sign=direct??chart;
     return sign?[{key,sign}]:[];
   }):circleViewerPlacements(viewer.astrology);
   for(const key of keys){
     const own=mine.filter(p=>p.key===key),other=theirs.find(p=>p.key===key);
     if(own.length!==1||!other)continue;
     // No houses or fabricated aspects are used for this sign-only interpretation.
     const result=compareFriendCharts([{key,sign:own[0].sign}],[other]);
     const story=circleRelationshipStory(result.friendshipMatches,mode);
     if(story)themes.push({...story.basis[0],connection:story.connection,friction:story.friction,action:story.action});
   }
   const own=viewer.ownedFields?viewer.ownedFields.lifePath:lifePath(viewer.birthDate);
   if(own!==undefined&&fields.lifePath!==undefined){
     const same=own===fields.lifePath;
     themes.push({key:"lifePath",label:"Personal priorities",yours:String(own),theirs:String(fields.lifePath),
       connection:same?"The same calculated numerology value offers a shared symbolic starting point. Ask which goals actually matter to each of you.":"Different calculated numerology values offer a starting point for discussing your different priorities, not a measure of your bond.",
       friction:"Do not infer another person's ambition, values or obligations from a number. Ask about their actual circumstances.",
       action:mode==="family"?"Name one personal goal and one boundary you would like your family to respect.":mode==="romantic"?"Discuss one individual goal each and one way to support it without assuming a commitment.":"Ask what kind of encouragement would be welcome for one goal each."});
   }
 }
 const admitted=tierAllowsCapability(viewer.tier,"interpretation_depth")?themes:themes.slice(0,1);
 return {status:admitted.length?"available" as const:"insufficient" as const,mode,inputSource:viewer.ownedFields?"account" as const:"local" as const,themes:admitted,hasMore:admitted.length<themes.length};
}
