import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: ".",
  testMatch: ["archetype-ascension.spec.mjs", "archetype-ascension-native-file-probe.spec.mjs"],
  timeout: 120000,
  use: { baseURL: "http://127.0.0.1:4173", trace: "retain-on-failure", screenshot: "only-on-failure" },
  projects: [
    {name:"chromium", use:{browserName:"chromium"}},
    {name:"webkit", use:{browserName:"webkit"}},
  ],
  webServer: {
    command: "node static-server.mjs",
    url: "http://127.0.0.1:4173/manifest.webmanifest",
    reuseExistingServer: false,
    timeout: 30000,
  },
});
