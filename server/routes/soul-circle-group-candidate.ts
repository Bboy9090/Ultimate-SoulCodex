import express, { type Request, type Response, type NextFunction } from "express";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import {verifiedProductTier} from "@shared/product-access";
import type {ProductEntitlement} from "../lib/product-entitlement";
import type { DurableSoulCircleGroupCandidate } from "../lib/soul-circle-group-postgres-candidate";

type Repository=Pick<DurableSoulCircleGroupCandidate,"create"|"invite"|"accept"|"cancelInvite"|"previewShare"|"setShare"|"revoke"|"leave"|"view"|"list"|"viewerProjection"|"inviteOptions">;
const groupId=z.string().uuid();
const inviteToken=z.string().min(32).max(96).regex(/^[A-Za-z0-9_-]+$/);
const tokenBody=z.object({token:inviteToken}).strict();
const emptyBody=z.object({}).strict();
const createBody=z.object({kind:z.enum(["friends","partners","family"])}).strict();
const inviteBody=z.object({friendshipId:z.string().min(1).max(128)}).strict();
const shareBody=z.object({
  revision:z.number().int().min(1).max(2147483647),
  audienceRefs:z.array(z.string().uuid()).min(1).max(11),
  selection:z.object({fields:z.array(z.enum(["displayName","sunSign","moonSign","risingSign","lifePath","comparisonChart"])).min(1).max(6),displayName:z.string().trim().min(1).max(80).optional()}).strict()
}).strict();
const confirmBody=shareBody.extend({previewToken:inviteToken}).strict();
const sessionScope=(req:Request)=>typeof req.sessionID==="string"?req.sessionID:"";
const actor=(req:Request):string|null=>{
  const id=(req as Request & {session?:{userId?:unknown}}).session?.userId;
  return typeof id==="string"&&id.length>0&&id.length<=128&&id.trim()===id?id:null;
};
const unavailable=(res:Response)=>res.status(404).json({code:"soul_circle_group_not_found",message:"Group or operation unavailable."});
const invalid=(res:Response)=>res.status(400).json({code:"invalid_group_request",message:"Check the group request."});

/** Candidate only: never import into canonical routes until the migration, session,
 * CSRF, consent UI, operational rate limiting and release gates are approved.
 * The supplied origin is explicit trusted configuration, not request Host.
 */
