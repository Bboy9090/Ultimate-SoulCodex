import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { spawnSync } from "node:child_process";

const storeWorkflowPath = ".github/workflows/store-4.0.0-release.yml";
const xcodeParityWorkflowPath = ".github/workflows/xcode-cloud-bootstrap-parity.yml";
const validatorPath = "scripts/validate-mobile-release.mjs";
const iosProjectPath = "ios/App/App.xcodeproj/project.pbxproj";
const iosInfoPlistPath = "ios/App/App/Info.plist";
const iosExportOptionsPath = "ios/App/ExportOptions.plist";
const androidBuildGradlePath = "android/app/build.gradle";
const v4ManifestPath = "client/src/lib/v4ReleaseManifest.ts";

async function text(path: string): Promise<string> {
  return readFile(path, "utf8");
}

function capture(source: string, pattern: RegExp, label: string): string {
  const match = source.match(pattern);
  assert.ok(match?.[1], `${label} must be present`);
  return match[1];
}

test("iOS parity workflow exercises the supported native bootstrap and archive path", async () => {
  const workflow = await text(xcodeParityWorkflowPath);
  assert.match(workflow, /runs-on:\s*macos-15/);
  assert.match(workflow, /node-version:\s*22/);
  assert.match(workflow, /sh ios\/App\/ci_scripts\/ci_post_clone\.sh/);
  assert.match(workflow, /npm run mobile:validate:ios/);
  assert.match(workflow, /xcodebuild[\s\S]*-archivePath[\s\S]*CODE_SIGNING_ALLOWED=NO[\s\S]*archive/);
});

test("iOS parity workflow cannot mask bootstrap, validation, or archive failures", async () => {
  const workflow = await text(xcodeParityWorkflowPath);
  assert.doesNotMatch(workflow, /continue-on-error:\s*true/);
  assert.doesNotMatch(workflow, /\|\| true/);
  assert.match(workflow, /Create unsigned device archive after bootstrap/);
});

test("iOS parity records the exact candidate SHA as a retained artifact", async () => {
  const workflow = await text(xcodeParityWorkflowPath);
  assert.match(workflow, /VITE_RELEASE_SHA:\s*\$\{\{ github\.event\.pull_request\.head\.sha \|\| github\.sha \}\}/);
  assert.match(workflow, /SHA=\$\{CANDIDATE_SHA\}/);
  assert.match(workflow, /unsigned_archive_qualification=passed/);
  assert.doesNotMatch(workflow, /if:\s*always\(\)/);
  assert.match(workflow, /actions\/upload-artifact@v6/);
  assert.match(workflow, /retention-days:\s*90/);
});

test("iOS project binds automatic signing to the canonical Apple team and bundle", async () => {
  const project = await text(iosProjectPath);
  assert.match(project, /CODE_SIGN_STYLE = Automatic;/);
  assert.match(project, /DEVELOPMENT_TEAM = 86NUJ8M3B8;/);
  assert.match(project, /PRODUCT_BUNDLE_IDENTIFIER = app\.soulcodex\.ios;/);
});

test("iOS export remains App Store scoped with the canonical team", async () => {
  const validator = await text(validatorPath);
  const exportOptions = await text(iosExportOptionsPath);
  assert.match(validator, /ios\/App\/ExportOptions\.plist/);
  assert.match(exportOptions, /<key>teamID<\/key>\s*<string>86NUJ8M3B8<\/string>/);
  assert.match(exportOptions, /<key>method<\/key>\s*<string>app-store-connect<\/string>/);
});

test("store workflow constructs and validates both Capacitor native payloads", async () => {
  const workflow = await text(storeWorkflowPath);
  assert.match(workflow, /pull_request:[\s\S]*release\/ios-4\.0\.0-final-truth-fix/);
  assert.match(workflow, /actions\/checkout@v7/);
  assert.match(workflow, /actions\/setup-node@v7/);
  assert.match(workflow, /npm run build:capacitor/);
  assert.match(workflow, /npm run mobile:validate:android/);
  assert.match(workflow, /npm run mobile:validate:ios/);
  assert.match(workflow, /CANDIDATE_SHA:\s*\$\{\{ github\.event\.pull_request\.head\.sha \|\| github\.sha \}\}/);
  assert.match(workflow, /ref:\s*\$\{\{ env\.CANDIDATE_SHA \}\}/);
  assert.match(workflow, /VITE_RELEASE_SHA:\s*\$\{\{ env\.CANDIDATE_SHA \}\}/);
});

