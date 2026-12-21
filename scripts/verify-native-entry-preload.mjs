import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import assert from "node:assert/strict";
const [rootArg, ...extra] = process.argv.slice(2);
if (!rootArg || extra.length) throw new Error("Usage: node --experimental-vm-modules scripts/verify-native-entry-preload.mjs <web-root>");
const root=path.resolve(rootArg);
const html=fs.readFileSync(path.join(root,"index.html"),"utf8");
const tags=html.match(/<link\b[^>]*>/gi) ?? [];
function attrs(tag) {
  return Object.fromEntries([...tag.matchAll(/([\w:-]+)\s*=\s*(["'])(.*?)\2/g)].map(m=>[m[1].toLowerCase(),m[3]]));
}
const hrefs=tags.map(attrs).filter(a=>a.rel==="modulepreload").map(a=>a.href);
assert(hrefs.every(h=>typeof h==="string"&&/^\.\/assets\/[A-Za-z0-9_.-]+\.js$/.test(h)),"non-local or invalid preload href");
const list=fs.readdirSync(path.join(root,"assets")).filter(f=>f.endsWith(".js")).sort();
const entries=list.filter(f=>/^appEntry-[\w-]+\.js$/.test(f));
assert.equal(entries.length,1,"expected exactly one application entry");
const relative=filename=>path.relative(root,filename).split(path.sep).join("/");
const deps=new Map();
for(const f of list){
 const id="assets/"+f;
 const m=new vm.SourceTextModule(fs.readFileSync(path.join(root,id),"utf8"),{identifier:id});
 const imports=m.moduleRequests?.map(r=>r.specifier) ?? m.dependencySpecifiers;
 assert(Array.isArray(imports),"static module dependency parser unavailable");
 deps.set(id,imports.map(specifier=>{
   assert(specifier.startsWith("./")||specifier.startsWith("../"),"non-local static import "+specifier+" from "+id);
   const filename=path.resolve(root,path.dirname(id),specifier);
   const key=relative(filename);
   assert(key.startsWith("assets/")&&list.includes(path.basename(key))&&fs.existsSync(filename),"missing or escaped dependency "+key);
   return key;
 }));
}
function closure(entry) {
 const set=new Set();
 function visit(id){if(set.has(id))return;set.add(id);const next=deps.get(id);assert(next,"unknown module "+id);for(const n of next)visit(n)}
 visit(entry);return set;
}
const coreClosure=closure("assets/"+entries[0]);
// The main HTML module script is already fetched/evaluated by the browser.
// Rolldown can reference this entry from appEntry; Vite intentionally excludes
// chunk.isEntry from additional preloads to avoid duplicate entry requests.
const scripts=(html.match(/<script\b[^>]*>/gi)??[]).map(attrs).filter(a=>a.type==="module"&&a.src).map(a=>a.src);
assert(scripts.length===1&&scripts.every(h=>/^\.\/assets\/[A-Za-z0-9_.-]+\.js$/.test(h)),"unexpected HTML module entry");
const htmlEntry=scripts.map(h=>h.slice(2));
assert(htmlEntry.every(x=>deps.has(x)),"missing HTML module");
const alreadyRequested=new Set();
for(const script of htmlEntry)for(const m of closure(script))alreadyRequested.add(m);
const expected=new Set([...coreClosure].filter(x=>!alreadyRequested.has(x)));
const actual=hrefs.map(h=>h.slice(2));
function validate(values) {
 assert.equal(new Set(values).size,values.length,"duplicate preloads");
 const got=new Set(values);
 for(const m of expected)assert(got.has(m),"missing core dependency: "+m);
 for(const a of got)assert(expected.has(a),"unexpected eager module: "+a);
 return true;
}
const lazy=[...deps.keys()].filter(k=>!expected.has(k)&&!alreadyRequested.has(k)).sort();
// Existing route contracts deliberately keep these secondary surfaces lazy.
const requiredLazyRoutes=["offline-profile","AstrologyAtlasPage","CompatibilityRoute","ConnectionsPage","CodexToolsPage","TimelinePage"];
for(const route of requiredLazyRoutes){
 const matches=list.filter(f=>f.startsWith(route+"-"));
 assert.equal(matches.length,1,"expected one packaged lazy route chunk: "+route);
 assert(lazy.includes("assets/"+matches[0]),"secondary route entered startup graph: "+route);
}
validate(actual);
assert.throws(()=>validate(actual.slice(1)),/missing core dependency/);
assert.throws(()=>validate([...actual,lazy[0]]),/unexpected eager module/);
assert.throws(()=>validate([...actual,actual[0]]),/duplicate preloads/);
console.log(JSON.stringify({packagedModuleCount:deps.size,staticCoreClosureCount:coreClosure.size,htmlEntryClosureCount:alreadyRequested.size,additionalCoreCount:expected.size,htmlEntry,preloadCount:actual.length,expected:[...expected].sort(),actual:[...actual].sort(),nonCoreModules:lazy,requiredLazyRoutes,passed:true,negativeControls:["missing core module","extra lazy module","duplicate tag"]},null,2));
