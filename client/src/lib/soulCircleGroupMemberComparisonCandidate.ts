import {calcLifePath} from "@soulcodex/core";
import {tierAllowsCapability,type SoulCodexTier} from "../../../shared/product-access";
import {circleViewerPlacements} from "./soulCircleClient";
import {compareFriendCharts,circleRelationshipStory,type SharedChartPlacement,type CircleRelationshipMode} from "./friendChartCompatibility";
import {parseGroupReadingSnapshot,type GroupReadingScope} from "./soulCircleGroupSynthesisCandidate";

/** Host must bind this local profile to the currently authenticated account.
 * The scope check prevents accidental reuse across accounts; it does not itself authenticate a profile.
 */
export type GroupViewerContext={accountScope:string;astrology:unknown;birthDate?:string;tier:SoulCodexTier};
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
   const mine=circleViewerPlacements(viewer.astrology);
   for(const key of keys){
     const own=mine.filter(p=>p.key===key),other=theirs.find(p=>p.key===key);
     if(own.length!==1||!other)continue;
     // No houses or fabricated aspects are used for this sign-only interpretation.
     const result=compareFriendCharts([{key,sign:own[0].sign}],[other]);
     const story=circleRelationshipStory(result.friendshipMatches,mode);
     if(story)themes.push({...story.basis[0],connection:story.connection,friction:story.friction,action:story.action});
   }
   const own=lifePath(viewer.birthDate);
   if(own!==undefined&&fields.lifePath!==undefined){
     const same=own===fields.lifePath;
     themes.push({key:"lifePath",label:"Personal priorities",yours:String(own),theirs:String(fields.lifePath),
       connection:same?"The same calculated numerology value offers a shared symbolic starting point. Ask which goals actually matter to each of you.":"Different calculated numerology values offer a starting point for discussing your different priorities, not a measure of your bond.",
       friction:"Do not infer another person's ambition, values or obligations from a number. Ask about their actual circumstances.",
       action:mode==="family"?"Name one personal goal and one boundary you would like your family to respect.":mode==="romantic"?"Discuss one individual goal each and one way to support it without assuming a commitment.":"Ask what kind of encouragement would be welcome for one goal each."});
   }
 }
 const admitted=tierAllowsCapability(viewer.tier,"interpretation_depth")?themes:themes.slice(0,1);
 return {status:admitted.length?"available" as const:"insufficient" as const,mode,themes:admitted,hasMore:admitted.length<themes.length};
}
