import { z } from "zod";

export const groupConsentFields=["displayName","sunSign","moonSign","risingSign","lifePath","comparisonChart"] as const;
export type GroupConsentField=typeof groupConsentFields[number];
const field=z.enum(groupConsentFields);
const uuid=z.string().uuid();
const sign=z.enum(["Aries","Taurus","Gemini","Cancer","Leo","Virgo","Libra","Scorpio","Sagittarius","Capricorn","Aquarius","Pisces"]);
const placement=z.object({key:z.enum(["sun","moon","mercury","venus","mars","jupiter","saturn","uranus","neptune","pluto","northNode","southNode","chiron"]),sign,house:z.number().int().min(1).max(12)}).strict();
const projected=z.object({displayName:z.string().trim().min(1).max(80).optional(),sunSign:sign.optional(),moonSign:sign.optional(),risingSign:sign.optional(),lifePath:z.number().int().refine(n=>(n>=1&&n<=9)||[11,22,33].includes(n)).optional(),comparisonChart:z.array(placement).min(1).max(13).refine(a=>new Set(a.map(p=>p.key)).size===a.length).optional()}).strict();
const previewSchema=z.object({revision:z.number().int().positive(),audienceRefs:z.array(uuid),fields:projected,unavailableFields:z.array(field),previewToken:z.string().regex(/^[A-Za-z0-9_-]{32,96}$/).nullable()}).strict();
export type GroupConsentPreview=z.infer<typeof previewSchema>;
export type GroupRecipient={memberRef:string;friendshipId?:string;displayName?:string};
export type IdentifiedRecipient={memberRef:string;label:string|null};
export type GroupConsentRequest={revision:number;audienceRefs:string[];selection:{fields:GroupConsentField[];displayName?:string}};

const clean=(v:unknown)=>typeof v==="string"&&v.trim().length>0&&v.trim().length<=80?v.trim():null;
const normalized=(v:string)=>v.normalize("NFKC").toLocaleLowerCase("en-US");
export function identifyGroupRecipients(members:readonly GroupRecipient[], eligibleRefs:readonly string[], friendLabels:ReadonlyMap<string,string>):IdentifiedRecipient[]{
  if(members.length>11||new Set(members.map(m=>m.memberRef)).size!==members.length||new Set(eligibleRefs).size!==eligibleRefs.length||members.length!==eligibleRefs.length||members.some(m=>!uuid.safeParse(m.memberRef).success||!eligibleRefs.includes(m.memberRef)))return [];
  const rows=members.map(m=>{
    const candidate=clean(m.displayName)??(m.friendshipId?clean(friendLabels.get(m.friendshipId)):null);
    return {memberRef:m.memberRef,label:candidate&&normalized(candidate)!=="soul circle friend"?candidate:null};
  });
  // Ambiguous names cannot be used to consent to a specific recipient.
  return rows.map(m=>({...m,label:m.label&&rows.filter(x=>x.label&&normalized(x.label)===normalized(m.label!)).length===1?m.label:null}));
}
export function buildGroupConsentRequest(revision:number,recipients:readonly IdentifiedRecipient[],selectedRefs:readonly string[],selectedFields:readonly GroupConsentField[],displayName:string):GroupConsentRequest|null{
  if(!Number.isSafeInteger(revision)||revision<1||revision>2147483647||selectedRefs.length<1||selectedRefs.length>11||new Set(selectedRefs).size!==selectedRefs.length||selectedRefs.some(ref=>!uuid.safeParse(ref).success||!recipients.some(m=>m.memberRef===ref&&m.label)))return null;
  if(selectedFields.length<1||new Set(selectedFields).size!==selectedFields.length||selectedFields.some(f=>!field.safeParse(f).success))return null;
  const name=clean(displayName);
  if(selectedFields.includes("displayName")&&!name)return null;
  return {revision,audienceRefs:[...selectedRefs].sort(),selection:{fields:groupConsentFields.filter(f=>selectedFields.includes(f)),...(selectedFields.includes("displayName")?{displayName:name!}:{})}};
}
export function acceptGroupConsentPreview(request:GroupConsentRequest,raw:unknown):GroupConsentPreview|null{
  const result=previewSchema.safeParse(raw);
  if(!result.success)return null;
  const p=result.data;
  if(p.revision!==request.revision||p.audienceRefs.length!==request.audienceRefs.length||new Set(p.audienceRefs).size!==p.audienceRefs.length||p.audienceRefs.some(ref=>!request.audienceRefs.includes(ref)))return null;
  const keys=[...Object.keys(p.fields),...p.unavailableFields];
  if(keys.length!==request.selection.fields.length||new Set(keys).size!==keys.length||keys.some(k=>!request.selection.fields.includes(k as GroupConsentField)))return null;
  if(p.fields.displayName!==undefined&&p.fields.displayName!==request.selection.displayName)return null;
  if((p.unavailableFields.length===0)!==(p.previewToken!==null))return null;
  return p;
}
export function canConfirmGroupConsent(request:GroupConsentRequest|null,preview:{request:GroupConsentRequest;result:GroupConsentPreview}|null):boolean{
  return !!request&&!!preview&&JSON.stringify(request)===JSON.stringify(preview.request)&&preview.result.previewToken!==null&&preview.result.unavailableFields.length===0&&Object.keys(preview.result.fields).length>0;
}

export type GroupConsentTransport={
  preview:(groupId:string,request:GroupConsentRequest,signal:AbortSignal)=>Promise<unknown>;
  share:(groupId:string,request:GroupConsentRequest,previewToken:string,signal:AbortSignal)=>Promise<void>;
};
export type GroupManagementTransport=GroupConsentTransport&{
  revoke:(groupId:string,signal:AbortSignal)=>Promise<void>;
  leave:(groupId:string,signal:AbortSignal)=>Promise<void>;
};
// No implicit production URL. Only a caller explicitly mounting the candidate can supply its path.
export function createGroupConsentTransport(basePath:string,send:typeof fetch=fetch):GroupManagementTransport{
  if(!/^\/(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+$/.test(basePath))throw new Error("Invalid candidate path");
  const call=async(id:string,suffix:string,method:string,body:unknown,signal:AbortSignal)=>{
    if(!uuid.safeParse(id).success)throw new Error("Invalid group");
    return send(basePath+"/"+id+suffix,{method,credentials:"same-origin",cache:"no-store",redirect:"error",headers:{"Content-Type":"application/json"},body:JSON.stringify(body),signal});
  };
  return {
    async preview(id,body,signal){const response=await call(id,"/share-preview","POST",body,signal);if(response.status!==200)throw new Error("Group preview unavailable");return response.json();},
    async share(id,body,previewToken,signal){if(!/^[A-Za-z0-9_-]{32,96}$/.test(previewToken))throw new Error("Invalid preview token");const response=await call(id,"/share","PUT",{...body,previewToken},signal);if(response.status!==204)throw new Error("Group consent not confirmed");},
    async revoke(id,signal){const response=await call(id,"/revoke","POST",{},signal);if(response.status!==204)throw new Error("Revocation not confirmed");},
    async leave(id,signal){const response=await call(id,"/leave","POST",{},signal);if(response.status!==204)throw new Error("Leave not confirmed");}
  };
}

export { projected as groupProjectedFieldsSchema };
