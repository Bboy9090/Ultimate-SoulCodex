import assert from "node:assert/strict";
import test from "node:test";
import {HD_GATES,HD_CENTERS,HD_CHANNELS} from "../packages/astrology/human-design-display-data";
import {buildHumanDesignGraph,HD_BODIES,GRAPH_CHANNELS} from "../client/src/lib/humanDesignGraph";
import {readFileSync} from "node:fs";

// Synthetic topology fixture only, not an astronomical birth calculation.
function fixture(a=1,b=8){
 const activations=Object.fromEntries(["conscious","unconscious"].map((side,i)=>[side,Object.fromEntries(HD_BODIES.map(body=>[body,{gate:i?b:a,line:2}]))]));
 const activatedGates=[...new Set([a,b])];
 const channels=HD_CHANNELS.map(c=>({...c,defined:c.gates.every(g=>activatedGates.includes(g))}));
 const defined=new Set(channels.filter(c=>c.defined).flatMap(c=>c.connects));
 const centers=Object.fromEntries(Object.keys(HD_CENTERS).map(name=>[name,{defined:defined.has(name)}]));
 return {activations,activatedGates,channels,centers};
}
test("canonical topology has 64 gates and 36 distinct channels with correct endpoint centers",()=>{
 assert.equal(Object.keys(HD_GATES).length,64);
 assert.equal(new Set(GRAPH_CHANNELS.map(c=>c.key)).size,36);
 assert.equal(Object.keys(HD_CENTERS).length,9);
 assert.equal(new Set(GRAPH_CHANNELS.flatMap(c=>c.gates)).size,64);
 for(const c of GRAPH_CHANNELS)assert.deepEqual(c.gates.map(g=>HD_GATES[g as keyof typeof HD_GATES].center),c.connects,c.key);
});
test("each canonical channel reconciles independently and leaves nonconnected centers open",()=>{
 for(const c of GRAPH_CHANNELS){
  const graph=buildHumanDesignGraph(fixture(c.gates[0],c.gates[1]));
  assert.equal(graph.coherent,true,c.key);
  assert.deepEqual(graph.channels.filter(x=>x.defined).map(x=>x.key),[c.key]);
  assert.deepEqual(graph.centers.filter(x=>x.state==="defined").map(x=>x.name).sort(),c.connects.slice().sort());
  assert.equal(graph.activations.length,26);
  assert.equal(graph.gates.filter(x=>x.conscious).length,1);
  assert.equal(graph.gates.filter(x=>x.unconscious).length,1);
 }
 const g=buildHumanDesignGraph(fixture(1,2));
 assert.equal(g.coherent,true);assert.equal(g.centers.find(x=>x.name==="G")?.state,"undefined");
 const same=buildHumanDesignGraph(fixture(1,1));
 assert.equal(same.gates[0].conscious,true);assert.equal(same.gates[0].unconscious,true);
});
test("malformed or contradictory inventories withhold all geometry rather than inventing open centers",()=>{
 const source=fixture();
 for(const bad of [
  {...source,activations:{}},
  {...source,activatedGates:[1,8,8]},
  {...source,activatedGates:[1,9]},
  {...source,channels:[]},
  {...source,channels:[...source.channels,source.channels[0]]},
  {...source,centers:{}},
  {...source,centers:{...source.centers,G:{defined:false}}},
  {...source,activations:{...source.activations,conscious:{...source.activations.conscious,sun:{gate:1,line:true}}}},
  {...source,channels:[{gates:[1,8,2],defined:true}]},
 ]){
  const g=buildHumanDesignGraph(bad);assert.equal(g.coherent,false);
  assert.equal(g.activations.length,0);
  assert.equal(g.channels.some(c=>c.defined),false);
  assert.equal(g.centers.every(c=>c.state==="unresolved"),true);
 }
});
test("interactive graph remains behind existing approved core and depth boundaries",()=>{
 const graph=readFileSync("client/src/components/HumanDesignBodygraph.tsx","utf8");
 assert.ok(graph.indexOf("if (!hasVerifiedHumanDesignTrust(data))")<graph.indexOf("buildHumanDesignGraph(data)"));
 assert.match(graph,/if\(!graph.coherent\)return/);
 const ui=readFileSync("client/src/components/BodygraphConstellation.tsx","utf8");
 assert.doesNotMatch(ui,/astronomy-engine|requestAnimationFrame|setInterval/);
});
