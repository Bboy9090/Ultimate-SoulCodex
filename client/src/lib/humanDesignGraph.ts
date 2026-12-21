import { HD_CENTERS, HD_GATES, HD_CHANNELS } from "../../../packages/astrology/human-design-display-data";
import { humanDesignGateNumber, normalizeHumanDesignCenters } from "./humanDesignDisplay";

export const HD_BODIES=["sun","earth","moon","northNode","southNode","mercury","venus","mars","jupiter","saturn","uranus","neptune","pluto"] as const;
export const HD_SIDES=["conscious","unconscious"] as const;
export type ActivationSide=typeof HD_SIDES[number];
export type GraphActivation={side:ActivationSide;body:typeof HD_BODIES[number];gate:number;line:number};
const record=(v:unknown):Record<string,unknown>|null=>v&&typeof v==="object"&&!Array.isArray(v)?v as Record<string,unknown>:null;
const key=(a:number,b:number)=>[a,b].sort((x,y)=>x-y).join("-");
const gateMeta=(n:number)=>HD_GATES[n as keyof typeof HD_GATES];
export const GRAPH_CHANNELS=HD_CHANNELS.map(c=>({...c,key:key(c.gates[0],c.gates[1])}));
const canonicalKeys=new Set(GRAPH_CHANNELS.map(c=>c.key));
function storedChannelKey(v:unknown):string|null{
 if(typeof v==="string"){
  const m=/^(\d{1,2})\s*[-/]\s*(\d{1,2})(?:\s+[^\d].*)?$/.exec(v.trim());
  return m?key(Number(m[1]),Number(m[2])):null;
 }
 const row=record(v);
 if(!row||!Array.isArray(row.gates)||row.gates.length!==2)return null;
 const [a,b]=Array.from(row.gates,g=>typeof g==="number"&&Number.isInteger(g)&&g>=1&&g<=64?g:null);
 return a===null||b===null?null:key(a,b);
}
export function buildHumanDesignGraph(data:Record<string,unknown>){
 const activations:GraphActivation[]=[];
 const source=record(data.activations);
 let complete=true;
 for(const side of HD_SIDES){
  const rows=record(source?.[side]);
  if(!rows||Object.keys(rows).length!==HD_BODIES.length)complete=false;
  for(const body of HD_BODIES){
   const row=record(rows?.[body]);
   const gate=row?.gate,line=row?.line;
   if(typeof gate!=="number"||!Number.isInteger(gate)||gate<1||gate>64||typeof line!=="number"||!Number.isInteger(line)||line<1||line>6){complete=false;continue;}
   activations.push({side,body,gate,line});
  }
 }
 const gates=new Set(activations.map(a=>a.gate));
 const stored=Array.isArray(data.activatedGates)?Array.from(data.activatedGates,humanDesignGateNumber):[];
 const gateAgreement=Array.isArray(data.activatedGates)&&stored.every(g=>g!==null)&&new Set(stored).size===stored.length&&stored.length===gates.size&&stored.every(g=>g!==null&&gates.has(g));
 const expected=GRAPH_CHANNELS.filter(c=>c.gates.every(g=>gates.has(g)));
 const expectedKeys=new Set(expected.map(c=>c.key));
 const storedKeys=new Set<string>();
 const seen=new Set<string>();
 let channelAgreement=Array.isArray(data.channels);
 if(Array.isArray(data.channels))for(const row of data.channels){
  const k=storedChannelKey(row),obj=record(row);
  if(!k||!canonicalKeys.has(k)||seen.has(k)||(obj&&obj.defined!==undefined&&typeof obj.defined!=="boolean")){channelAgreement=false;continue;}
  seen.add(k);
  if(obj?.defined!==false)storedKeys.add(k);
 }
 channelAgreement=channelAgreement&&expectedKeys.size===storedKeys.size&&[...storedKeys].every(k=>expectedKeys.has(k));
 const expectedCenters=new Set(expected.flatMap(c=>c.connects));
 const normalized=normalizeHumanDesignCenters(data.centers);
 const centerAgreement=normalized.defined.length+normalized.undefined.length===9&&normalized.defined.every(c=>expectedCenters.has(c))&&normalized.undefined.every(c=>!expectedCenters.has(c));
 const coherent=complete&&gateAgreement&&channelAgreement&&centerAgreement;
 return {
  coherent,checks:{completeActivations:complete,gateAgreement,channelAgreement,centerAgreement},
  activations:coherent?activations:[],
  gates:Array.from({length:64},(_,i)=>{const gate=i+1;return {gate,...gateMeta(gate),conscious:coherent&&activations.some(a=>a.gate===gate&&a.side==="conscious"),unconscious:coherent&&activations.some(a=>a.gate===gate&&a.side==="unconscious")};}),
  channels:GRAPH_CHANNELS.map(c=>({...c,defined:coherent&&expectedKeys.has(c.key)})),
  centers:Object.keys(HD_CENTERS).map(name=>({name,state:!coherent?"unresolved" as const:expectedCenters.has(name)?"defined" as const:[...gates].some(g=>gateMeta(g).center===name)?"undefined" as const:"completely open" as const})),
 };
}
