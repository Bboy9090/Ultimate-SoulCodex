# Soul Codex Store Submission Packet

Maintained for Soul Codex 4.1.3 mobile update candidates (current web/backend package release line remains 4.1.0). Product contracts and suggested copy are versioned here; store-console and binary status must be read from dated provider receipts, not assumed from this packet.

Release authority is intentionally not hard-coded in this document. At submission time, use the exact-head GitHub Actions release receipt/artifact for the candidate being uploaded and verify its SHA matches the signed binary and deployed backend identity.

This is the canonical operator checklist for App Store Connect and Google Play Console. Store answers must be rechecked whenever data collection, third-party services, authentication, payments, or native permissions change.

## Current Android source candidate — 2026-12-01

Current `main` has advanced materially beyond the November 19 binaries. The November Android `4.1.3 / 4000021` release remains valid historical Play Alpha evidence, but that versionCode has already been consumed and cannot identify a new binary. `4000022` remains reserved for the isolated Android sandbox-qualification artifact. Therefore the next normal Google Play candidate is **Android 4.1.3 / versionCode `4000023`**.

This is a **source candidate only** until an exact-head Store Candidate run builds and signs it and Google Play independently validates or accepts that exact AAB. Do not relabel the November 19 `4000021` provider receipts as evidence for `4000023`. iOS remains `4.1.3 / 4000017` at the source-project level until a newer Apple build identity is intentionally assigned.

## 4.1.3 New Candidate — 2026-11-18

Status as of 2026-11-19: the Android candidate has been **committed to Google Play Alpha closed testing through the Play API** (receipts below). The iOS candidate has a **signed IPA built in CI but no App Store Connect upload, TestFlight processing receipt, or public release**. Source assignments and CI builds alone are not provider acceptance. The new Android candidate is **4.1.3 / versionCode 4000021**, bundle ID `soulcodex.app`; the isolated Android sandbox qualification artifact uses **versionCode 4000022** and must never be submitted as production. The iOS candidate is **4.1.3 / build 4000017**, bundle ID `app.soulcodex.ios`. Both codes remain subject to provider-side uniqueness and must be checked against live consoles before any submission; local source assignments alone are not provider acceptance evidence.

Release contents: the verified current-main birth-input binding repairs, server-separated sandbox/production subscription grants, native sandbox diagnostic recovery, updated cosmic interaction styling, and stricter decimal latitude/longitude provenance. Historical store approvals, previously signed IPA/AAB checksums, and 4.1.2 provider receipts remain historical and **must not** be relabeled as 4.1.3 results.

Qualification gates: exact-head ten-workflow source and signed native build checks; independent real-device first paint and accessibility; zodiac cusp/DST/polar/unknown-birth-time, saved chart migration and genuine evidence provenance; Android/Apple console metadata; real Apple StoreKit and Google Play monthly/annual purchase, verify, restore, revocation/expiry; confirmed Google Play tester counts and approval. Keep both production native billing flags off until genuine provider evidence. No AWS/GCP paid resources.

### 4.1.3 provider receipts (2026-11-19)

| Item | Evidence | Result |
|---|---|---|
| Android signed AAB, versionCode `4000021` | Store Candidate run `44425126476` on `main`; Android artifact ID `14484212049` | release-gates, android-store and ios-store-validation jobs passed; signed AAB build and verify steps passed |
| Play validate | upload workflow run `44426486159`; receipt artifact `14484597080` | `validated_not_committed` |
| Play commit to Alpha closed testing | upload workflow run `44426762022`; receipt artifact `14484836702`; `confirm` was `closed-testing 4000021` | `committed_to_closed_testing` |
| iOS signed IPA, 4.1.3 / build `4000017` | iOS Native Load & Signed Store IPA workflow run `44425126284` on the same `main` commit; IPA artifact ID `14483624117` | simulator launch (iPhone and iPad), signing, and exported-IPA identity and signature checks passed |
| iOS upload to App Store Connect | none | **no upload, processing, or TestFlight receipt exists** |

