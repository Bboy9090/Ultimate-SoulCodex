import { createHash, randomUUID } from "node:crypto";
import type { Profile } from "@shared/schema";
import { hashSoulCircleInviteToken, newSoulCircleInviteToken, parseStoredSelection, projectSharedChart, SOUL_CIRCLE_INVITE_TTL_MS, SOUL_CIRCLE_SHARE_TTL_MS } from "./soul-circle";
import { parseGroupSelection, projectGroupViewCandidate, type GroupSnapshot, type GroupGrant } from "./soul-circle-group-consent-candidate";

type QueryResult<T>={rows:T[];rowCount:number|null};
type Connection={query<T=Record<string,unknown>>(sql:string,params?:unknown[]):Promise<QueryResult<T>>;release(error?:Error):void};
type Pool={connect():Promise<Connection>};
type GroupKind="friends"|"partners"|"family";
type GroupRow={id:string;creatorId:string;kind:GroupKind;revision:number};
type Member={userId:string;memberRef:string};
type Link={id:string;low:string;high:string;status:string};
const idOk=(x:unknown):x is string=>typeof x==="string"&&x.length>0&&x.length<=128&&x.trim()===x;
const uuid=(x:unknown):x is string=>typeof x==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
const MAX_MEMBERS=12;
const PREVIEW_TTL_MS=5*60*1000;
const tokenOk=(x:unknown):x is string=>typeof x==="string"&&/^[A-Za-z0-9_-]{32,96}$/.test(x);
const previewDigest=(token:string,scope:string,revision:number,refs:string[],selection:unknown,fields:unknown)=>createHash("sha256").update(JSON.stringify([token,scope,revision,[...refs].sort(),selection,fields])).digest("hex");

/** Candidate-only repository. All actor IDs must come from authenticated server sessions.
 * No routes, migration automation or production storage registration.
 * Lock order: group row, then relevant existing friendship rows, then grant rows.
 * Reads and writes serialize on the group row. A concurrent read may precede
 * revocation; only a subsequent successful read is guaranteed to exclude it.
 */
