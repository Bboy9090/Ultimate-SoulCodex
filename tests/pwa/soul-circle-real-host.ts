// Isolated CI host, not imported by the application or its production entrypoint.
import express from "express";
import session from "express-session";
import {randomUUID,randomBytes} from "node:crypto";
import {readFileSync} from "node:fs";
import {createSoulCircleGroupCandidateRouter} from "../../server/routes/soul-circle-group-candidate";
import {DurableSoulCircleGroupCandidate} from "../../server/lib/soul-circle-group-postgres-candidate";
import {PostgresStorage} from "../../server/storage";
import {resolveProductEntitlementForUser} from "../../server/lib/product-entitlement";

const url=process.env.DATABASE_URL?new URL(process.env.DATABASE_URL):null;
const bundle=process.env.SOUL_CIRCLE_REAL_BUNDLE;
if(process.env.SOUL_CIRCLE_GROUP_TEST_DB!=="1"||!url||!["127.0.0.1","localhost"].includes(url.hostname)||url.pathname!=="/soulcircle_group_ci"||!bundle)throw Error("Disposable loopback database and explicit fixture bundle required");
const {pool}=await import("../../server/db");
await pool.query(readFileSync(new URL("../../governance/candidates/soul-circle-group-v1.sql",import.meta.url),"utf8"));
const repository=new DurableSoulCircleGroupCandidate(pool),storage=new PostgresStorage();
const app=express(),origin="http://127.0.0.1:4178";
const credentials=new Map<string,string>();
app.use(session({secret:randomBytes(48).toString("hex"),resave:false,saveUninitialized:false,cookie:{httpOnly:true,sameSite:"strict"}}));
app.use("/__test",express.json({limit:"8kb",strict:true}),(req,res,next)=>{
 res.setHeader("Cache-Control","private, no-store, max-age=0");
 if(req.method==="POST"&&req.get("Origin")!==origin){res.sendStatus(403);return;}
 next();
});
app.get("/__test/health",(_req,res)=>res.json({ready:true}));
app.post("/__test/scenario",async(_req,res,next)=>{
 try{
  const roles=await Promise.all(["2000-01-02","2000-01-01","2001-01-01"].map(async(date)=>{
   const id=randomUUID(),token=randomBytes(32).toString("hex");
   await pool.query("INSERT INTO users(id,username,password) VALUES($1,$2,$3)",[id,"browser-fixture-"+id,"not-a-production-login"]);
   await pool.query("INSERT INTO soul_profiles(user_id,name,birth_date,numerology_data) VALUES($1,$2,$3,$4::jsonb)",[id,"Private fixture legal name",date,JSON.stringify({lifePath:99})]);
   credentials.set(token,id);return {id,token};
  }));
  const [a,b,outsider]=roles,link=randomUUID(),[low,high]=[a.id,b.id].sort();
  await pool.query("INSERT INTO soul_circle_links(id,user_low_id,user_high_id,status) VALUES($1,$2,$3,'active')",[link,low,high]);
  await pool.query("INSERT INTO soul_circle_shares(owner_user_id,friend_user_id,selection,expires_at) VALUES($1,$2,$3::jsonb,now()+interval '1 day')",[b.id,a.id,JSON.stringify({fields:["displayName"],displayName:"Cedar fixture"})]);
  res.json({a,b,outsider,link});
 }catch(error){next(error);}
});
app.post("/__test/login",(req,res)=>{
 const id=typeof req.body?.token==="string"?credentials.get(req.body.token):undefined;
 if(!id){res.sendStatus(401);return;}
 req.session.regenerate(error=>{
  if(error){res.sendStatus(500);return;}
  (req.session as typeof req.session&{userId:string}).userId=id;
  req.session.save(err=>res.sendStatus(err?500:204));
 });
});
app.post("/__test/logout",(req,res)=>req.session.destroy(error=>res.sendStatus(error?500:204)));
app.get("/__test/identity",(req,res)=>{
 const id=(req.session as typeof req.session&{userId?:string}).userId;
 if(!id){res.sendStatus(401);return;}res.json({id});
});
app.use("/candidate/groups",createSoulCircleGroupCandidateRouter({repository,enabled:()=>true,allowedOrigin:origin,resolveAccess:id=>resolveProductEntitlementForUser(storage,id)}));
app.get("/fixture.js",(_req,res)=>res.type("application/javascript").send(readFileSync(bundle)));
app.get("/circle.css",(_req,res)=>res.type("text/css").send(readFileSync(new URL("../../client/src/theme/soul-circle-cinematic-candidate.css",import.meta.url),"utf8")+"\n"+readFileSync(new URL("../../client/src/theme/soul-astral-instruments.css",import.meta.url),"utf8")));
app.get("/",(_req,res)=>res.type("html").send('<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/circle.css"></head><body style="margin:0;background:#07060b;color:#f5efe6"><div id="candidate-root"></div><script type="module" src="/fixture.js"></script></body></html>'));
const server=app.listen(4178,"127.0.0.1",()=>console.log("Isolated Soul Circle browser host ready"));
process.once("SIGTERM",()=>server.close(()=>void pool.end()));