Boundaries: the Play outcomes are read from the run logs (`Receipt written ... outcome=`); the receipt JSON files were not opened. They are API acceptance receipts, not Play Console observations, so Google's review state and tester availability for `4000021` are unverified. The IPA identity (4.1.3 / `4000017`) is what the workflow's verification step asserts and passed; the receipt file inside the artifact was not opened. The IPA is a CI artifact only: nothing here shows it was uploaded to Apple or accepted by Apple. Production, the billing catalog, and native billing flags were not touched.

---
## 4.1.2 Candidate Status

Google Play validation run `44015139712` rejected Android versionCode `4000018` with provider error `Version code 4000018 has already been used`. No 4.1.2 release was committed by that failed run. The current Android candidate advances to `4000019` and must independently pass provider validation and closed-testing commit. Historical 4.1.1 Play receipts remain unchanged.


The 4.1.2 candidate uses Android versionCode `4000019` and iOS build `4000016`. These are **new source/build identities only**, not evidence of a Google Play edit, Apple TestFlight processing, App Store approval, or public production availability. Do not assume previous `4.1.1` store upload receipts cover this candidate. For a claim of upload/publishing, preserve the exact commit SHA, bundle checksum, workflow source run, provider receipt, and active track.

### 4.1.2 provider receipts (2026-11-17)

| Item | Evidence | Result |
|---|---|---|
| Android signed AAB, versionCode `4000019` | Store Candidate run `44016570663` on `main`; Android artifact ID `14299800434` | build, signature and manifest-permission steps passed |
| Play validate | upload workflow run `44017152617`; receipt artifact `14298299480` | `validated_not_committed` |
| Play commit to Alpha closed testing | upload workflow run `44017322804`; receipt artifact `14299466780`; `confirm` was `closed-testing 4000019` | `committed_to_closed_testing` |
| Play validate repeated afterwards | upload workflow run `44021913868`; receipt artifact `14300749613` | failed: HTTP 403, `Version code 4000019 has already been used`; nothing committed by this run |
| iOS signed IPA, 4.1.2 / build `4000016` | iOS Native Load workflow run `44014945094` on the commit that merged #675; IPA artifact ID `14298444854` | simulator launch (iPhone and iPad), signing, and exported-IPA identity and signature checks passed |
| iOS upload to App Store Connect | none | **no upload, processing, or TestFlight receipt exists** |

Boundaries: the Play outcomes are read from the run logs (`Receipt written ... outcome=`); the receipt JSON files were not opened. They are API acceptance receipts, not Play Console observations, so Google's review state and tester availability for `4000019` are unverified. The repeated validation failure is the response Play gives for a version code that was already committed. #676 changed only the Android versionCode after the IPA was built, so the iOS source is unchanged since that IPA. A first run of the iOS workflow on `main` failed the iPhone first-paint check (the iPad passed) and a single retry passed; the cause of the first failure was not established. The IPA is a CI artifact only: nothing here shows it was uploaded to Apple or accepted by Apple.

## Product Identity

| Field | Final value |
|---|---|
| App name | Soul Codex |
| iOS bundle ID | `app.soulcodex.ios` |
| App Store numeric ID | `6764221944` |
| Android application ID | `soulcodex.app` |
| Android release candidate | 4.1.3 / versionCode 4000023 (current source candidate; not yet uploaded or accepted by Play). Historical 4.1.3 / 4000021 was committed to Alpha closed testing on 2026-11-19 and remains separate provider evidence. |
| iOS source project release | 4.1.3 / build 4000017 (signed IPA built in CI, run `44425126284`; not uploaded; App Store Connect processing not confirmed) |
| Primary category | Lifestyle |
| Secondary iOS category | Entertainment |
| Intended audience | 13+ |
| Backend/runtime origin | Railway deployment — qualification tracked separately from store-review URLs |
| Privacy policy | https://bboy9090.github.io/Ultimate-SoulCodex/privacy/ |
| Support | https://bboy9090.github.io/Ultimate-SoulCodex/support/ |
| Account deletion | https://bboy9090.github.io/Ultimate-SoulCodex/account-deletion/ |
| Contact email | `support@soulcodex.app` |
| Privacy email | `privacy@soulcodex.app` |

