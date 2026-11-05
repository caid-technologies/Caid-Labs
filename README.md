# Caid Labs

An engineering workspace for turning an objective and original source files into an editable proposal, an accountable change review, and a saved product revision.

The earlier local project name was Foundry. Its interface is now a module of this application. There is one Next.js server, one dependency lockfile, one identity boundary, and one durable review/revision store.

## Workflow

1. Open `/workspace`, describe the objective, and attach images, PDFs, or text/CSV documents.
2. Generate a source-linked proposal with Anthropic, or deliberately choose local source-text drafting. Failures never substitute a sample result.
3. Inspect the proposal and its graph, then **Review change** with a product ID to open it in the workspace. Original files are preserved on the server. Citation binding does not establish engineering correctness.
4. Use the Proposal, Design, Evidence, and Review tabs to define requirements, compare alternatives, record results, and assign reviewers. `/changes` opens this same workspace view directly. Imported source citations do not become passing test evidence.
5. Save the approved change as an immutable revision. `/graph` reads that same revision and artifact manifest. Its sources open the preserved originals.
6. Start the next objective from a graph artifact. The product ID and exact baseline travel with it; stale proposals fail visibly rather than adopting a newer baseline.

Local drafts are preparation, not team approval. The server owns authorship, reviewer decisions, evidence invalidation, conflict checks, and atomic revision creation. Editing design or graph fields invalidates prior verification evidence and reviews. The synthetic rover demonstration lives at `/examples/rover`.

## Run

Requires Node.js 26 or newer and Python only for the optional synthetic Product pipeline.

```sh
npm ci
cp .env.example .env.local
npm run dev
```

Open `http://localhost:3000`. To retain a previous browser workspace stored at `http://127.0.0.1:5173`, use `npm run dev -- --hostname 127.0.0.1 --port 5173` after stopping the earlier app at that address. Browser drafts remain tied to their exact browser and origin.

Set `ANTHROPIC_API_KEY` server-side for live evidence → proposal → review, with at most one repair and a final review. The model is selected by `CAID_MODEL`. The workflow is bounded model execution; it does not train itself, operate hardware, or grant release authority.

For production on one persistent Node host:

```sh
npm run build
npm start
```

`npm start` runs the optimized production server. Set `FORMA_CHANGE_DB` to a durable local-volume database path and `FORMA_CHANGE_ORIGIN` to the exact HTTPS origin. The database contains confidential originals and model inputs; back it up as a unit. Multiple application instances and network filesystems are unsupported by this adapter.

## Identity and team membership

For managed sign-in, configure both `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`. Use a publishable or legacy anon key, never a secret/service-role key.

Login at `/auth/login` and account registration at `/auth/sign-up` reuse the [Next.js with-Supabase example](https://github.com/vercel/next.js/tree/fa8a15d911069cd894f2c4879f83fc437dcea19d/examples/with-supabase). The same template supplies the confirmation, forgotten-password, and password-update screens. Source attribution and the small application adaptations are recorded in `docs/auth-template.md`.

Add the app's `/changes` and `/auth/update-password` URLs to Supabase's allowed email redirect URLs. Keep email confirmation enabled: the application requires a remotely verified email. Sign-up confirmation and password reset use the project's email sender; configure a [custom email provider](https://supabase.com/docs/guides/auth/auth-smtp) for regular team use. Password login uses Supabase's existing account without requesting a sign-in email.

The server verifies each identity token with Supabase before consulting its own membership and reviewer rules. User-editable provider metadata does not confer a role. Registering a provider account does not grant workspace membership: a verified email may bind only to an allowed member account; the external subject remains bound after that first sign-in.

Set a random `FORMA_CHANGE_SETUP_TOKEN` of at least 32 characters to create the first owner through `/changes`. With Supabase configured, first log in with a confirmed account, then open **Settings** in Changes and submit the owner setup form. Remove the setup token afterwards. The owner adds allowed team emails in the same settings dialog. Without Supabase configuration, the same application uses local password accounts for development or a private single-team deployment.

All engineering APIs share this identity boundary. Analysis runs are private to their submitting member. Published change drafts, original sources, and revisions are shared with the deployment's members. This adapter hosts **one team per database**; organization tenancy, SSO/MFA policy, managed transactional storage, and operational deployment remain separate production work.

## Sources and execution

Live input limits are defined in `workspace/src/analysis-limits.ts`: eight sources, 10 MB per file, 5 MB per image, and 24 MB total; PDFs are bounded to 30 pages and 120,000 text characters. Originals are hashed and stored once by content, with immutable references from each change. Shared snapshots keep source hashes, locators, and selected quotations; full extracted text is read from the original when opened rather than copied into every revision. PDF text is re-parsed from original bytes on the server. Image interpretations and OCR remain unverified observations.

Browser IndexedDB retains local drafts and their originals. Shared changes and model runs use the same durable database, with separate namespaced tables. Sharing is idempotent; retrying the same handoff returns its existing change. Model-run idempotency is scoped to the signed-in member. Cancellation and restart preserve inputs without silently repeating paid work.

Stage timings, token usage, model identity, harness version, source hashes, and failures are recorded. These are execution records, not an engineering accuracy or general speed benchmark.

## Verification

```sh
npm run check
```

This runs domain/store tests, workspace tests, analysis tests, lint, the production build, and production HTTP integration checks with disposable storage and test identities. CI runs the same command. The tests cover the two graph/source regressions, proposal handoff, original-file preservation, stale baselines, review/evidence invalidation, immutable revisions, source access, and analysis ownership. Live provider and real Supabase sessions require separate configured verification.

The current font setup downloads Geist on the first production build. PDF/OCR workers are copied from pinned dependencies and served locally; no separate frontend install is performed during the build.

## Hosting and adapters

Vercel serves the explicitly labeled browser preview while the durable SQLite adapter is unavailable there. Shared changes and live analysis refuse ephemeral serverless storage. Enabling those capabilities on Vercel requires a managed transactional store and a durable worker while preserving the existing gates.

The older Hugging Face/NVIDIA/local inference and optional OpenCAD adapters remain available behind the shared authentication boundary. Their synthetic Product pipeline and geometry realization do not replace measured verification or independent review. See `docs/inference-architecture.md`, `docs/opencad-integration.md`, and `docs/persistent-change-workflow.md`.

## Source ownership

- `lib/changes/model.ts`, `store.ts`: change invariants, membership, source storage, and revision authority.
- `lib/changes/proposal.ts`: validated proposal handoff and revision-to-graph projection.
- `lib/changes/http.ts`: shared identity, origin, and request boundaries.
- `lib/analysis.server.ts`: per-member model dispatch; `workspace/server/harness.mjs` owns bounded execution.
- `workspace/src/`: objective, file intake, proposal editing, and graph components inside Next.js.
- `workspace/src/changes`: the reusable change-review controller and form components.
- `app/workspace` and `app/changes`: entry points into the same workspace shell; `app/graph` projects saved product history.

General-Hardware informs evidence-gap presentation and bounded execution policy. Payment, research, and packet-order infrastructure remains outside this workspace.