export class DurableSoulCircleGroupCandidate {
  constructor(private pool:Pool,private clock:()=>Date=()=>new Date()){}
  private async tx<T>(fn:(c:Connection)=>Promise<T>):Promise<T>{
    const c=await this.pool.connect();
    let releaseError:Error|undefined;
    try{
      await c.query("BEGIN");
      const result=await fn(c);
      await c.query("COMMIT");
      return result;
    }catch(error){
      try{await c.query("ROLLBACK");}catch(rollbackError){releaseError=rollbackError instanceof Error?rollbackError:new Error("Group transaction rollback failed");}
      throw error;
    }finally{c.release(releaseError);}
  }
  private now(){
    const at=this.clock();
    if(!(at instanceof Date)||!Number.isFinite(at.getTime()))throw new Error("Invalid group clock");
    return at;
  }
  private async locked(c:Connection,id:string):Promise<GroupRow|undefined>{
    return (await c.query<GroupRow>('SELECT id,creator_id AS "creatorId",kind,revision FROM soul_circle_groups WHERE id=$1 FOR UPDATE',[id])).rows[0];
  }
  private async members(c:Connection,id:string){
    return (await c.query<Member>('SELECT user_id AS "userId",member_ref AS "memberRef" FROM soul_circle_group_members WHERE group_id=$1 ORDER BY member_ref',[id])).rows;
  }
  private async friendship(c:Connection,id:string):Promise<Link|undefined>{
    return (await c.query<Link>('SELECT id,user_low_id AS low,user_high_id AS high,status FROM soul_circle_links WHERE id=$1 FOR SHARE',[id])).rows[0];
  }
  private async groupLinks(c:Connection,ids:string[]){
    return (await c.query<Link>('SELECT id,user_low_id AS low,user_high_id AS high,status FROM soul_circle_links WHERE user_low_id=ANY($1::varchar[]) AND user_high_id=ANY($1::varchar[]) ORDER BY id FOR SHARE',[ids])).rows;
  }
  private blocked(links:Link[],a:string,b:string){
    return links.some(l=>l.status==="blocked"&&((l.low===a&&l.high===b)||(l.low===b&&l.high===a)));
  }
  async create(actor:string,kind:GroupKind){
    if(!idOk(actor)||!["friends","partners","family"].includes(kind))return null;
    return this.tx(async c=>{
      // Serialize creation by this account to enforce the group cap.
      if(!(await c.query("SELECT id FROM users WHERE id=$1 FOR UPDATE",[actor])).rows.length)return null;
      if((await c.query("SELECT id FROM soul_circle_groups WHERE creator_id=$1 LIMIT 10",[actor])).rows.length>=10)return null;
      const id=randomUUID(),memberRef=randomUUID();
      await c.query("INSERT INTO soul_circle_groups(id,creator_id,kind) VALUES($1,$2,$3)",[id,actor,kind]);
      await c.query("INSERT INTO soul_circle_group_members(group_id,user_id,member_ref) VALUES($1,$2,$3)",[id,actor,memberRef]);
      return {id,memberRef,revision:1};
    });
  }
  /** Owner-only choices, with names previously consented to this viewer on the active pairwise link. */
  async inviteOptions(actor:string,groupId:string){
    if(!idOk(actor)||!uuid(groupId))return null;
    return this.tx(async c=>{
      const g=await this.locked(c,groupId);
      if(!g||g.creatorId!==actor)return null;
      const members=await this.members(c,groupId);
      if(!members.some(m=>m.userId===actor))return null;
      if(members.length>=MAX_MEMBERS)return {accountScope:actor,groupId,options:[]};
      const rows=(await c.query<{friendshipId:string;selection:unknown}>(`SELECT l.id AS "friendshipId", s.selection
        FROM soul_circle_links l JOIN soul_circle_shares s ON s.owner_user_id=CASE WHEN l.user_low_id=$1 THEN l.user_high_id ELSE l.user_low_id END
        AND s.friend_user_id=$1 AND s.revoked_at IS NULL AND s.expires_at>$3
        WHERE l.status='active' AND (l.user_low_id=$1 OR l.user_high_id=$1)
        AND NOT EXISTS (SELECT 1 FROM soul_circle_group_members m WHERE m.group_id=$2 AND m.user_id=s.owner_user_id)
        ORDER BY l.id LIMIT 101`,[actor,groupId,this.now()])).rows;
      if(rows.length>100)return null;
      const named=rows.flatMap(row=>{
        const s=parseStoredSelection(row.selection);
        return s?.fields.includes("displayName")&&s.displayName&&s.displayName.normalize("NFKC").toLocaleLowerCase("en-US")!=="soul circle friend"?[{friendshipId:row.friendshipId,label:s.displayName}]:[];
      });
      const key=(label:string)=>label.normalize("NFKC").toLocaleLowerCase("en-US");
      return {accountScope:actor,groupId,options:named.filter(row=>named.filter(other=>key(other.label)===key(row.label)).length===1)};
    });
  }
  async invite(actor:string,groupId:string,friendshipId:string){
    if(!idOk(actor)||!uuid(groupId)||!idOk(friendshipId))return null;
    return this.tx(async c=>{
      const g=await this.locked(c,groupId);
      if(!g||g.creatorId!==actor)return null;
      const m=await this.members(c,groupId);
      if(m.length>=MAX_MEMBERS||!m.some(x=>x.userId===actor))return null;
      const link=await this.friendship(c,friendshipId);
      const target=link?.status==="active"?(link.low===actor?link.high:link.high===actor?link.low:null):null;
      if(!target||m.some(x=>x.userId===target))return null;
      const at=this.now();
      await c.query("DELETE FROM soul_circle_group_invites WHERE group_id=$1 AND expires_at<=$2",[groupId,at]);
      const outstanding=(await c.query("SELECT target_id FROM soul_circle_group_invites WHERE group_id=$1",[groupId])).rows.length;
      const existing=(await c.query("SELECT target_id FROM soul_circle_group_invites WHERE group_id=$1 AND target_id=$2",[groupId,target])).rows.length;
      if(m.length+outstanding-existing>=MAX_MEMBERS)return null;
      const token=newSoulCircleInviteToken(),expiresAt=new Date(at.getTime()+SOUL_CIRCLE_INVITE_TTL_MS);
      await c.query("INSERT INTO soul_circle_group_invites(group_id,target_id,token_hash,friendship_id,expires_at) VALUES($1,$2,$3,$4,$5) ON CONFLICT(group_id,target_id) DO UPDATE SET token_hash=excluded.token_hash,friendship_id=excluded.friendship_id,expires_at=excluded.expires_at",[groupId,target,hashSoulCircleInviteToken(token),friendshipId,expiresAt]);
      return {groupId,token,expiresAt};
    });
  }
  async accept(actor:string,groupId:string,token:string){
    if(!idOk(actor)||!uuid(groupId)||typeof token!=="string"||!/^[A-Za-z0-9_-]{32,96}$/.test(token))return null;
    return this.tx(async c=>{
      const g=await this.locked(c,groupId);
      if(!g||g.creatorId===actor)return null;
      const m=await this.members(c,groupId);
      if(m.length>=MAX_MEMBERS||m.some(x=>x.userId===actor))return null;
      const invite=(await c.query<{friendshipId:string;expiresAt:Date}>('SELECT friendship_id AS "friendshipId",expires_at AS "expiresAt" FROM soul_circle_group_invites WHERE group_id=$1 AND target_id=$2 AND token_hash=$3',[groupId,actor,hashSoulCircleInviteToken(token)])).rows[0];
      if(!invite||invite.expiresAt.getTime()<=this.now().getTime())return null;
      const link=await this.friendship(c,invite.friendshipId);
      if(!link||link.status!=="active"||!((link.low===actor&&link.high===g.creatorId)||(link.high===actor&&link.low===g.creatorId)))return null;
      const memberRef=randomUUID();
      await c.query("INSERT INTO soul_circle_group_members(group_id,user_id,member_ref) VALUES($1,$2,$3)",[groupId,actor,memberRef]);
      await c.query("DELETE FROM soul_circle_group_invites WHERE group_id=$1 AND target_id=$2",[groupId,actor]);
      return {id:groupId,memberRef,revision:g.revision+1};
    });
  }
  async cancelInvite(actor:string,groupId:string,token:string){
    if(!idOk(actor)||!uuid(groupId)||typeof token!=="string"||!/^[A-Za-z0-9_-]{32,96}$/.test(token))return false;
    return this.tx(async c=>{
      const g=await this.locked(c,groupId);if(!g||g.creatorId!==actor)return false;
      return (await c.query("DELETE FROM soul_circle_group_invites WHERE group_id=$1 AND token_hash=$2",[groupId,hashSoulCircleInviteToken(token)])).rowCount===1;
    });
  }
  private async selectedAudience(c:Connection,actor:string,groupId:string,revision:number,audienceRefs:string[]){
    const g=await this.locked(c,groupId);
    if(!g||g.revision!==revision)return null;
    const members=await this.members(c,groupId);
    if(!members.some(m=>m.userId===actor))return null;
    const targets=members.filter(m=>audienceRefs.includes(m.memberRef));
    if(targets.length!==audienceRefs.length||targets.some(m=>m.userId===actor))return null;
    const links=await this.groupLinks(c,members.map(x=>x.userId));
    if(targets.some(m=>this.blocked(links,actor,m.userId)))return null;
    return targets;
  }
  private async uniqueProfile(c:Connection,userId:string):Promise<Profile|undefined>{
    const rows=(await c.query<Profile>('SELECT id,user_id AS "userId",birth_date AS "birthDate",birth_time AS "birthTime",timezone,latitude,longitude,astrology_data AS "astrologyData" FROM soul_profiles WHERE user_id=$1 LIMIT 2 FOR SHARE',[userId])).rows;
    return rows.length===1?rows[0]:undefined;
  }
  /** Only the authenticated actor's unique account-owned row. No guest profile,
   * profile ID, raw birth data or cached numerology is returned. */
  async viewerProjection(actor:string){
    if(!idOk(actor))return null;
    return this.tx(async c=>{
      const profile=await this.uniqueProfile(c,actor);
      if(!profile||profile.userId!==actor)return null;
      return projectSharedChart(profile,{fields:["moonSign","comparisonChart","lifePath"]})??{};
    });
  }
  /** Same audience checks and projection used by committed sharing. Preview never writes a grant. */
  async previewShare(actor:string,groupId:string,revision:number,audienceRefs:string[],rawSelection:unknown,sessionScope:string){
    const selection=parseGroupSelection(rawSelection);
    if(!idOk(actor)||!idOk(sessionScope)||!uuid(groupId)||!Number.isSafeInteger(revision)||!selection||!Array.isArray(audienceRefs)||!audienceRefs.length||audienceRefs.length>=MAX_MEMBERS||Array.from(audienceRefs).some(x=>!uuid(x))||new Set(audienceRefs).size!==audienceRefs.length)return null;
    return this.tx(async c=>{
      const targets=await this.selectedAudience(c,actor,groupId,revision,audienceRefs);
      if(!targets)return null;
      const fields=projectSharedChart(await this.uniqueProfile(c,actor),selection)??{};
      const unavailableFields=selection.fields.filter(key=>!Object.hasOwn(fields,key));
      await c.query("DELETE FROM soul_circle_group_previews WHERE group_id=$1 AND subject_id=$2",[groupId,actor]);
      let previewToken:string|null=null;
      if(unavailableFields.length===0&&Object.keys(fields).length>0){
        previewToken=newSoulCircleInviteToken();
        await c.query("INSERT INTO soul_circle_group_previews(group_id,subject_id,token_hash,fingerprint,expires_at) VALUES($1,$2,$3,$4,$5)",[groupId,actor,hashSoulCircleInviteToken(previewToken),previewDigest(previewToken,sessionScope,revision,audienceRefs,selection,fields),new Date(this.now().getTime()+PREVIEW_TTL_MS)]);
      }
      return {revision,audienceRefs:targets.map(m=>m.memberRef),fields,unavailableFields,previewToken};
    });
  }
  async setShare(actor:string,groupId:string,revision:number,audienceRefs:string[],rawSelection:unknown,sessionScope:string,previewToken:string){
    const selection=parseGroupSelection(rawSelection);
    if(!idOk(actor)||!idOk(sessionScope)||!tokenOk(previewToken)||!uuid(groupId)||!Number.isSafeInteger(revision)||!selection||!Array.isArray(audienceRefs)||!audienceRefs.length||audienceRefs.length>=MAX_MEMBERS||Array.from(audienceRefs).some(x=>!uuid(x))||new Set(audienceRefs).size!==audienceRefs.length)return false;
    return this.tx(async c=>{
      const targets=await this.selectedAudience(c,actor,groupId,revision,audienceRefs);
      if(!targets)return false;
      const at=this.now(),expires=new Date(at.getTime()+SOUL_CIRCLE_SHARE_TTL_MS);
      const fields=projectSharedChart(await this.uniqueProfile(c,actor),selection)??{};
      if(!Object.keys(fields).length||selection.fields.some(key=>!Object.hasOwn(fields,key)))return false;
      const consumed=await c.query("DELETE FROM soul_circle_group_previews WHERE group_id=$1 AND subject_id=$2 AND token_hash=$3 AND fingerprint=$4 AND expires_at>$5",[groupId,actor,hashSoulCircleInviteToken(previewToken),previewDigest(previewToken,sessionScope,revision,audienceRefs,selection,fields),at]);
      if(consumed.rowCount!==1)return false;
      await c.query("DELETE FROM soul_circle_group_grants WHERE group_id=$1 AND subject_id=$2",[groupId,actor]);
      await c.query("INSERT INTO soul_circle_group_grants(group_id,subject_id,revision,selection,issued_at,expires_at) VALUES($1,$2,$3,$4::jsonb,$5,$6)",[groupId,actor,revision,JSON.stringify(selection),at,expires]);
      for(const target of targets)await c.query("INSERT INTO soul_circle_group_audiences(group_id,subject_id,audience_id) VALUES($1,$2,$3)",[groupId,actor,target.userId]);
      return true;
    });
  }
  async revoke(actor:string,groupId:string){
    if(!idOk(actor)||!uuid(groupId))return false;
    return this.tx(async c=>{
      if(!await this.locked(c,groupId)||!(await this.members(c,groupId)).some(x=>x.userId===actor))return false;
      await c.query("DELETE FROM soul_circle_group_previews WHERE group_id=$1 AND subject_id=$2",[groupId,actor]);
      await c.query("DELETE FROM soul_circle_group_grants WHERE group_id=$1 AND subject_id=$2",[groupId,actor]);
      return true;
    });
  }
  async leave(actor:string,groupId:string){
    if(!idOk(actor)||!uuid(groupId))return false;
    return this.tx(async c=>{
      const g=await this.locked(c,groupId);if(!g||!(await this.members(c,groupId)).some(x=>x.userId===actor))return false;
      if(g.creatorId===actor)await c.query("DELETE FROM soul_circle_groups WHERE id=$1",[groupId]);
      else await c.query("DELETE FROM soul_circle_group_members WHERE group_id=$1 AND user_id=$2",[groupId,actor]);
      return true;
    });
  }
  /** Membership-only discovery. No other member, creator, grant or profile fields. */
  async list(actor:string,after:string|null=null){
    if(!idOk(actor)||(after!==null&&!uuid(after)))return null;
    return this.tx(async c=>{
      const rows=(await c.query<{id:string;kind:GroupKind;revision:number;myMemberRef:string}>('SELECT g.id,g.kind,g.revision,m.member_ref AS "myMemberRef" FROM soul_circle_group_members m JOIN soul_circle_groups g ON g.id=m.group_id WHERE m.user_id=$1 AND ($2::uuid IS NULL OR g.id>$2::uuid) ORDER BY g.id LIMIT 26',[actor,after])).rows;
      const items=rows.slice(0,25);
      return {items,nextCursor:rows.length>25?items[24].id:null};
    });
  }
  async view(actor:string,groupId:string){
    if(!idOk(actor)||!uuid(groupId))return null;
    return this.tx(async c=>{
      const g=await this.locked(c,groupId);if(!g)return null;
      const members=await this.members(c,groupId),self=members.find(m=>m.userId===actor);
      if(!self||members.length>MAX_MEMBERS)return null;
      const links=await this.groupLinks(c,members.map(m=>m.userId));
      const grants=(await c.query<GroupGrant>('SELECT group_id AS "groupId",subject_id AS "subjectId",revision,selection,issued_at AS "issuedAt",expires_at AS "expiresAt",NULL AS "revokedAt",ARRAY(SELECT audience_id FROM soul_circle_group_audiences a WHERE a.group_id=s.group_id AND a.subject_id=s.subject_id ORDER BY audience_id) AS "audienceIds" FROM soul_circle_group_grants s WHERE group_id=$1',[groupId])).rows;
      const snapshot:GroupSnapshot={id:groupId,revision:g.revision,status:"active",members:members.map(m=>({...m,status:"active"})),grants,blocks:links.filter(l=>l.status==="blocked").map(l=>({blockerId:l.low,blockedId:l.high}))};
      const shares=members.length===1?[]:await projectGroupViewCandidate(snapshot,actor,this.now(),userId=>this.uniqueProfile(c,userId));
      if(shares===null)return null;
      // Identification stays viewer-scoped. The active pairwise link is already
      // available to these two friends; it lets the client resolve its own friend list.
      // A group name is available only through a currently authorized group projection.
      const audienceMembers=members.filter(m=>m.userId!==actor&&!this.blocked(links,actor,m.userId)).map(m=>{
        const link=links.find(l=>l.status==="active"&&((l.low===actor&&l.high===m.userId)||(l.high===actor&&l.low===m.userId)));
        const displayName=shares.find(s=>s.memberRef===m.memberRef)?.fields.displayName;
        return {memberRef:m.memberRef,...(link?{friendshipId:link.id}:{}),...(typeof displayName==="string"?{displayName}:{})};
      });
      return {id:groupId,kind:g.kind,revision:g.revision,myMemberRef:self.memberRef,eligibleAudienceRefs:audienceMembers.map(m=>m.memberRef),audienceMembers,shares};
    });
  }
}
