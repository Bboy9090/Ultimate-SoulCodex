import { existsSync, readFileSync, writeFileSync } from "node:fs";

const manifestPath = "ios/App/CapApp-SPM/Package.swift";
const dependencyReplacements = [
  {
    generated: '.package(name: "CapacitorContacts", path: "../../../node_modules/@capacitor/contacts")',
    cloneReady: '.package(url: "https://github.com/ionic-team/capacitor-contacts.git", exact: "1.0.1")',
  },
  {
    generated: '.package(name: "CapacitorKeyboard", path: "../../../node_modules/@capacitor/keyboard")',
    cloneReady: '.package(url: "https://github.com/ionic-team/capacitor-keyboard.git", exact: "8.0.3")',
  },
  {
    generated: '.package(name: "CapacitorSplashScreen", path: "../../../node_modules/@capacitor/splash-screen")',
    cloneReady: '.package(name: "CapacitorSplashScreen", path: "../Vendor/CapacitorSplashScreen")',
  },
  {
    generated: '.package(name: "CapacitorStatusBar", path: "../../../node_modules/@capacitor/status-bar")',
    cloneReady: '.package(name: "CapacitorStatusBar", path: "../Vendor/CapacitorStatusBar")',
  },
  {
    generated: '.package(name: "CapawesomeCapacitorAppleSignIn", path: "../../../node_modules/@capawesome/capacitor-apple-sign-in")',
    cloneReady: '.package(name: "CapawesomeCapacitorAppleSignIn", path: "../Vendor/CapawesomeCapacitorAppleSignIn")',
  },
];

const productIdentityReplacements = [
  {
    generated: '.product(name: "CapacitorContacts", package: "CapacitorContacts")',
    cloneReady: '.product(name: "CapacitorContacts", package: "capacitor-contacts")',
  },
  {
    generated: '.product(name: "CapacitorKeyboard", package: "CapacitorKeyboard")',
    cloneReady: '.product(name: "CapacitorKeyboard", package: "capacitor-keyboard")',
  },
];

const requiredVendorManifests = [
  "ios/App/Vendor/CapacitorSplashScreen/Package.swift",
  "ios/App/Vendor/CapacitorStatusBar/Package.swift",
  "ios/App/Vendor/CapawesomeCapacitorAppleSignIn/Package.swift",
];

const requiredVendorSources = [
  "ios/App/Vendor/CapacitorStatusBar/Sources/StatusBarPlugin/UIColor.swift",
];

for (const vendorManifest of requiredVendorManifests) {
  if (!existsSync(vendorManifest)) throw new Error(`Vendored Swift package is missing: ${vendorManifest}`);
}

for (const vendorSource of requiredVendorSources) {
  if (!existsSync(vendorSource)) throw new Error(`Vendored Swift source is missing: ${vendorSource}`);
}

let manifest = readFileSync(manifestPath, "utf8");
manifest = manifest.replace(
  "// DO NOT MODIFY THIS FILE - managed by Capacitor CLI commands",
  "// Clone-safe dependency graph. Capacitor sync may regenerate node_modules-backed\n// paths; scripts/patch-capapp-spm-vendored-packages.mjs restores this shape.",
);
for (const { generated, cloneReady } of [...dependencyReplacements, ...productIdentityReplacements]) {
  if (manifest.includes(generated)) manifest = manifest.replace(generated, cloneReady);
  else if (!manifest.includes(cloneReady)) throw new Error(`CapApp-SPM is missing generated or clone-ready declaration: ${generated}`);
}

if (manifest.includes("node_modules/")) throw new Error("CapApp-SPM still contains a clone-time dependency on node_modules.");

for (const { cloneReady } of [...dependencyReplacements, ...productIdentityReplacements]) {
  if (!manifest.includes(cloneReady)) throw new Error(`CapApp-SPM is missing clone-ready declaration: ${cloneReady}`);
}

// Reject drift between npm and every clone-ready native manifest.
const npmManifest = JSON.parse(readFileSync("package.json", "utf8"));
const capacitorVersion = npmManifest.dependencies["@capacitor/core"];
for (const name of ["@capacitor/android", "@capacitor/ios", "@capacitor/cli"]) {
  if ((npmManifest.dependencies[name] ?? npmManifest.devDependencies[name]) !== capacitorVersion) {
    throw new Error(`Capacitor npm version mismatch: ${name}`);
  }
}
for (const [path, source] of [[manifestPath, manifest], ...requiredVendorManifests.map(path => [path, readFileSync(path, "utf8")])]) {
  const match = source.match(/capacitor-swift-pm\.git"\s*,\s*exact:\s*"([^"]+)"/);
  if (match?.[1] !== capacitorVersion) throw new Error(`Capacitor Swift package mismatch in ${path}: expected ${capacitorVersion}, found ${match?.[1] ?? "missing exact pin"}`);
}
writeFileSync(manifestPath, manifest, "utf8");
console.log("Patched CapApp-SPM to use clone-ready Swift package dependencies.");