## Final Store Copy

### Subtitle — iOS

`Know How You're Wired`

### Promotional text — iOS

`One clear blueprint across astrology, numerology, Human Design, daily timing, compatibility, and behavioral patterns.`

### Short description — Google Play

`Astrology, numerology, and Human Design synthesized into one clear reading.`

### Full description

Soul Codex maps your personality patterns using astrology, numerology, Human Design, timing, and behavioral analysis — in plain language you can actually use.

Not a pile of disconnected horoscopes. One sharp, integrated reading that explains how you think, react, and relate.

What you get:

- Your Soul Archetype — one identity synthesis across multiple systems
- Sun, Moon, and Rising sign analysis
- Life Path number and personal-year timing
- Human Design type, authority, and profile
- Daily personalized guidance based on your chart and current timing
- Compatibility readings showing where two people naturally match or clash
- An AI Soul Guide that answers questions using your profile context

How it works:

1. Enter your birth data. Date is required; time and location improve precision.
2. Answer a few questions about decisions, stress, energy, and relationships.
3. Soul Codex blends the systems into one reading.
4. Explore your archetype, patterns, daily signal, compatibility, and growth direction.

What makes it different:

- It clearly labels uncertainty instead of guessing when birth details are missing.
- It synthesizes multiple systems instead of presenting disconnected results.
- It uses direct language instead of burying the reading in jargon.
- It is free to start, with no account required for the initial experience.

Soul Codex is intended for self-reflection and entertainment. It does not provide medical, legal, financial, or other professional advice.

Terms of Use (EULA): https://www.apple.com/legal/internet-services/itunes/dev/stdeula/

### iOS keywords

`astrology,numerology,human design,birth chart,personality,zodiac,compatibility,daily reading`

## iOS subscription metadata gate

Include the Terms of Use (EULA) link above in the App Description for every enabled App Store localization. Verify that the saved live description contains the link before submitting or resubmitting an app with auto-renewable subscriptions. A privacy-policy URL alone does not satisfy this requirement.

Apple's October 24, 2026 Guideline 3.1.2 rejection identified this exact missing metadata. The live English (U.S.) description was corrected on October 28 and build 346 was resubmitted. Future uploads must preserve the correction. If custom terms are introduced, configure the custom EULA in App Store Connect and reconcile this packet before submission.

## Asset Inventory

| Asset | Repository path | Status |
|---|---|---|
| App Store icon | `store-assets/app-store-icon-1024.png` | Ready: 1024×1024 RGB PNG, no alpha |
| Play Store icon | `store-assets/play-store-icon-512.png` | Ready: 512×512 RGB PNG, no alpha |
| Play feature graphic | `store-assets/play-feature-graphic-1024x500.png` | Ready after RGB normalization: 1024×500 PNG, no alpha |
| iPhone screenshots | Not captured | Required |
| Android phone screenshots | Not captured | Required |
| iPad screenshots | Not captured | Required only if iPad remains supported |

## Screenshot Capture Plan

Use real screens from the final native build. Do not place claims in the artwork that the app cannot demonstrate.

| Order | Screen | Caption |
|---|---|---|
| 1 | Onboarding / start | Know How You're Wired |
| 2 | Profile / blueprint | One Blueprint. Every System. |
| 3 | Today | Your Daily Signal |
| 4 | Compatibility | See Where You Match — and Clash |
| 5 | Soul Guide | Ask From Your Actual Profile |

Capture at least five portrait phone screenshots. Avoid real names, email addresses, precise birth details, or private journal content in the demo profile.

## Google Play Data Safety Draft

This draft reflects the final release line and the checked-in privacy policy. Confirm the live Play Console wording against current production behavior before submitting it.

