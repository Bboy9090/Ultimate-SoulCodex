import {defineConfig} from "@playwright/test";
// Full-page evidence exceeds the 8192px macOS SwiftShader compositor limit.
// Keep WebGL drawing enabled and use software compositing for the tall screenshot.
const compositorArgs = process.platform === "darwin" ? ["--disable-gpu-compositing"] : [];
export default defineConfig({testDir:".",testMatch:"soul-astral-instruments.spec.mjs",timeout:60000,workers:1,reporter:"line",use:{trace:"retain-on-failure",screenshot:"only-on-failure"},projects:[{name:"chromium-desktop",use:{browserName:"chromium",viewport:{width:1280,height:800},launchOptions:{args:[...compositorArgs,"--enable-webgl","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"]}}},{name:"webkit-small",use:{browserName:"webkit",viewport:{width:320,height:720}}}]});
