# Contributing

Thanks for helping improve Caid Labs. The project is under active development.
Issues and pull requests are useful when they describe the engineering workflow
being improved and give reviewers a way to reproduce the behavior.

## Set up

Install Node.js 26 or newer, then run:

```sh
npm ci
cp .env.example .env.local
npm run dev
```

Open `http://localhost:3000`. Use synthetic or authorized data in issues,
screenshots, tests, and examples. Keep credentials and local workspace databases
out of commits.

The [change workflow guide](docs/persistent-change-workflow.md) covers first
owner setup, optional identity configuration, and persistent storage. Live
model calls and external integrations are optional for the core test suite.

## Make a change

1. Describe the user problem and the behavior you expect. For larger changes,
   open an issue to discuss the approach.
2. Find the module that owns the relevant rule. [Architecture](ARCHITECTURE.md)
   and [coding principles](CODING_PRINCIPLES.md) describe the current boundaries.
3. Keep a change focused. Add or update tests where they can exercise the
   behavior, especially around authorization, stale writes, review decisions,
   evidence, file handling, and saved revisions.
4. Run the relevant checks, update documentation when behavior or setup changes,
   and describe the result and any limitations in the pull request.

## Checks

```sh
npm run check
```

This command runs tests, lint, the production build, and isolated HTTP checks.
It needs network access on a first build to download fonts. If Chromium is
installed, `npm run test:browser` exercises key flows against disposable local
data. Run it after building. Install Chromium with
`npx playwright install chromium` when needed.

Use the smallest test that catches the failure. For storage, authorization, or
concurrent review changes, include a test at the API or storage boundary.
Describe any checks you could not run.

## Issues and pull requests

Include the problem, steps or input needed to reproduce it, expected behavior,
observed behavior, and relevant version information. Remove secrets and
confidential engineering data before sharing logs or examples.

For pull requests, explain the user-visible change, important design decisions,
and how you verified it. Identify any migration, compatibility, or deployment
implications. Keep discussion respectful and focused on the work.

Do not report security vulnerabilities in a public issue. See
[SECURITY.md](SECURITY.md) for private reporting.