### High-level answers

| Question | Draft answer |
|---|---|
| Does the app collect or share required user-data categories? | Yes, it collects data needed for app functionality. |
| Is all user data encrypted in transit? | Yes, production traffic uses HTTPS. |
| Can users request deletion? | Yes, in Settings and through the public deletion URL. |
| Is data used for advertising? | No. |
| Is data used for tracking across apps or websites? | No. |
| Is collected data sold? | No. |

### Data categories

| Play category | Collected | Shared | Purpose / notes |
|---|---:|---:|---|
| Name | Yes | No* | Optional profile identity and app functionality |
| Email address | Yes | No* | Optional account, Apple/Google/email authentication, support, and deletion verification |
| User IDs | Yes | No* | Account or anonymous session operation |
| Approximate location | Yes | No* | User-entered birth location for chart calculation; not live device location |
| Other personal information | Yes | No* | Birth date/time and behavioral responses used for personalized readings |
| Other user-generated content | Yes | No* | Journal, profile context, compatibility inputs, and Soul Guide prompts |
| App interactions | Yes | No | Session/usage history needed to operate and improve app functionality |
| Diagnostics | Yes | No* | Request logs and error details used for security and troubleshooting |
| Purchase history | Yes | No* | Store or hosted-payment transaction and subscription state used for entitlement verification, restore, refunds/revocations, fraud prevention, and support |

`*` Google or Apple may process sign-in data when the user explicitly selects those identity-provider buttons. Some requested profile context or prompts may also be processed by contracted AI or infrastructure service providers solely to deliver app functionality. Confirm that each transfer qualifies for Google Play's service-provider exception before selecting “not shared.”

### Not currently collected for the native store app

- Advertising data
- Contacts or address book
- Photos or videos
- Audio files or voice recordings
- Precise/live device location
- Health or fitness data
- SMS, call logs, or device contacts
- Payment card or bank information

## Public Apple privacy-category reconciliation — November 10, 2026

A fresh public App Store listing inspection shows **Data Linked to You**, including
**Location → Precise Location** under both personalization and app functionality.
This **conflicts with the checked-in declaration that the native app does not
collect precise/live device location**. The public metadata is not evidence that
the binary actually accesses device GPS. Do not blindly add a precise-location
permission or change the store declaration to match it: inspect the submitted
binary, installed plugins, network payloads, and App Store Connect responses,
then remove any inaccurate category or amend app disclosures with evidence.

The public listing also continues to link the older Railway privacy route and
displays a 9+ badge. The documented 13+ audience is product intent; Apple owns
the age-rating decision. **All three items require live App Store Connect
reconciliation**, separately from Google Play tester participation. The
public read-only audit records observed differences, not an approval verdict.

## App Store Privacy Draft

Live-storefront reconciliation receipt: [V4_1_APP_STORE_LIVE_DISCLOSURE_READINESS_2026-10-13.md](../governance/release-audits/V4_1_APP_STORE_LIVE_DISCLOSURE_READINESS_2026-10-13.md). That receipt records public storefront observations only and does not claim private App Store Connect product state.

The checked-in `PrivacyInfo.xcprivacy` currently declares these linked, non-tracking categories for app functionality:

- Name
- Email address
- User ID
- Coarse location
- Sensitive information
- Other user content
- Purchase history

The app declares no tracking and no tracking domains. Reconcile this declaration with App Store Connect after the final archive is produced. The live App Store privacy answers must not remain at “Data Not Collected” for a 4.1 build that transmits account/profile information or receives purchase/subscription state.

## Content Rating Draft

- Target age: 13+
- No gambling or contests
- No simulated gambling
- No graphic violence
- No sexual content or nudity supplied by the app
- No unrestricted public user-to-user communication
- AI-generated spiritual and self-reflection content is present
- Metaphysical themes and horoscope-style material are present

Complete the live questionnaires from the final shipped behavior; the stores determine the final rating.

## Current Release Evidence

