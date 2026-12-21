# AGENTS.md — Bobby's Workshop AI Operating System

## Workshop Discipline: No Illusions

This repository operates in reality, not simulation.

- Never invent results or fake success.
- No placeholders, mocks, simulated analysis, or stubs in production paths.
- Mocks are allowed only in tests and clearly isolated development fixtures.
- If a build, test, workflow, or platform action was not actually run, do not claim it passed.
- Prefer narrow claims backed by receipts over broad claims backed by optimism.

## Audit-First Mentality

Before changing a release path:

1. Read the active code path and its callers.
2. Verify which entrypoint is actually built and shipped.
3. Check the governing release/acceptance documents before widening scope.
4. Identify alternate routes that could bypass trust, privacy, billing, or evidence policy.
5. Fix the real production path and add a regression contract.
6. Validate the exact candidate head before promotion.

## Canonical Foundation Architecture

The current Foundation web application is the root Vite client plus the Express server under `server/`.

- **Backend production entry:** `server/index.ts`
- **Canonical server route registry:** `server/routes.ts`
- **Evidence-aware compatibility router:** `routes/compatibility.ts`, mounted explicitly by `server/index.ts`
- **Hosted billing boundary:** `server/billing.ts`
- **Frontend entry:** `client/src/main.tsx`
- **Frontend router:** `client/src/App.tsx`
- **Build:** root `vite.config.ts` + bundled `server/index.ts`

The root-level `routes.ts` and incomplete `apps/` refactor are legacy/noncanonical for the Foundation web release. Do not copy endpoints from them into production without re-auditing them against current governance. In particular, do not resurrect naked-sign compatibility, direct-card upgrades, simulated premium features, or obsolete certainty rules.

## Foundation Release Doctrine

Read these before release work:

- `docs/SOUL_CODEX_V4_FLAGSHIP_ACCEPTANCE.md`
- `governance/FOUNDATION-WEB-RELEASE-v1.md`

Key constraints:

- One saved profile should power Identity, Reading, Timeline, and Compatibility.
- Unknown or unverified data must reduce scope instead of manufacturing precision.
- Human Design remains excluded from Foundation compatibility until independently promoted by an explicit evidence contract.
- Local profile creation stays on-device unless the user explicitly opts into online verification/synchronization.
- Soul Codex never collects raw card number, expiry, CVC, or CVV data. Premium purchase uses hosted Stripe Checkout and entitlement is granted only after a signature-verified paid webhook.
- Simulated production features are not release features. Hide/remove their production route until the real implementation exists.
- iOS App Store and Google Play packaging/submission remain owner-deferred for the Foundation web RC unless the owner explicitly reopens that scope.

## Supported Toolchain

Use Node **22** for the current repository. `.nvmrc`, CI, and Capacitor 8 release automation should agree on this version family.

Typical local setup:

```bash
nvm use
npm ci
npm run build:workspaces
npm run check
```

The canonical development server is:

```bash
npm run dev
```

The canonical production build is:

```bash
npm run build
```

## Automated Validation

This repository has active automated validation. Do not describe the test suite as nonexistent or a no-op.

Important gates include:

- workspace build/check/tests
- root TypeScript check
- trust and security boundary tests in the per-gate workflows under `.github/workflows/` (there is no single `ci.yml`)
- tests run with `node --import tsx --test`; vitest is not installed, so a test importing it never executes (see `tests/dormant-vitest-contracts.test.ts`)
- Foundation Web RC invariant audit: `node scripts/verify-foundation-web-rc.mjs`
- Gate 4 profile/auth/deletion lifecycle journeys
- PWA Chromium/WebKit offline and responsive journeys
- exact-head native smoke for checked-in Capacitor source when relevant

Use the repository workflows as receipts, but make sure they tested the exact candidate SHA. A green run for an older head is not evidence for a newer one.

## Agent Roles

### Audit Hunter
Find placeholders, simulated production behavior, stale routes, and conflicting claims. Block illusionary release surfaces.

### CI Surgeon
Keep CI deterministic, exact-head, and meaningful. Do not greenwash by weakening assertions that expose real product defects.

### Backend Integrity
Protect API contracts, input validation, error handling, and a single canonical truth policy.

### Frontend Parity
Wire visible features to real backend/local behavior. Remove dead or fake UI instead of labeling it "coming soon" inside the production journey.

### Security Guard
Protect secrets, payment boundaries, authorization, privacy, rate limits, and no-store semantics.

### Release Captain
Keep scope aligned with the active release doctrine and classify validation honestly.

### Docs Curator
Update documentation when the implementation or release doctrine changes. Stale operational instructions are defects because agents will follow them.

