# Architecture

Caid Labs combines local preparation with a server-owned engineering change
record. This document describes the current implementation and its boundaries.
The [roadmap](ROADMAP.md) lists capabilities that still need to be built.

## System overview

```mermaid
flowchart LR
  Person["Engineer"] --> UI["Next.js workspace"]
  UI --> Local["Browser IndexedDB<br/>drafts and local originals"]
  UI --> ChangeAPI["Change and source APIs"]
  UI --> AnalysisAPI["Analysis API"]
  ChangeAPI --> Identity["Identity and membership"]
  AnalysisAPI --> Identity
  ChangeAPI --> Store["SQLite on a persistent host<br/>changes, files, reviews, revisions"]
  AnalysisAPI --> Store
  AnalysisAPI --> Harness["Bounded analysis harness"]
  Harness --> Provider["Configured model provider"]
  Store --> Graph["Saved product graph"]
  Store --> Export["Revision JSON and review ZIP"]
```

The browser can prepare and retain a draft locally. Sharing a proposal creates a
server-side change with original file references. A reviewer works against that
change. The server advances the product head only after the assigned reviewers
approve the current version and the author saves it.

## Runtime ownership

| Area | Main entry points | Responsibility |
| --- | --- | --- |
| Application shell | `app/workspace/`, `app/changes/`, `app/graph/` | Routes and the shared workspace interface |
| Browser preparation | `workspace/src/domain.ts`, `storage.ts`, `proposal.ts` | Draft validation, IndexedDB, and proposal preparation |
| Team workflows | `workspace/src/team-workflows/` | Illustrative starting points, role handoffs, and planned checks |
| Change model | `lib/changes/model.ts` | Requirements, evidence assessment, and review blockers |
| Change store | `lib/changes/store.ts` | Membership, versions, originals, review actions, and revision transactions |
| Handoff and graph | `lib/changes/proposal.ts`, `merge-graph.ts` | Proposal import, artifact identity, graph projection, and rebase conflicts |
| Review export | `lib/changes/export.ts` | Verify and package a saved revision and its originals |
| Request boundary | `lib/changes/http.ts`, `app/api/` | Identity, request origin, payload limits, and API access |
| Model execution | `lib/analysis.server.ts`, `workspace/server/` | Run ownership, input normalization, provider calls, and bounded stages |

The optional `product_pipeline/`, inference adapters, and `/examples/rover`
support a separate synthetic demonstration and its integrations. The current
shared change record is maintained by `lib/changes`.

## State and data flow

1. A person creates an objective and attaches sources. Browser records are
   scoped to the browser and origin through `workspace/src/storage.ts`.
2. A local draft uses available readable source text. A configured server can
   run evidence, proposal, and review stages through the analysis service.
   Model output remains editable and advisory.
3. Sharing imports a proposal and original files into a change. The change
   includes a product ID, baseline, requirements, alternatives, evidence, and
   assigned reviewers.
4. An author submits a version for review. A request for changes ends that round.
   The author can respond and resubmit. A decision is recorded for an assigned
   reviewer and a specific version.
5. The author saves the reviewed revision after every assigned reviewer approves.
   The store checks the baseline and writes the revision and product head in a
   transaction.
6. The graph projects the saved revision. Its historical views remain read-only.
   A new objective can carry a selected artifact and baseline forward.

## Invariants to preserve

- **Keep one revision authority.** Product heads and saved snapshots live in the
  change store. The graph is a projection of those records.
- **Bind review to the design.** A design or graph edit invalidates active
  evidence and approvals. An objection remains visible and requires a response.
  An author cannot approve their own change.
- **Keep failures and sources inspectable.** Saved failing results survive
  replacement and require a disposition. Attached originals are hashed. A linked
  CSV value is checked against its source bytes at the server boundary.
- **Reject stale work explicitly.** Writes carry a record version. A newer
  product baseline must be reconciled before saving. Rebase preserves independent
  graph changes and stops on conflicts.
- **Separate a comparison from a physical claim.** A numerical pass checks the
  entered target, unit, method, and result. It cannot verify instrument
  calibration, sample identity, or whether a physical test was performed.
- **Keep model access bounded.** Credentials remain server-side. Analysis runs
  are owned by the submitting member, and model output cannot save an approved
  revision on its own.

See the [persistent change workflow](docs/persistent-change-workflow.md) for
submission rules, report limits, and package verification.

## Identity and deployment

An installation supports one team. Local accounts use server-side sessions.
Optional Supabase sign-in verifies the provider identity and then checks
workspace membership. A provider account alone does not grant access.

Shared records currently require a single Node process with SQLite on a durable
local volume. Production also requires an explicit database path and origin.
The storage adapter refuses ephemeral Vercel storage. The hosted-preview build
supports browser-local preparation and does not create shared team records.

Back up and restore the database as a unit. Do not treat a hash as an electronic
signature or independent verification. Multi-tenant isolation, managed
transactional storage, durable model execution, account administration, and
live operational validation are outstanding work.

## Verification

`npm run check` runs the domain, workspace, analysis, lint, build, and local
HTTP checks. `npm run test:browser` adds a Chromium walkthrough against a
temporary server and database. The checks use fixtures and controlled
identities. A live provider, real hardware, and human review require separate
validation.