- Final candidate SHA: take this from the successful exact-head Store Candidate / hardening receipt immediately before submission; do not copy a historical SHA from this document.
- Current Android source identity: `4.1.3 / 4000023`. This is not a Play upload receipt; the exact signed AAB SHA and source SHA must come from a new successful Store Candidate run before provider validation.
- Railway production deployment: verify the live `/health` release SHA matches that exact candidate before submission.
- Static store-review legal/support host: `bboy9090.github.io/Ultimate-SoulCodex` (GitHub Pages, HTTPS verified)
- Android 4.1.0 / versionCode `4000016`: uploaded to Google Play **Alpha closed testing** on November 8, 2026, according to the release tracker and Play edit receipt. This is not a production release. New signed Store Candidate artifacts built from later commits do not automatically replace the uploaded closed-test binary.
- Android 4.1.1 / versionCode `4000017`: committed to the Google Play **Alpha closed testing** track on November 16, 2026 through the Play Developer API (GitHub Actions run `43956396804`, receipt artifact ID `14272337326`, outcome `committed_to_closed_testing`). The uploaded file is the signed AAB built by Store Candidate run `43948457688` (Android artifact ID `14266711111`); the candidate SHA is recorded in that run and in `governance/PROJECT_STATUS.md`. This is not a production release. The receipt records that the API accepted the commit; Google's review state and tester availability have not been read from Play Console.
- Android 4.1.2 / versionCode `4000019`: committed to the Google Play **Alpha closed testing** track on November 17, 2026 through the Play Developer API (GitHub Actions run `44017322804`, receipt artifact ID `14299466780`, outcome `committed_to_closed_testing`; signed AAB from Store Candidate run `44016570663`, Android artifact ID `14299800434`). This is not a production release, and Play Console state has not been read.
- Android 4.1.3 / versionCode `4000021`: committed to the Google Play **Alpha closed testing** track on November 19, 2026 through the Play Developer API (GitHub Actions run `44426762022`, receipt artifact ID `14484836702`, outcome `committed_to_closed_testing`; signed AAB from Store Candidate run `44425126476`, Android artifact ID `14484212049`). This is not a production release, and Play Console state has not been read.
- Android release artifact ID and AAB checksum: take these from the successful exact-head GitHub Actions artifact/receipt; do not hard-code them into the source tree because the release payload embeds the source SHA.
- Android app-owned manifest requests `android.permission.INTERNET`; merged store builds also include framework/billing permissions such as network state, Play Billing/license, and an app-scoped dynamic-receiver permission. `READ_CONTACTS` and `WRITE_CONTACTS` are explicitly removed from the merged manifest; Android contact import falls back to manual entry.
- iOS simulator Release and generic-device archive qualification: passed
- App Store listing: Soul Codex, numeric ID `6764221944`
- Google Play developer account: active at `harebugz23@gmail.com`
- Google Play publishing uses a separate **keyless Workload Identity Federation** publisher. It does not require a long-lived `GOOGLE_PLAY_SERVICE_ACCOUNT_JSON` key. The publishing workflow must preserve its closed-test/explicit-release boundaries; a green build does not authorize or prove a production upload.

## Remaining Store-Owner Gates

These are outstanding qualification steps, **not instructions to recreate the app or re-upload an already committed Alpha release**.