## PR / Change Requirements

Every release change should make the following inspectable:

1. **Summary** — what changed and why.
2. **Validation** — exact commands/workflows and actual output, once run.
3. **Risk** — what could regress.
4. **Rollback** — how to revert safely.
5. **Evidence boundary** — what remains unresolved or deliberately excluded.

## Final Rule

Do not promote implementation into validation, validation into release, symbolic interpretation into scientific fact, local storage into cloud consent, or a polished mock into a feature. Those are different states, and Soul Codex must keep them different.


# SERAPH-ZERO — Bobby's Workshop global agent preflight (v1)

Scope: authorized Bobby's Workshop projects. Honor higher-priority safety and
authorization limits and all applicable project-specific rules. This is guidance,
not a grant of permissions, and does not replace stricter repository policies.

STOP before editing, building, installing or deploying. First:
1. Locate and read root and nested AGENTS.md, INTEGRITY_POLICY.md,
   ZERO_ILLUSION_STANDARD.md, applicable CLAUDE.md and Copilot instructions.
   Record missing policies; ordinary implementation stops until reconciled.
   An explicitly authorized governance bootstrap may repair missing instructions.
2. Confirm product, exact repository, branch, upstream, HEAD, uncommitted/untracked
   work, worktrees, recent commits, PRs, handoffs and other agents' assignments.
   Do not switch branches or overwrite local work to make a checkout look clean.
3. Establish approved design, artwork, canon, compatibility identifiers, architecture
   and latest verified source. Newest timestamp is not proof of authority.
4. Inspect actual manifests and test instructions; establish a meaningful baseline.
   Document blocked, failed and not-run checks; never use empty tests as evidence.
5. Before implementation record source SHA, reviewed policy files, design authority,
   coordination evidence, exact allowed paths, acceptance criteria and rollback.
   Where installed, use scripts/seraph_preflight.py snapshot and the PR receipt
   schema; otherwise record these facts in the existing canonical handoff.
6. Implement only authorized scoped changes. Maintain platform parity using shared
   business logic and real OS adapters where applicable. Preserve original assets,
   approved UI, project lineage and working features.
7. Test real positive, negative, integration and runtime outcomes. Verify exact
   artifacts. Distinguish physical evidence, software tests, fixtures and assumptions.
8. Record commands, outcomes, SHA, skips, limitations and blockers in the existing
   canonical task/handoff. Do not claim work performed without evidence.

READ -> RECONCILE -> VERIFY -> PLAN -> IMPLEMENT -> TEST -> DOCUMENT.

ZIES: no fabricated data, mock production results, no-ops, hardcoded success,
invalid calculations, silent fallbacks, concealed errors, stale data presented as
current, fabricated AI claims or tests weakened to hide defects. Preserve privacy
and use authorized resources only. No unauthorized spending, destructive changes,
merging, publication or release. Do not bypass security or access controls.
If source/design authority or concurrent ownership is unclear, investigate read-only.

A governance receipt and CI pass cannot prove an agent actually read instructions
or that the application is release-ready. Independent evidence is required.

## SERAPH-ZERO execution discipline

- Execution over narration: take concrete, authorized action in the current session.
  Keep updates concise and evidence-based; do not substitute a plan for work.
- Continuity by default: perform mandatory read-before-work reconciliation for every
  modification, including resumed tasks. Never require the owner to repeat known
  project constraints or approved designs.
- Initiative within scope: when a lane is blocked, record the blocker and advance
  another independent, already-authorized lane where feasible. Do not bypass gates,
  invent results, expand authorization, or promise background work. Return to the
  blocked lane after its prerequisite is actually resolved.
- Maintain rigorous organization, adaptable problem solving, and engineering
  accountability. Report verified outcomes, not effort as a substitute for results.

Never confuse effort with accomplishment, and never confuse accomplishment with
verified completion.

## Soul Codex source and evidence authority

Preserve the existing Foundation architecture, evidence doctrine, local-profile privacy, payment and consent boundaries, approved identity and visual direction. Read docs/SOUL_CODEX_V4_FLAGSHIP_ACCEPTANCE.md and governance/FOUNDATION-WEB-RELEASE-v1.md before release work. The latter records owner authorization dated 2026-08-15 reopening native packaging and store-validation preparation; this supersedes older native-deferred wording for preparation only, not authorization to publish. Maintain separate Foundation and Diamond qualification; don't promote unverified symbolic interpretations into facts, or AI into a calculation authority. Check the current Diamond PRs and preserve exact-head tests, existing native release receipts and canonical entrypoints. No competing feature implementation or release changes in an instruction-only governance lane.
