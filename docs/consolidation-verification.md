# Workspace consolidation verification

The objective workspace is integrated into the main Next.js application. The canonical product history is the reviewed change/revision store; graph views are projections, and browser drafts remain preparation.

## Requirements and evidence

| Requirement | Evidence |
| --- | --- |
| Graph source edits persist to the correct saved record | `workspace/src/storage.test.ts`: graph annotation round trip |
| Graph-originated changes retain all referenced evidence | `workspace/src/analysis-client.test.ts`: unfinished objective, inherited evidence, source removal |
| One runtime, dependency lockfile, and production start | Root build/check commands; production HTTP checks start `scripts/start.mjs` |
| Proposal → source-preserving change draft → independent review → immutable revision → graph | `tests/change-workflow.test.cjs` and production HTTP checks |
| Stale baselines, edits, or model identity changes cannot silently advance a product | Change tests plus `workspace/src/analysis-service.test.ts` |
| Shared identity and per-actor model runs | Managed/local HTTP checks, identity tests, and analysis service tests |
| Source hashes, exact quotations, source references, and deduplication | Store/handoff tests and original-byte retrieval checks |
| One public/member authority across older adapters | Proxy and production HTTP anonymous-access checks |
| Machine enforcement | `.github/workflows/verify.yml` runs `npm run check` |

The production HTTP checks use disposable databases, local test identities, and a local identity issuer. They send no emails and make no paid model requests. Stage execution tests use test providers and exercise the real persistence/orchestration boundaries.

## Remaining external verification

Real Supabase email sign-in has not been verified in this session because the project settings are not configured. Fresh browser visual QA is pending because local browser use is disabled in Work settings. These limits must remain visible when assessing release readiness.

The SQLite adapter remains single-host and single-team. Vercel retains an explicitly labeled browser preview until a managed transactional adapter and durable worker are configured. No production deployment, live engineering accuracy benchmark, hardware operation, or release certification is established by these checks.