export function createSoulCircleGroupCandidateRouter(deps:{repository:Repository;enabled:()=>boolean;allowedOrigin:string;resolveAccess?:(actor:string)=>Promise<ProductEntitlement>}){
  const origin=new URL(deps.allowedOrigin);
  if(!["http:","https:"].includes(origin.protocol)||origin.origin!==deps.allowedOrigin)throw new Error("Explicit exact origin required");
  const router=express.Router();
  router.use((req,res,next)=>{
    res.setHeader("Cache-Control","private, no-store, max-age=0");
    res.setHeader("Referrer-Policy","no-referrer");
    if(!actor(req)) {res.status(401).json({code:"sign_in_required"});return;}
    if(!deps.enabled()){res.status(503).json({code:"group_unavailable"});return;}
    if(!["GET","HEAD","OPTIONS"].includes(req.method)){
      if(req.get("Origin")!==origin.origin){res.status(403).json({code:"group_origin_rejected"});return;}
      if(!req.is("application/json")){res.status(415).json({code:"group_json_required"});return;}
    }
    next();
  });
  router.use(rateLimit({windowMs:15*60*1000,limit:60,standardHeaders:"draft-8",legacyHeaders:false,keyGenerator:req=>actor(req)!,handler:(_req,res)=>{res.status(429).json({code:"group_rate_limited"});}}));
  router.use(express.json({limit:"16kb",strict:true}));
  const safe=(handler:(req:Request,res:Response,userId:string)=>Promise<unknown>)=>(req:Request,res:Response,next:NextFunction)=>{
    const userId=actor(req);
    if(!userId){res.status(401).json({code:"sign_in_required"});return;}
    void handler(req,res,userId).catch(next);
  };
  router.post("/",safe(async(req,res,id)=>{
    const body=createBody.safeParse(req.body);if(!body.success)return invalid(res);
    const result=await deps.repository.create(id,body.data.kind);
    return result?res.status(201).json(result):unavailable(res);
  }));
  router.get("/",safe(async(req,res,id)=>{
    const query=z.object({after:groupId.optional()}).strict().safeParse(req.query);
    if(!query.success)return invalid(res);
    const result=await deps.repository.list(id,query.data.after??null);
    return result?res.json(result):unavailable(res);
  }));
  // One authorized refresh contains the member snapshot and minimized own inputs.
  // Access is resolved by the canonical server entitlement resolver supplied by the host.
  router.get("/:groupId/experience",safe(async(req,res,id)=>{
    const group=groupId.safeParse(req.params.groupId);
    if(!group.success)return unavailable(res);
    if(Object.keys(req.query).length)return invalid(res);
    if(!deps.resolveAccess)return res.status(503).json({code:"group_access_unavailable"});
    const view=await deps.repository.view(id,group.data);
    if(!view)return unavailable(res);
    const [projection,access]=await Promise.all([deps.repository.viewerProjection(id),deps.resolveAccess(id)]);
    return res.json({accountScope:id,snapshot:view,viewerFields:projection,tier:verifiedProductTier(access)});
  }));
  router.get("/:groupId",safe(async(req,res,id)=>{
    const group=groupId.safeParse(req.params.groupId);if(!group.success)return unavailable(res);
    const result=await deps.repository.view(id,group.data);
    return result?res.json(result):unavailable(res);
  }));
  router.get("/:groupId/invite-options",safe(async(req,res,id)=>{
    const group=groupId.safeParse(req.params.groupId);
    if(!group.success)return unavailable(res);
    if(Object.keys(req.query).length)return invalid(res);
    const result=await deps.repository.inviteOptions(id,group.data);
    return result?res.json(result):unavailable(res);
  }));
  router.post("/:groupId/invite",safe(async(req,res,id)=>{
    const group=groupId.safeParse(req.params.groupId),body=inviteBody.safeParse(req.body);
    if(!group.success)return unavailable(res);if(!body.success)return invalid(res);
    const result=await deps.repository.invite(id,group.data,body.data.friendshipId);
    return result?res.status(201).json(result):unavailable(res);
  }));
  router.post("/:groupId/accept",safe(async(req,res,id)=>{
    const group=groupId.safeParse(req.params.groupId),body=tokenBody.safeParse(req.body);
    if(!group.success||!body.success)return unavailable(res);
    const result=await deps.repository.accept(id,group.data,body.data.token);
    return result?res.json(result):unavailable(res);
  }));
  router.post("/:groupId/cancel-invite",safe(async(req,res,id)=>{
    const group=groupId.safeParse(req.params.groupId),body=tokenBody.safeParse(req.body);
    if(!group.success||!body.success)return unavailable(res);
    return await deps.repository.cancelInvite(id,group.data,body.data.token)?res.status(204).end():unavailable(res);
  }));
  router.post("/:groupId/share-preview",safe(async(req,res,id)=>{
    const group=groupId.safeParse(req.params.groupId),body=shareBody.safeParse(req.body);
    if(!group.success)return unavailable(res);if(!body.success)return invalid(res);
    const result=await deps.repository.previewShare(id,group.data,body.data.revision,body.data.audienceRefs,body.data.selection,sessionScope(req));
    return result?res.json(result):unavailable(res);
  }));
  router.put("/:groupId/share",safe(async(req,res,id)=>{
    const group=groupId.safeParse(req.params.groupId),body=confirmBody.safeParse(req.body);
    if(!group.success)return unavailable(res);if(!body.success)return invalid(res);
    return await deps.repository.setShare(id,group.data,body.data.revision,body.data.audienceRefs,body.data.selection,sessionScope(req),body.data.previewToken)?res.status(204).end():unavailable(res);
  }));
  router.post("/:groupId/revoke",safe(async(req,res,id)=>{
    const group=groupId.safeParse(req.params.groupId);if(!group.success)return unavailable(res);
    if(!emptyBody.safeParse(req.body).success)return invalid(res);
    return await deps.repository.revoke(id,group.data)?res.status(204).end():unavailable(res);
  }));
  router.post("/:groupId/leave",safe(async(req,res,id)=>{
    const group=groupId.safeParse(req.params.groupId);if(!group.success)return unavailable(res);
    if(!emptyBody.safeParse(req.body).success)return invalid(res);
    return await deps.repository.leave(id,group.data)?res.status(204).end():unavailable(res);
  }));
  router.use((_req,res)=>{unavailable(res);});
  // Do not echo database parameters, raw tokens, parser bodies or stack traces.
  router.use((error:unknown,_req:Request,res:Response,next:NextFunction)=>{
    if(res.headersSent){next(error);return;}
    const status=(error as {status?:unknown}|null)?.status;
    if(status===400||status===413){res.status(status).json({code:"invalid_group_request"});return;}
    res.status(500).json({code:"group_request_failed"});
  });
  return router;
}
