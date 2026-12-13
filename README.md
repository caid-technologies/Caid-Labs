# Caid Labs

**A shared workspace for hardware design decisions.**

Caid Labs helps engineering teams turn an objective and its source files into a
proposal, review the evidence with the right people, and keep a record of the
resulting product revision.

[Get started](#get-started) · [Architecture](ARCHITECTURE.md) ·
[Documentation](docs/README.md) · [Roadmap](ROADMAP.md) ·
[Contributing](CONTRIBUTING.md)

![Caid Labs showing a requirement, a linked CSV result, and the original test conditions](docs/assets/review-workspace.png)

<sub>A local review using synthetic sensor data. No hardware was tested for this example.</sub>

> **Development status** — Caid Labs is under active development. The shared
> workspace currently supports one team on a single persistent Node server.
> See the [roadmap](ROADMAP.md) for the work needed before a broader rollout.

## What you can do

- **Start from an objective.** Attach drawings, images, PDFs, text, or CSV files.
  Draft from readable source text locally or use a configured model connection
  to prepare a proposal for human review.
- **Prepare a team handoff.** Use the workflow library to explore example
  hardware changes and the disciplines, checks, and evidence they may require.
  Examples are illustrative and begin without recorded approvals or test results.
- **Review a change.** Compare alternatives, specify requirements and
  verification methods, attach reports, and assign reviewers with individual
  areas of responsibility.
- **Preserve the decision.** Record objections, retests, and approvals against a
  versioned change. Save an approved revision and export its record and attached
  originals with checksums.
- **Trace the next change.** Explore a saved product graph, open an earlier
  revision, and start a proposal from a specific artifact.

The application records supplied engineering evidence and review decisions. A
passing comparison does not establish that a physical test occurred or
authorize a manufacturing release.

## Get started

You need [Node.js](https://nodejs.org/) 26 or newer and npm.

```sh
git clone https://github.com/caid-technologies/caid-labs.git
cd caid-labs
npm ci
cp .env.example .env.local
npm run dev
```

Open [localhost:3000](http://localhost:3000). Local drafting works without a
model key. Browser drafts and their source files are stored on that browser and
origin.

To use **Changes**, create a first owner. Run `openssl rand -hex 32`, put the
result in `FORMA_CHANGE_SETUP_TOKEN` in your ignored `.env.local`, and restart
the server. On the Changes page, choose **Set up workspace** and use that token.
Remove it from the environment after setup. The owner can then add reviewers.
[Setup and hosting details](docs/persistent-change-workflow.md#run-locally)
cover managed identity, backups, and deployment.

For optional model-assisted drafting, set `ANTHROPIC_API_KEY` and an
appropriate `CAID_MODEL` on the server. The application sends the selected
inputs to the configured provider. Model output is a draft and needs review.

### Try a hardware workflow

Open **Objectives → Team workflows** at `/workspace`. The local library covers
24 illustrative workflows across six industries. Open an example to practice,
or choose **Use my own data** to start a new product. The hosted-preview build
contains three examples and supports browser editing and Markdown export.
Existing products start from their saved graph to retain their revision history.
The [team workflow guide](docs/team-workflows.md) explains the scenarios and their
limits.

## How the workspace fits together

```text
Objective + source files
        ↓
Local or model-assisted proposal
        ↓
Requirements + alternatives + evidence
        ↓
Independent review and revision
        ↓
Product graph + next change
```

The Next.js application serves the workspace and APIs. Browser IndexedDB holds
local preparation. The server's SQLite store owns shared membership, changes,
original files, and saved revisions. See [ARCHITECTURE.md](ARCHITECTURE.md) for
the data flow, ownership boundaries, and extension points.

## Verify a change

```sh
npm run check
```

This runs the domain, workspace, and analysis tests, lint, the production build,
and local HTTP integration checks. The build downloads fonts on first use.

To run the optional browser walkthrough after building:

```sh
npx playwright install chromium
npm run test:browser
```

The browser checks use temporary local data and test accounts. They do not
contact a physical device or establish production readiness.

## Project status

The current storage adapter uses a durable local SQLite volume and supports one
team per deployment. The application deliberately disables shared persistence
on Vercel's ephemeral filesystem. Managed transactional storage, operating
procedures, and validation with real engineering teams remain future work.

The [hardware team audit](docs/hardware-team-audit.md) records the initial
walkthrough, implemented fixes, test evidence, and open pilot questions. The
separate `/examples/rover` route and its engineering assets use synthetic data.

## Documentation

| Guide | Contents |
| --- | --- |
| [Architecture](ARCHITECTURE.md) | Runtime, data ownership, and review boundaries |
| [Coding principles](CODING_PRINCIPLES.md) | How to shape and verify changes |
| [Contributing](CONTRIBUTING.md) | Local development and pull requests |
| [Roadmap](ROADMAP.md) | Priorities and outstanding work |
| [Change workflow](docs/persistent-change-workflow.md) | Setup, evidence, reviews, and operations |
| [Team workflows](docs/team-workflows.md) | Illustrative industry scenarios and pilot handoffs |
| [Documentation index](docs/README.md) | Current and historical technical guides |

## License

This repository does not currently include a project-wide license. Attribution
and the license for the adapted Supabase authentication example are in
[docs/auth-template.md](docs/auth-template.md).

The project history is carried forward from
[deanhu0822/caid-labs](https://github.com/deanhu0822/caid-labs). Some existing
environment variables and the separate synthetic demonstration retain their
earlier `FORMA_` names for compatibility.
