// Qualification is not publication. This receipt describes the scope actually executed.
import { writeFileSync } from "node:fs";

const [path, ...extra] = process.argv.slice(2);
const sha = process.env.CANDIDATE_SHA;
const available = process.env.PLAY_CREDENTIALS_AVAILABLE;
const mode = process.env.PLAY_CREDENTIALS_MODE;

const knownMode = mode === "workload_identity_federation" || mode === "legacy_service_account_json";
if (!path || extra.length || !/^[0-9a-f]{40}$/.test(sha ?? "") ||
    !((available === "true" && knownMode) || (available === "false" && mode === "none"))) {
  console.error("Invalid Play handoff input: exact source SHA and consistent credential observations required.");
  process.exitCode = 1;
} else {
  const receipt = [
    `source_sha=${sha}`,
    "production_publish_attempted=false",
    // False means no positive launch qualification was earned by this workflow.
    "production_publish_ready=false",
    "production_publish_deferred=true",
    `production_publish_credentials_available=${available}`,
    `production_publish_auth_mode=${mode}`,
    "production_eligibility_status=NOT_ASSESSED",
    "provider_lifecycle_status=NOT_ASSESSED",
    "reason=Store Candidate qualification never publishes production; submission is deferred until the owner authorizes and completes a separate store-launch process.",
    "",
  ].join("\n");

  // No stale or overwritten success receipt: require a fresh file.
  writeFileSync(path, receipt, { encoding: "utf8", flag: "wx" });
}
