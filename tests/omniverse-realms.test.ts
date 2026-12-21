import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {realmForPath,realmDestinations,REALMS} from "../client/src/lib/omniverseRealms";

test("canonical route and historical aliases resolve to the intended visual realms",()=>{
 const paths=[
 ["/","home"],["/create","identity"],["/start","identity"],["/profile/local-fixture","identity"],
 ["/reading/local-fixture","reading"],["/timeline","timeline"],
 ["/compatibility","connection"],["/compatibility/explorer","connection"],["/compatibility/compare","connection"],
 ["/connections","connection"],["/people","connection"],["/circle","connection"],["/circle/fixture","connection"],["/circle/join/fixture","connection"],
 ["/systems","systems"],["/systems/atlas","systems"],["/tools","tools"],["/settings","neutral"],["/privacy","neutral"],["/shared/fixture","neutral"],["/systematically","neutral"],["/circle-other","neutral"],
 ] as const;
 for(const [path,realm] of paths){
  assert.equal(realmForPath(path),realm,path);
  assert.equal(realmForPath(path+"?fixture=1#anchor"),realm,path);
  assert.ok(REALMS[realm].title);
 }
 assert.equal(realmForPath("/profile/local-one"),realmForPath("/profile/local-two"));
});
test("gateway does not fabricate a saved profile or a route",()=>{
 const guest=realmDestinations(null),saved=realmDestinations("local-fixture");
 assert.equal(guest.some(d=>d.realm==="reading"),false);
 assert.equal(guest.find(d=>d.realm==="identity")?.href,"/create");
 assert.equal(saved.find(d=>d.realm==="reading")?.href,"/reading/local-fixture");
 assert.equal(saved.find(d=>d.realm==="identity")?.href,"/profile/local-fixture");
 assert.equal(new Set(saved.map(d=>d.href)).size,saved.length);
 for(const d of saved)assert.equal(realmForPath(d.href),d.realm);
 assert.deepEqual(realmDestinations(""),guest);
});
test("realm art does not read personal storage or add a production route",()=>{
 const model=readFileSync("client/src/lib/omniverseRealms.ts","utf8");
 const gateway=readFileSync("client/src/components/RealmGateway.tsx","utf8");
 const app=readFileSync("client/src/App.tsx","utf8");
 const css=readFileSync("client/src/index.css","utf8");
 assert.doesNotMatch(model+gateway,/localStorage|fetch\(|requestAnimationFrame|Math\.random/);
 assert.match(app,/data-realm=\{realmForPath\(pathname\)\}/);
 assert.match(gateway,/href=\{d.href\}/);
 assert.match(css,/sc-cosmic-horizon\s*\{\s*animation: sc-realm-arrival/);
 assert.doesNotMatch(css,/\.sc-cosmic-route\s*\{\s*animation: sc-cosmic-arrival/);
});