test("Google Play qualification requires signed main candidates and records a deferred publishing handoff", async () => {
  const workflow = await text(storeWorkflowPath);
  for (const secret of [
    "ANDROID_KEYSTORE",
    "ANDROID_KEYSTORE_PASSWORD",
    "ANDROID_KEY_ALIAS",
    "ANDROID_KEY_PASSWORD",
  ]) {
    assert.match(workflow, new RegExp(secret));
  }
  assert.match(workflow, /keytool -list/);
  assert.match(workflow, /Detect Google Play publishing credentials/);
  assert.match(workflow, /permissions:[\s\S]*id-token:\s*write/);
  assert.match(workflow, /google-github-actions\/auth@v3/);
  assert.match(workflow, /github-actions\/providers\/github-ultimate-soulcodex/);
  assert.match(workflow, /soulcodex-play-publisher@soul-codex-platform\.iam\.gserviceaccount\.com/);
  assert.match(workflow, /access_token_scopes:\s*https:\/\/www\.googleapis\.com\/auth\/androidpublisher/);
  assert.match(workflow, /id:\s*play/);
  assert.match(workflow, /steps\.play\.outputs\.available/);
  assert.match(workflow, /Google Play credentials unavailable/);
  assert.match(workflow, /Google Play credentials observed/);
  assert.match(workflow, /play_credentials_mode=/);
  assert.match(workflow, /\.\/gradlew --no-daemon bundleRelease/);
  assert.match(workflow, /test -s "\$AAB"/);
  assert.match(workflow, /jarsigner -verify "\$AAB"/);
  assert.match(workflow, /AAB-SHA256\.txt/);
  assert.match(workflow, /RELEASE-CANDIDATE-SHA\.txt/);
  assert.match(workflow, /Require signed Android candidate on main\n\s+if: github\.ref == 'refs\/heads\/main'/);
  assert.match(workflow, /node scripts\/write-play-production-handoff\.mjs google-play-production-handoff\.txt/);
  const handoff = await text("scripts/write-play-production-handoff.mjs");
  assert.match(handoff, /production_publish_attempted=false/);
  assert.match(handoff, /production_publish_deferred=true/);
  assert.match(handoff, /production_publish_ready=false/);
  assert.match(handoff, /production_eligibility_status=NOT_ASSESSED/);
  assert.doesNotMatch(workflow, /Publish signed AAB to Google Play production/);
});

test("native release validation requires inspectable client release identity", async () => {
  const validator = await text(validatorPath);
  for (const key of ["VITE_RELEASE_VERSION", "VITE_RELEASE_SHA", "VITE_API_CONTRACT"]) {
    assert.match(validator, new RegExp(key));
  }
  assert.match(validator, /VITE_RELEASE_SHA cannot be unknown/);
  assert.match(validator, /40-character Git commit SHA/);
  assert.match(validator, /foundation-v4/);
});

test("native distributable versions agree with the canonical release manifest", async () => {
  const manifest = await text(v4ManifestPath);
  const iosInfo = await text(iosInfoPlistPath);
  const iosProject = await text(iosProjectPath);
  const androidGradle = await text(androidBuildGradlePath);

  const releaseVersion = capture(manifest, /releaseVersion:\s*"([^"]+)"/, "manifest releaseVersion");
  const iosVersion = capture(iosInfo, /<key>CFBundleShortVersionString<\/key>\s*<string>([^<]+)<\/string>/, "iOS version");
  const iosBuild = capture(iosInfo, /<key>CFBundleVersion<\/key>\s*<string>([^<]+)<\/string>/, "iOS build");
  const androidVersion = capture(androidGradle, /versionName\s+"([^"]+)"/, "Android version");
  const androidBuild = capture(androidGradle, /versionCode\s+(\d+)/, "Android build");

  // Release policy: the web/backend manifest stays on its own version while native
  // distributables advance patch releases within the same major.minor line.
  const [manifestMajor, manifestMinor, manifestPatch] = releaseVersion.split(".").map(Number);
  for (const nativeVersion of [iosVersion, androidVersion]) {
    const [major, minor, patch] = nativeVersion.split(".").map(Number);
    assert.equal(major, manifestMajor, `native ${nativeVersion} must share the manifest major version`);
    assert.equal(minor, manifestMinor, `native ${nativeVersion} must share the manifest minor version`);
    assert.ok(patch >= manifestPatch, `native ${nativeVersion} must not trail manifest ${releaseVersion}`);
  }
  assert.equal(iosVersion, androidVersion, "iOS and Android native versions must agree");
  assert.match(iosProject, new RegExp(`MARKETING_VERSION = ${iosVersion.replaceAll(".", "\\.")};`));
  assert.match(iosProject, new RegExp(`CURRENT_PROJECT_VERSION = ${iosBuild};`));
  assert.ok(Number(iosBuild) >= 4_000_004);
  assert.ok(Number(androidBuild) >= 4_000_004);
  assert.match(manifest, /apiContract:\s*"foundation-v4"/);
});


