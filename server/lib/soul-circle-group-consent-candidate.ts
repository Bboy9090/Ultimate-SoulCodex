import type { Profile } from "@shared/schema";
import type { PublicShareField, PublicShareSelection, PublicProfileProjection } from "./public-profile-projection";
import { parseStoredSelection, projectSharedChart, SOUL_CIRCLE_SHARE_TTL_MS } from "./soul-circle";

/** Isolated server-side consent policy candidate. No route or persistence implementation.
 * The snapshot must come from a trusted transactional store, never a client body.
 * Membership changes must increment revision atomically; no old pairwise grant is accepted.
 */
export type GroupMembership = { userId: string; memberRef: string; status: "active" | "invited" | "left" };
export type GroupGrant = {
  groupId: string; revision: number; subjectId: string; audienceIds: string[];
  selection: unknown; issuedAt: Date; expiresAt: Date; revokedAt: Date | null;
};
export type GroupSnapshot = {
  id: string; revision: number; status: "active" | "closed";
  members: GroupMembership[]; grants: GroupGrant[]; blocks: { blockerId: string; blockedId: string }[];
};
const GROUP_FIELDS = new Set<PublicShareField>(["displayName","sunSign","moonSign","risingSign","lifePath","comparisonChart"]);
export function parseGroupSelection(value:unknown):PublicShareSelection|null {
  const selection=parseStoredSelection(value);
  if(!selection||new Set(selection.fields).size!==selection.fields.length||selection.fields.some(field=>!GROUP_FIELDS.has(field)))return null;
  return {fields:selection.fields,...(selection.fields.includes("displayName")?{displayName:selection.displayName}:{})};
}
const idOk=(s:unknown):s is string=>typeof s==="string"&&s.length>0&&s.length<=128&&s.trim()===s;
const time=(date:unknown)=>date instanceof Date?date.getTime():NaN;
type AuthorizedShare={subjectId:string;memberRef:string;selection:PublicShareSelection};
export function authorizeGroupViewCandidate(snapshot:GroupSnapshot, viewerId:string, now:Date):AuthorizedShare[]|null {
  const at=time(now);
  if(!snapshot||snapshot.status!=="active"||!idOk(snapshot.id)||!idOk(viewerId)||!Number.isFinite(at)||!Number.isSafeInteger(snapshot.revision)||snapshot.revision<1||!Array.isArray(snapshot.members)||!Array.isArray(snapshot.grants)||!Array.isArray(snapshot.blocks))return null;
  if(snapshot.members.some(m=>!m||!idOk(m.userId)||!idOk(m.memberRef)||!["active","invited","left"].includes(m.status)))return null;
  if(new Set(snapshot.members.map(m=>m.userId)).size!==snapshot.members.length||new Set(snapshot.members.map(m=>m.memberRef)).size!==snapshot.members.length)return null;
  if(snapshot.blocks.some(b=>!b||!idOk(b.blockerId)||!idOk(b.blockedId)))return null;
  const active=snapshot.members.filter(m=>m.status==="active");
  if(active.length<2||active.length>12||!active.some(m=>m.userId===viewerId))return null;
  const activeIds=new Set(active.map(m=>m.userId));
  const blocked=(other:string)=>snapshot.blocks.some(b=>(b.blockerId===viewerId&&b.blockedId===other)||(b.blockerId===other&&b.blockedId===viewerId));
  const result:AuthorizedShare[]=[];
  for(const member of active){
    if(member.userId===viewerId||blocked(member.userId))continue;
    // Ambiguous duplicate grants are rejected, not merged or resolved by ordering.
    const grants=snapshot.grants.filter(g=>g&&g.subjectId===member.userId&&g.groupId===snapshot.id&&g.revision===snapshot.revision);
    if(grants.length!==1)continue;
    const g=grants[0],issued=time(g.issuedAt),expires=time(g.expiresAt);
    if(g.revokedAt!==null||!Number.isFinite(issued)||!Number.isFinite(expires)||issued>at||expires<=at||expires<=issued||expires-issued>SOUL_CIRCLE_SHARE_TTL_MS)continue;
    if(!Array.isArray(g.audienceIds)||!g.audienceIds.length||new Set(g.audienceIds).size!==g.audienceIds.length||g.audienceIds.some(id=>id===member.userId||!activeIds.has(id))||!g.audienceIds.includes(viewerId))continue;
    const selection=parseGroupSelection(g.selection);
    if(!selection)continue;
    result.push({subjectId:member.userId,memberRef:member.memberRef,selection});
  }
  return result;
}

/** Only call inside future durable read transaction; revalidate revision/blocks/grants
 * under the same lock before returning a response. No raw user IDs are returned.
 */
export async function projectGroupViewCandidate(snapshot:GroupSnapshot, viewerId:string, now:Date, loadProfile:(userId:string)=>Promise<Profile|undefined>):Promise<{memberRef:string;fields:PublicProfileProjection["fields"]}[]|null>{
  const authorized=authorizeGroupViewCandidate(snapshot,viewerId,now);
  if(authorized===null)return null;
  const output:{memberRef:string;fields:PublicProfileProjection["fields"]}[]=[];
  for(const grant of authorized){
    const profile=await loadProfile(grant.subjectId);
    if(!profile||profile.userId!==grant.subjectId)continue;
    const fields=projectSharedChart(profile,grant.selection);
    if(fields)output.push({memberRef:grant.memberRef,fields});
  }
  return output;
}
