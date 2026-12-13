# Workspace consolidation verification

The [December 13 hardware team audit](hardware-team-audit.md) adds local Chromium and multi-account evidence. The earlier environment notes below describe the original consolidation. Hosted identity and production storage still need separate verification.

The objective workspace is integrated into the main Next.js application. The canonical product history is the reviewed change/revision store; graph views are projections, and browser drafts remain preparation.

## Requirements and evidence

| Requirement | Evidence |
| --- | --- |
| Graph source edits persist to the correct saved record | `workspace/src/storage.test.ts`: graph annotation round trip |
| Graph-originated changes retain all referenced evidence | `workspace/src/analysis-client.test.ts`: unfinished objective, inherited evidence, source removal |
| One runtime, dependency lockfile, and production start | Root build/check commands; production HTTP checks start `scripts/start.mjs` |
| Proposal → source-preserving change draft → independent review → immutable revision → graph | `tests/change-workflow.test.cjs` and production HTTP checks |
| Stale baselines, edits, or model identity changes cannot silently advance a product | Change tests plus `workspace/src/analysis-service.test.ts` |
| Accepted analysis retries retain their frozen baseline after the head advances or the provider disconnects | Analysis service replay regression; changed inputs still conflict |
| Shared identity and per-actor model runs | Managed/local HTTP checks, identity tests, and analysis service tests |
| First-owner setup distinguishes a remotely verified email from a workspace member | Managed HTTP checks: no verified email before sign-in, verified email before setup, owner membership after setup, unverified setup denied |
| Login, sign-up, and password reset reuse the requested upstream interface | Pinned example provenance; production HTTP page checks; SDK password login against the local test issuer; session exchange rejects absent, revoked, and unauthorized identities |
| Source hashes, exact quotations, source references, and deduplication | Store/handoff tests and original-byte retrieval checks |
| Permitted large source collections can be shared without repeating extraction in each revision | Large-source handoff regression; originals remain retrievable with matching hashes |
| One public/member authority across older adapters | Proxy and production HTTP anonymous-access checks |
| Change review shares the workspace shell and protects unsaved edits | Navigation guard and direct-route rendering regressions in `workspace/src/components/WorkspaceHeader.test.ts`; source handoff and review gates remain covered by HTTP/store checks |
| Machine enforcement | `.github/workflows/verify.yml` runs `npm run check` |

The production HTTP checks use disposable databases, local test identities, and a local identity issuer. They send no emails and make no paid model requests. Stage execution tests use test providers and exercise the real persistence/orchestration boundaries.

On November 4, 2026, `npm run check` passed: 22 domain/store tests, 101 workspace tests, 18 analysis tests, lint, the production build, and production HTTP checks. The local production server also returned a healthy unified-runtime response and reported Supabase mode with first-owner setup still required. The private model key and setup token were absent from the Git diff and browser bundles.

## Remaining external verification

The supplied Supabase URL and publishable key are configured only in the ignored, private `.env.local`. The real project responded to the auth-settings check, reported email sign-in enabled, and rejected an invalid session. Supabase accepted one test sign-in link request on November 4, 2026. The recipient subsequently reported an email rate-limit error, then a verified-email screen and a change register after opening the newest email. The custom email-link interface has since been replaced with the requested upstream password forms. However, the actual running app and its confirmed database still report no owner or member binding. The browser address is needed to resolve this discrepancy; real owner setup is not established by the recipient report alone. The new password forms have been checked through production HTTP responses and a local test identity issuer; no real password login, account registration, or reset email has been submitted during this change. Fresh browser visual QA is pending because local browser use is disabled in Work settings. These limits must remain visible when assessing release readiness.

At the November 2026 consolidation, changes remained local on
`codex/unify-engineering-workspace`. The GitHub workflow had not been run
remotely at that point.

The SQLite adapter remains single-host and single-team. A build with
`VERCEL=1` provides a browser preview until a managed transactional adapter
and durable worker are configured. A deployed alias is managed separately. No
production deployment, live engineering accuracy benchmark, hardware operation,
or release certification is established by these historical checks.
