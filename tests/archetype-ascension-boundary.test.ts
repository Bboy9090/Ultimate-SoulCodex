import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
const root = process.cwd();
const ignored = new Set(["node_modules","dist","build","coverage",".git","__tests__"]);
function files(dir:string):string[] {
  return readdirSync(dir,{withFileTypes:true}).flatMap(entry=>{
    const path=join(dir,entry.name);
    if(entry.isDirectory()) return ignored.has(entry.name)?[]:files(path);
    return entry.isFile()&&/\.(tsx?|jsx?|mjs|cjs)$/.test(entry.name)&&! /\.(test|spec)\./.test(entry.name)?[path]:[];
  });
}
test("Ascension imports are confined to the standalone tools and history module",()=>{
  const allowed=new Set(["client/src/components/ArchetypeAscension.tsx","client/src/pages/CodexToolsPage.tsx","shared/archetype-ascension-history.ts"]);
  const seen=new Set<string>();
  for(const path of ["client/src","server","shared","packages"].flatMap(p=>files(join(root,p)))){
    const contents=readFileSync(path,"utf8");
    if(/\b(?:from\s*|import\s*\(\s*|import\s*|require\s*\(\s*)["'][^"']*(?:archetype-ascension|ArchetypeAscension)[^"']*["']/.test(contents)){
      const rel=relative(root,path).replaceAll("\\","/");
      assert.ok(allowed.has(rel),`Ascension unexpectedly imported by ${rel}`);
      seen.add(rel);
    }
  }
  assert.deepEqual([...seen].sort(),[...allowed].sort());
});
test("private reflection history contains no network, browser-storage or core-reading writers",()=>{
  for(const path of ["client/src/components/ArchetypeAscension.tsx","shared/archetype-ascension-history.ts","shared/archetype-ascension.ts"]){
    const contents=readFileSync(join(root,path),"utf8");
    assert.doesNotMatch(contents,/\b(?:fetch|localStorage|sessionStorage|indexedDB|apiFetch|sendBeacon|XMLHttpRequest)\b/);
  }
});

// This narrower candidate must not quietly reintroduce the unqualified file
// picker, direct clipboard read, or file-reading API into its product surface.
test("paste-only candidate omits native picker and automated clipboard reads",()=>{
  const source=readFileSync(join(root,"client/src/components/ArchetypeAscension.tsx"),"utf8");
  assert.doesNotMatch(source,/type=["']file["']|\bFileReader\b|navigator\.clipboard|\.files\?/);
  assert.match(source,/Direct file selection is not available here/);
  assert.match(source,/setHistory\(parseHistory\(input\.value,new Date\(\)\)\)/);
  assert.match(source,/if\(!input\|\|!importConsent\|\|history\.length\|\|importing\.current\) return/);
});
