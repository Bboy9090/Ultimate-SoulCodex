import {z} from "zod";
import {createGroupEnrollmentTransport,type GroupEnrollmentTransport} from "./soulCircleGroupEnrollmentCandidate";
import {parseGroupReadingSnapshot,type GroupReadingScope} from "./soulCircleGroupSynthesisCandidate";
import {identifyGroupRecipients,createGroupConsentTransport,type GroupManagementTransport} from "./soulCircleGroupConsentCandidate";
const uuid=z.string().uuid();
const item=z.object({id:uuid,kind:z.enum(["friends","partners","family"]),revision:z.number().int().positive(),myMemberRef:uuid}).strict();
const page=z.object({items:z.array(item).max(25),nextCursor:uuid.nullable()}).strict();
export type GroupListItem=z.infer<typeof item>;
export type GroupListPage=z.infer<typeof page>;
export function parseGroupListPage(raw:unknown,after:string|null):GroupListPage|null{
  const p=page.safeParse(raw);
  if(!p.success)return null;
  const rows=p.data.items;
  if(rows.some((r,i)=>(after!==null&&r.id<=after)||(i>0&&rows[i-1].id>=r.id))||new Set(rows.map(r=>r.myMemberRef)).size!==rows.length)return null;
  if(p.data.nextCursor!==null&&(rows.length!==25||p.data.nextCursor!==rows[24].id))return null;
  return p.data;
}
export function getGroupMemberOptions(raw:unknown,scope:GroupReadingScope){
  const v=parseGroupReadingSnapshot(raw,scope);
  if(!v)return null;
  // Only group-consented names; no pairwise/local name fallback for this explorer.
  return identifyGroupRecipients(v.audienceMembers,v.eligibleAudienceRefs,new Map()).map((m,i)=>({memberRef:m.memberRef,label:m.label??("Unidentified member "+(i+1))}));
}
export type GroupExplorerTransport={list:(after:string|null,signal:AbortSignal)=>Promise<unknown>;view:(id:string,signal:AbortSignal)=>Promise<unknown>;experience?:(id:string,signal:AbortSignal)=>Promise<unknown>;management?:GroupManagementTransport;enrollment?:GroupEnrollmentTransport};
export function createGroupExplorerTransport(basePath:string,send:typeof fetch=fetch):GroupExplorerTransport{
  if(!/^\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_-]+$/.test(basePath))throw new Error("Invalid candidate path");
  async function read(path:string,signal:AbortSignal){
    const response=await send(path,{method:"GET",credentials:"same-origin",cache:"no-store",redirect:"error",signal});
    if(response.status!==200)throw new Error("Group unavailable");
    return response.json();
  }
  return {
    management:createGroupConsentTransport(basePath,send),
    enrollment:createGroupEnrollmentTransport(basePath,send),
    list(after,signal){if(after!==null&&!uuid.safeParse(after).success)throw new Error("Invalid cursor");return read(basePath+(after?"?after="+encodeURIComponent(after):""),signal);},
    view(id,signal){if(!uuid.safeParse(id).success)throw new Error("Invalid group");return read(basePath+"/"+id,signal);},
    experience(id,signal){if(!uuid.safeParse(id).success)throw new Error("Invalid group");return read(basePath+"/"+id+"/experience",signal);}
  };
}