test("release evidence gates explicitly checkout and prove the candidate, not the PR merge ref", async () => {
  for (const path of [
    ".github/workflows/diamond-way-synthesis-gate.yml",
    ".github/workflows/device-security-data-integrity-gate.yml",
    ".github/workflows/accessibility-device-acceptance-gate.yml",
    xcodeParityWorkflowPath,
  ]) {
    const workflow = await text(path);
    assert.ok(workflow.includes("CANDIDATE_SHA: ${{ github.event.pull_request.head.sha || github.sha }}"), path);
    assert.ok(workflow.includes("ref: ${{ env.CANDIDATE_SHA }}"), path);
    const proof = 'test "$(git rev-parse HEAD)" = "$CANDIDATE_SHA"';
    assert.equal(workflow.split(proof).length - 1, 2, path);
    assert.ok(workflow.includes('echo "SHA=$CANDIDATE_SHA"') || workflow.includes('echo "SHA=${CANDIDATE_SHA}"'), path);
    assert.doesNotMatch(workflow, /echo "SHA=\$\{?GITHUB_SHA/);
  }
  const security = await text(".github/workflows/device-security-data-integrity-gate.yml");
  assert.match(security, /run: npm audit --omit=dev --audit-level=moderate/);
  assert.match(security, /run: npm audit --audit-level=high/);
});


test("December 2026 dependency advisory fixes remain in the installed lock graph", async () => {
  const manifest = JSON.parse(await text("package.json"));
  const lock = JSON.parse(await text("package-lock.json"));
  const minimums = { protobufjs: [7, 6, 6], semver: [7, 8, 6], vite: [8, 3, 7] } as const;
  for (const [name, minimum] of Object.entries(minimums)) {
    const entries = Object.entries(lock.packages as Record<string, { version?: string }>).filter(
      ([path]) => path === "node_modules/" + name || path.endsWith("/node_modules/" + name),
    );
    assert.ok(entries.length, name + " must be present in the lock");
    for (const [path, entry] of entries) {
      const match = entry.version?.match(/^(\d+)\.(\d+)\.(\d+)$/);
      assert.ok(match, path + " must have a stable release version");
      const actual = match.slice(1).map(Number);
      const firstDifference = actual.findIndex((value, index) => value !== minimum[index]);
      assert.ok(firstDifference === -1 || actual[firstDifference] > minimum[firstDifference],
        path + " must resolve at least the advisory-patched version " + minimum.join("."));
    }
  }
  assert.equal(manifest.devDependencies.vite, lock.packages["node_modules/vite"].version,
    "The pinned Vite manifest must match its resolved lock version");
});

test("store iOS qualification refuses obsolete SDKs and mismatched archive provenance", async () => {
  const workflow = await text(storeWorkflowPath);
  const ios = workflow.slice(workflow.indexOf("  ios-store-validation:"));
  assert.match(ios, /runs-on:\s*xcode-27/);
  assert.match(ios, /XCODE=\/Applications\/Xcode_27\.app/);
  assert.match(ios, /sudo xcode-select -s "\$XCODE\/Contents\/Developer"/);
  assert.match(ios, /xcodebuild -version/);
  assert.match(ios, /xcrun --sdk iphoneos --show-sdk-version/);
  assert.ok(ios.indexOf("Select reviewed Xcode and device SDK") < ios.indexOf("Build iOS Simulator release"));
  assert.match(ios, /Print :DTSDKName/);
  assert.ok(ios.indexOf("Print :DTSDKName") < ios.indexOf("Record iOS qualification state"));
  assert.match(ios, /CODE_SIGNING_ALLOWED=NO/);
  assert.match(ios, /echo "xcodeVersion=\$\{IOS_XCODE_VERSION\}"/);
  assert.match(ios, /echo "deviceSdkVersion=\$\{IOS_DEVICE_SDK_VERSION\}"/);
  assert.match(ios, /echo "archivedSdkName=\$\{IOS_ARCHIVED_SDK_NAME\}"/);

  // Execute the actual Bash guard statements with synthetic version metadata.
  // No Xcode, packaging, signing or archive inspection is simulated as real proof.
  const guards = ios.split("\n").map(line => line.trim()).filter(line =>
    line.startsWith('[[ "$XCODE_VERSION"') ||
    line.startsWith('test "${XCODE_VERSION%%.*}"') ||
    line.startsWith('[[ "$SDK_VERSION"') ||
    line.startsWith('test "${SDK_VERSION%%.*}"') ||
    line.startsWith('test "$ARCHIVED_SDK_NAME"'));
  assert.equal(guards.length, 5, "must enforce both toolchain versions and actual archive SDK");
  for (const [xcode, sdk, archive, valid] of [
    ["27.0", "27.0", "iphoneos27.0", true],
    ["26.5", "26.5", "iphoneos26.5", true],
    ["16.4", "18.5", "iphoneos18.5", false],
    ["16.4", "27.0", "iphoneos27.0", false],
    ["27.0", "18.5", "iphoneos18.5", false],
    ["27.0", "27.0", "iphoneos18.5", false],
    ["27.0", "27.0", "iphonesimulator27.0", false],
    ["27.0", "27.0", "", false],
    ["27.0", "invalid", "iphoneosinvalid", false],
  ] as const) {
    const result = spawnSync("bash", ["-c", "set -euo pipefail\n" + guards.join("\n")], {
      env: { ...process.env, XCODE_VERSION: xcode, SDK_VERSION: sdk,
        IOS_DEVICE_SDK_VERSION: sdk, ARCHIVED_SDK_NAME: archive }, encoding: "utf8",
    });
    assert.equal(result.error, undefined, result.error?.message);
    if (valid) assert.equal(result.status, 0, `${xcode} / ${sdk} / ${archive}: ${result.stderr}`);
    else assert.notEqual(result.status, 0, `${xcode} / ${sdk} / ${archive} must be refused`);
  }
});
