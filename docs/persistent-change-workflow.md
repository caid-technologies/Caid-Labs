# Persistent engineering change workflow

`/changes` implements request → measurable requirements → alternatives → evidence → independent review → immutable design revision. The homepage opens objective preparation at `/workspace`; `/graph` projects saved revisions. The separate synthetic demonstration is at `/examples/rover`.

## Run locally

Requires Node 26 or newer. Installation, dependencies, and builds are owned by the repository root.

1. Install the root dependencies. Set `FORMA_CHANGE_SETUP_TOKEN` to a cryptographically random value of at least 32 characters before starting the server. Generate it with `openssl rand -hex 32` and keep it out of source control.
2. Run `npm run dev`. Open `/changes`, choose **Set up workspace** and create the owner account. Remove the setup token from the environment after setup. An existing workspace cannot be initialized twice.
3. Sign in. Under **Settings**, add one account per reviewer with **Add member**. Deliver the initial 12–200 character password privately. Managed sign-in instead uses email identities as described in the [README](../README.md).
4. Start with an objective or choose **New change**. Use a stable product ID. Identify the external baseline when there is no saved revision. Enter measurable requirements and alternatives in **Design** and save the draft.
5. Under **Evidence**, attach supporting reports to the saved draft, then add results. Choose reviewers and optional individual responsibilities in **Review**. Save your edits, explain any retest and submit.
6. Each reviewer signs in independently. **Awaiting me** filters the queue. Check the originals, the conditions and outstanding requests, then record a decision with rationale. Only the author can save the revision after all assigned reviewers approve.

Development storage defaults to `.forma/changes.sqlite` (ignored by Git). This is server-side SQLite, not browser storage. Refreshing a page or restarting the server preserves records.

## Production hosting contract

This first storage adapter is for **one persistent Node host**, with SQLite on a durable local volume. It is deliberately disabled on Vercel: function-local disk is not durable shared storage. Do not configure a temporary path to work around that guard.

Required production configuration:

- `FORMA_CHANGE_DB`: absolute database path on a durable volume, writable only by the application account.
- `FORMA_CHANGE_ORIGIN`: exact public origin, including scheme and port if applicable; use HTTPS in production. Requests from other origins are rejected. HTTPS origins receive Secure session cookies.
- `FORMA_CHANGE_SETUP_TOKEN`: one-time bootstrap secret, only until the first owner has been created.

Build with `npm run build`, then run the Next server normally. Serve it behind HTTPS. Back up SQLite using its backup API or stop the application before copying the database and WAL files. A single durable host is required; do not share the database over a network filesystem or run independent copies on multiple hosts.

To ship this workflow on the current Vercel deployment, replace the SQLite adapter with a managed transactional database and preserve its authorization, version checks, immutable revision snapshots, and atomic product-head updates. No infrastructure or credentials were provisioned by this change.

## Data and trust boundaries

- The shared identity boundary protects change, source, product, model analysis, and the older inference/CAD/agent routes.
- One installation is one team workspace. Authenticated members can read all changes and revisions. There is no organization tenancy or project-level access partition.
- Local accounts use salted scrypt password hashes. The server stores hashed, opaque eight-hour sessions with HttpOnly and SameSite Strict cookies. Logout revokes the session. A coarse installation-wide limit applies to failed sign-ins. Successful sign-ins no longer consume it. Setup is throttled separately. Account removal, recovery and password rotation are unavailable for local accounts. Managed sign-in has a separate identity provider.
- The author alone edits, submits, rebases and saves. Owners can add members. They cannot bypass review. Assign an optional focus to each reviewer, such as the sample ID, electrical interface or bill of materials to check. That focus is recorded with the decision. A reviewer cannot approve their own change or vote twice in a round.
- Actions on an existing record require its current version. A stale action returns 409. Reloading the same review round can carry the unsent note forward. Recheck the new decisions and choose the decision again. A changed round requires a fresh review. Cancel Back or link navigation to retain unsaved editor text. This protection does not recover a closed or crashed browser.
- Editing a submitted change invalidates its approvals. Earlier decisions remain in the history. A request for changes stops the round. Save the revised draft, keep the person who raised the objection assigned, and respond before resubmitting. Every assigned reviewer must approve the current round.
- Changing the request, requirements, alternatives, selection or reviewed graph clears active evidence. If a saved design already has evidence, save the design edit first and enter new results separately. The server rejects an edit that would discard newly entered evidence. Saved failing results survive removal, design changes and rebasing with their original requirement and configuration. Explain the corrective action and retest before resubmitting. A disposition does not waive an active failure.
- Submission needs a measurable requirement, two alternatives, a justified selection, meaningful before and after values, at least one independent reviewer and passing evidence for each requirement. Any failing result blocks submission. A passing calculation cannot satisfy a physical-test requirement. References provide context only.
- New requirements in the editor start with an empty target and ask for an explicit verification choice. Use the same units for target and result. The server compares labels and performs no conversion. Physical results on these plans need a tested build or sample. Older records and integrations omitting the plan retain their original broad method and implicit-unit behavior. Check or update those plans before relying on them.
- A green result means that the supplied number meets the entered criterion. The user is responsible for correct units, uncertainty, scope, instrument calibration and the truth of the measurement. The software cannot establish that an experiment ran.
- Saving uses one `BEGIN IMMEDIATE` transaction. A stale product head or incorrect known before-value blocks saving. On rebase, the server compares parts and connections by stable ID across the original, draft and current graphs. Independent edits survive. Conflicting edits, dangling connections and incompatible source sets stop the operation and leave the old draft intact. Resolve the conflict against the current graph. A successful rebase always clears active evidence and approvals.
- Baseline 0 is the external design described in the request. A saved revision records the design decision and accumulated artifact values. It does not regenerate CAD geometry or grant manufacturing release. The activity log records actor, action, time and version. It is not a copy of every draft.

