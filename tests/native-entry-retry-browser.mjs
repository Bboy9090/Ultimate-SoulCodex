// Real browser regression against the freshly built Capacitor web payload.
// External APIs are isolated anonymous fixtures; this is not a native-device test.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { once } from 'node:events';
import { createRequire } from 'node:module';
const require = createRequire(process.env.PLAYWRIGHT_RESOLVE_FROM || import.meta.url);
const { chromium, webkit } = require('playwright');
const root = path.resolve(process.argv[2] || 'dist/public');
const entry = fs.readdirSync(path.join(root,'assets')).filter(f => /^appEntry-[\w-]+\.js$/.test(f));
assert.equal(entry.length,1,'exactly one bundled entry');
const localPath = '/assets/'+entry[0];
const swift = fs.readFileSync('ios/App/App/SoulCodexBridgeViewController.swift','utf8');
const readiness = swift.match(/let readinessSource = """\n([\s\S]*?)\n\s*"""/)?.[1];
assert(readiness,'native readiness source missing');
const seen=[]; let fail=false;
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.svg':'image/svg+xml','.json':'application/json','.webmanifest':'application/manifest+json'};
const server=http.createServer((req,res)=>{
  const url=new URL(req.url,'http://localhost');
  if (url.pathname===localPath) {
    seen.push({url:url.pathname+url.search,status:fail?503:200});
    if(fail){res.writeHead(503,{'Content-Type':'text/javascript','Cache-Control':'no-store'});return res.end('');}
  }
  const file=path.resolve(root,'.'+(url.pathname==='/'||url.pathname==='/create'||url.pathname==='/start'?'/index.html':url.pathname));
  if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);return res.end();}
  res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'});res.end(fs.readFileSync(file));
});
server.listen(0,'127.0.0.1');await once(server,'listening');
const origin='http://127.0.0.1:'+server.address().port;
async function run(name,engine){
  let browser; const report={engine:name,cases:[]};
  try {
    browser=await engine.launch(name==='chromium'&&process.env.CHROME_BIN?{executablePath:process.env.CHROME_BIN}:{});
    const unexpectedRetryURLs=[];
    const ctx=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});
    await ctx.route('**/*',r=>{
      if(new URL(r.request().url()).origin===origin)return r.continue();
      if(new URL(r.request().url()).hostname==='invalid.example') unexpectedRetryURLs.push(r.request().url());
      return r.fulfill({status:r.request().method()==='OPTIONS'?204:401,headers:{'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Credentials':'true','Access-Control-Allow-Headers':'*','Access-Control-Allow-Methods':'GET, POST, OPTIONS','Content-Type':'application/json'},body:r.request().method()==='OPTIONS'?'':'{"message":"anonymous regression fixture"}'});
    });
    // The page is a browser stand-in for WK's DOM-level readiness signal only.
    await ctx.addInitScript({content:`window.__s4hReadySignals=[]; window.webkit={messageHandlers:{soulCodexApplicationReady:{postMessage:x=>window.__s4hReadySignals.push(x)}}}; document.addEventListener('DOMContentLoaded',()=>{${readiness}}, {once:true});`});
    const page=await ctx.newPage();
    const form=page.getByTestId('input-name'), next=page.getByTestId('button-onboarding-next');
    const ready=async()=>{await form.waitFor({state:'visible',timeout:25000});await next.waitFor({state:'visible',timeout:10000});await page.waitForFunction(()=>document.documentElement.dataset.soulcodexModule==='loaded'&&document.documentElement.dataset.soulcodexBoot==='ready'&&window.__s4hReadySignals.includes('onboarding'),null,{timeout:18000});assert.equal(await page.evaluate(()=>window.__SOULCODEX_BOOT_READY__),true);assert.equal(await page.evaluate(()=>sessionStorage.getItem('soulcodex.retryEntry')),null);};
    seen.length=0;fail=false;await page.goto(origin,{waitUntil:'commit'});await ready();assert(seen.some(x=>x.url===localPath&&x.status===200));assert(!seen.some(x=>x.url.includes('?retry=')));report.cases.push('normal startup: app ready; no retry URL');
    await page.evaluate(()=>sessionStorage.setItem('soulcodex.retryEntry','https://invalid.example/evil.js'));seen.length=0;await page.reload({waitUntil:'commit'});await ready();assert(!seen.some(x=>x.url.includes('?retry=')));assert.deepEqual(unexpectedRetryURLs,[]);report.cases.push('untrusted storage value ignored and consumed');
    await ctx.close();
    // Fresh context prevents a healthy entry from satisfying the failure control.
    const failingCtx=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});
    await failingCtx.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.fulfill({status:r.request().method()==='OPTIONS'?204:401,headers:{'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Credentials':'true','Access-Control-Allow-Headers':'*','Access-Control-Allow-Methods':'GET, POST, OPTIONS','Content-Type':'application/json'},body:r.request().method()==='OPTIONS'?'':'{"message":"anonymous regression fixture"}'}));
    await failingCtx.addInitScript({content:`window.__s4hReadySignals=[]; window.webkit={messageHandlers:{soulCodexApplicationReady:{postMessage:x=>window.__s4hReadySignals.push(x)}}}; document.addEventListener('DOMContentLoaded',()=>{${readiness}}, {once:true});`});
    const f=await failingCtx.newPage();const retryButton=f.getByRole('button',{name:'Reload Soul Codex'});
    async function rejectFailed(){await retryButton.waitFor({state:'visible',timeout:22000});assert.equal(await f.evaluate(()=>window.__SOULCODEX_BOOT_READY__),false);assert.deepEqual(await f.evaluate(()=>window.__s4hReadySignals),[]);assert.equal(await f.getByTestId('input-name').count(),0);}
    fail=true;seen.length=0;await f.goto(origin,{waitUntil:'commit'});await rejectFailed();assert(seen.some(x=>x.status===503));report.cases.push('503: error UI, no onboarding or readiness signal');
    // One failed manual reload followed by an actual recovery.
    await retryButton.click();await rejectFailed();assert(seen.some(x=>x.status===503&&x.url.includes('?retry=')));report.cases.push('persistent 503 still rejected after explicit retry');
    fail=false;await retryButton.click();await f.getByTestId('input-name').waitFor({state:'visible',timeout:25000});await f.getByTestId('button-onboarding-next').waitFor({state:'visible',timeout:10000});await f.waitForFunction(()=>document.documentElement.dataset.soulcodexModule==='loaded'&&document.documentElement.dataset.soulcodexBoot==='ready'&&window.__s4hReadySignals.includes('onboarding'),null,{timeout:18000});assert.equal(await f.evaluate(()=>window.__SOULCODEX_BOOT_READY__),true);assert.equal(await f.evaluate(()=>sessionStorage.getItem('soulcodex.retryEntry')),null);assert(seen.some(x=>x.status===200&&x.url.includes('?retry=')));report.cases.push('recovered: fresh entry request, real visible onboarding, readiness signal');
    const urls=seen.filter(x=>x.url.includes('?retry=')).map(x=>x.url);assert(new Set(urls).size>=2,'new attempt must not reuse failed retry URL');report.entryRequests=[...seen];await failingCtx.close();
    console.log(JSON.stringify(report));
  }finally{await browser?.close();}
}
try{for(const [name,engine] of Object.entries({chromium,webkit})){await run(name,engine);}}finally{server.close();}
