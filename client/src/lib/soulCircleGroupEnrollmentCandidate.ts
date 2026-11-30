import {z} from "zod";
const uuid=z.string().uuid(),kind=z.enum(["friends","partners","family"]),token=z.string().regex(/^[A-Za-z0-9_-]{32,96}$/);
const membership=z.object({id:uuid,memberRef:uuid,revision:z.number().int().positive()}).strict();
const invitation=z.object({groupId:uuid,token,expiresAt:z.string().datetime()}).strict();
const options=z.object({accountScope:z.string().min(1).max(128),groupId:uuid,options:z.array(z.object({friendshipId:z.string().min(1).max(128),label:z.string().trim().min(1).max(80)}).strict()).max(100)}).strict();
export type GroupKind=z.infer<typeof kind>;
export type InviteOptions=z.infer<typeof options>["options"];
export function parseInviteOptions(raw:unknown,accountScope:string,groupId:string):InviteOptions|null{
 const p=options.safeParse(raw);
 if(!p.success||p.data.accountScope!==accountScope||p.data.groupId!==groupId)return null;
 const rows=p.data.options,labels=rows.map(x=>x.label.normalize("NFKC").toLocaleLowerCase("en-US"));
 if(new Set(rows.map(x=>x.friendshipId)).size!==rows.length||new Set(labels).size!==rows.length||labels.includes("soul circle friend"))return null;
 return rows;
}
export function parseGroupInvitationCode(raw:string){
 const parts=raw.trim().split(".");
 if(parts.length!==2||!uuid.safeParse(parts[0]).success||!token.safeParse(parts[1]).success)return null;
 return {groupId:parts[0],token:parts[1]};
}
export type GroupEnrollmentTransport={
 create:(kind:GroupKind,signal:AbortSignal)=>Promise<z.infer<typeof membership>>;
 accept:(code:string,signal:AbortSignal)=>Promise<z.infer<typeof membership>>;
 options:(groupId:string,signal:AbortSignal)=>Promise<unknown>;
 invite:(groupId:string,friendshipId:string,signal:AbortSignal)=>Promise<z.infer<typeof invitation>>;
 cancel:(code:string,signal:AbortSignal)=>Promise<void>;
};
export function createGroupEnrollmentTransport(base:string,send:typeof fetch):GroupEnrollmentTransport{
 if(!/^\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_-]+$/.test(base))throw Error("Invalid candidate path");
 const call=async(path:string,method:string,signal:AbortSignal,body:unknown,status:number)=>{
  const r=await send(base+path,{method,credentials:"same-origin",cache:"no-store",redirect:"error",signal,...(body===undefined?{}:{headers:{"Content-Type":"application/json"},body:JSON.stringify(body)})});
  if(r.status!==status)throw Error("Operation unavailable");
  return status===204?null:r.json();
 };
 return {
  async create(value,signal){const result=membership.parse(await call("","POST",signal,{kind:kind.parse(value)},201));if(result.revision!==1)throw Error("Invalid creation receipt");return result;},
  async accept(code,signal){const p=parseGroupInvitationCode(code);if(!p)throw Error("Invalid invitation");const result=membership.parse(await call("/"+p.groupId+"/accept","POST",signal,{token:p.token},200));if(result.id!==p.groupId)throw Error("Invalid membership receipt");return result;},
  options(id,signal){return call("/"+uuid.parse(id)+"/invite-options","GET",signal,undefined,200);},
  async invite(id,friendshipId,signal){const result=invitation.parse(await call("/"+uuid.parse(id)+"/invite","POST",signal,{friendshipId:z.string().min(1).max(128).parse(friendshipId)},201));if(result.groupId!==id||Date.parse(result.expiresAt)<=Date.now())throw Error("Invalid invitation receipt");return result;},
  async cancel(code,signal){const p=parseGroupInvitationCode(code);if(!p)throw Error("Invalid invitation");await call("/"+p.groupId+"/cancel-invite","POST",signal,{token:p.token},204);}
 };
}