## Reports and review packages

1. Attach a report as the author of a saved draft. Design sources and verification reports each have a separate eight-file, 24 MiB allowance. Individual files are limited to 10 MiB, images to 5 MiB, PDFs to 30 pages and extracted text to 120,000 characters per file. Files are retained with the change. Uploading the same report bytes again is idempotent. A subsequent design change may inherit its baseline sources, but must supply its own verification results and reports.
2. Link an original to a result. For a CSV, choose a unique column heading and a data row starting at 1 after the header. Blank lines are skipped and quoted multiline fields count as a single record. Check the row preview and choose **Use CSV value**. The linked number is read-only until you change the cell or return to manual entry. The server checks the saved bytes, column and value when saving the draft, submitting and saving the revision. Empty cells, formulas, ambiguous headings and malformed rows cannot supply a result.
3. In **Review**, choose **Inspect CSV row** for the current or previous result. The browser checks the file digest and cell and displays the surrounding fields. Check the sample, firmware, units and test conditions yourself. Long records may be shortened in the preview. Download the original for every field. Manual values and external citations require independent verification.
4. On a saved revision, choose **Download review package**. The server checks the saved digest and the size and SHA-256 of every included original. A mismatch stops the export. The ZIP includes `review.txt`, `revision.json`, `originals.json`, attached originals and `SHA256SUMS`. The manifest maps original names and IDs to unique archive paths. External citations remain links. Treat exports as confidential copies of the engineering records.
5. Extract the ZIP, then run `shasum -a 256 -c SHA256SUMS` from the extracted directory on macOS, or `sha256sum -c SHA256SUMS` on Linux. The separate revision digest covers the UTF-8 bytes of JavaScript `JSON.stringify({snapshot, artifacts})` in the stored key order. These checks detect changed bytes. They do not certify authorship. A database administrator can still alter the underlying records. Back up the entire database separately.

## Verification

- Run `npm run check` for the domain, workspace and analysis suites, lint, production build and disposable local HTTP exercises.
- Run `npx tsc --noEmit` for the standalone type check.
- After building, run `npm run test:browser` for an isolated Chromium exercise. Install the browser once with `npx playwright install chromium` if needed. The test supplies its own identities and database on loopback.
- See the [hardware team audit](hardware-team-audit.md) for the role research, the published driver exercise and the remaining pilot checks.

## Unified workspace and graph

The objective interface at `/workspace` is part of the same Next.js app. `lib/changes/proposal.ts` imports a validated proposal and its original files atomically into a change draft. Source bytes are re-parsed, hashed, and stored by content. Reference citations remain distinct from measured calculation, simulation, or test results. The shared review gates still require explicit measured requirements, selected alternatives, and independent approval.

The graph shows the product ID, selected revision, approving change and the last product revision that changed an artifact's value. Open `/graph?product=AM-02&revision=1` to select a specific saved record. Missing or ambiguous identifiers do not select a different graph. Earlier revisions are read-only. **Propose a change** on the current graph carries the selected artifact ID and baseline. A stale baseline blocks publication. The separate rover example lives at `/examples/rover`.

`lib/changes/http.ts` owns identity and origin policy for the change, source, model-run, product, and older adapter routes. Optional Supabase identity binds remotely verified subjects to owner-allowed member accounts. All members of this deployment share one team workspace; this is not multi-organization tenancy. Analysis runs remain private to their actor.

The standalone workspace server and membership store have been retired. Local browser records are preparation and remain in IndexedDB at their original origin. The preserved standalone source and local run database are ignored backups, not active authorities.
