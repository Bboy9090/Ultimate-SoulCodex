import {defineConfig} from "@playwright/test";
import {fileURLToPath} from "node:url";
const root=fileURLToPath(new URL("../../",import.meta.url));
export default defineConfig({testDir:".",testMatch:"soul-circle-real.spec.mjs",timeout:120000,workers:1,retries:0,reporter:"line",outputDir:fileURLToPath(new URL("../../test-results/",import.meta.url)),use:{trace:"retain-on-failure",screenshot:"only-on-failure"},webServer:{cwd:root,command:"node --import tsx tests/pwa/soul-circle-real-host.ts",url:"http://127.0.0.1:4178/__test/health",reuseExistingServer:false,timeout:60000},projects:[{name:"chromium-desktop",use:{browserName:"chromium",viewport:{width:1280,height:800}}},{name:"webkit-small",use:{browserName:"webkit",viewport:{width:320,height:720}}}]});