1. Capture final Android phone screenshots from an actual approved build and verify the screenshot content matches the submitted binary.
2. Complete physical-device Android onboarding, sign-in, offline, entitlement and navigation smoke tests. Native purchase/restore requires its own provider-backed qualification before enabling billing.
3. In Play Console, verify the **existing** `soulcodex.app` Alpha closed-test releases (`4000016`, and `4000017` committed through the API on November 16), confirm which one Play currently serves to testers, preserve its actual binary/track receipt and confirm the currently published test listing metadata. Do not confuse a later successful CI Store Candidate with an automatically uploaded Play release.
4. Reconcile Play Data Safety, app access, content rating, target audience, ads, and privacy declarations against the exact active release and provider contracts.
5. Maintain the verified GitHub Pages privacy, support and account-deletion URLs. Backend/runtime qualification remains independent of the legal-host status.
6. Complete the Play Console production-access qualification required for this account through genuine opted-in participation and qualifying duration. The latest provider-confirmed count on November 8 was **1 opted-in tester**; a configured tester email list is not an opt-in count. This external gate must not block independent code/metadata/QA improvements.
7. Apply for production access and obtain an explicit production release approval only after the Console eligibility and native payment/device gates are satisfied; do not let CI auto-promote an Alpha build.
8. For Apple, reconcile live App Store Connect privacy, age-rating, support URL, EULA and subscription metadata using the exact iOS submission candidate; retain screenshots/receipts. Use its Apple-managed Xcode Cloud archive and record the actual App Store Connect build counter separately from the checked-in `4000015` setting for iOS 4.1.1.
9. Preserve exact release-candidate SHA, signed binary checksum, provider upload ID, track, and store acceptance in the release ledger whenever a *new* candidate is intentionally submitted.


## Soul Codex+ 4.1 subscription catalog

The exact operator handoff for creating and qualifying the paid catalog is
[`docs/SOUL_CODEX_PLUS_STORE_CATALOG_4_1.md`](SOUL_CODEX_PLUS_STORE_CATALOG_4_1.md).

Do not mark the subscription catalog complete merely because identifiers are documented. Store products, prices, provider credentials, sandbox evidence, and production activation are separate release evidence classes.

## Google Play closed testing upload automation

`.github/workflows/play-closed-testing-upload.yml` is a manually triggered workflow that uploads an already-qualified signed AAB to the Google Play closed testing track (`alpha`). It does not build or sign anything, cannot target production, and does not change billing products.

How to run it (Actions → "Soul Codex Google Play Closed Testing Upload" → Run workflow, on `main`):

1. `source_run_id`: the run ID of the successful Store Candidate run on `main` that built the signed AAB.
2. `candidate_sha`: the full commit SHA that run qualified. The workflow rejects the run unless SHA, branch, event, conclusion, artifact checksum, and `jarsigner` verification all match.
3. `mode`: run `validate` first. Google Play validates the edit and the workflow discards it; nothing is released.
4. For `commit`, also set `confirm` to `closed-testing <versionCode>`. This releases the bundle to closed testers.

Each run preserves `google-play-closed-testing-receipt.json` (the Google Play API responses, or the provider error) as a 90-day artifact. Only that receipt, or the Play Console itself, is evidence of an upload. A passing unit test or a green Store Candidate run is not.

Status as of 2026-11-16: the workflow has run twice against Google Play for versionCode `4000017`, both dispatched from `main` using the Store Candidate run `43948457688` artifact.

| Mode | Run | Receipt artifact | Outcome |
|---|---|---|---|
| `validate` | `43955967071` | `14269144571` | `validated_not_committed` |
| `commit` | `43956396804` | `14272337326` | `committed_to_closed_testing` |

This confirms the keyless publisher service account can create edits, upload bundles, and commit to the `alpha` track for `soulcodex.app`. It does not confirm Google's review outcome or that testers can install the build; read that from Play Console.

Status as of 2026-11-17: the workflow ran against Google Play for versionCode `4000019` (4.1.2): `validate` run `44017152617` (`validated_not_committed`) and `commit` run `44017322804` (`committed_to_closed_testing`). A later `validate` run `44021913868` was refused by Play because the version code was already used. For this version, `commit` needs `confirm` set to `closed-testing 4000019`. Play refuses a re-upload of a version code it has already used, so any new build needs a new versionCode.

Status as of 2026-11-19: the workflow ran against Google Play for versionCode `4000021` (4.1.3): `validate` run `44426486159` (`validated_not_committed`) and `commit` run `44426762022` (`committed_to_closed_testing`, `confirm` `closed-testing 4000021`), both from the Store Candidate run `44425126476` artifact. One commit run was dispatched.
