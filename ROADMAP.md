# Roadmap

Caid Labs is an actively developed engineering workspace. The current
implementation supports local preparation and a supervised, single-team review
workflow. The priorities below describe work to build and validate.

## 1. Reliable team hosting

- Add a managed transactional storage adapter for shared deployments, while
  preserving membership checks, version conflicts, atomic product-head updates,
  and immutable revision snapshots.
- Make analysis execution durable across process restarts and define its
  operational limits.
- Verify backup restoration, deployment configuration, monitoring, and recovery
  with a real hosted environment.
- Improve account administration and evaluate the identity and access controls
  needed for teams beyond the current single-workspace model.

## 2. Validate real engineering work

- Run a supervised pilot with an actual hardware change and participating
  systems, electrical, mechanical, firmware, test, quality, and manufacturing
  reviewers as appropriate.
- Check time to find assigned work, evidence completeness, revision accuracy,
  concurrent review, and recovery from mistakes.
- Validate source files, instruments, sample identifiers, tolerances, and
  operating conditions with the responsible engineers.
- Improve accessibility, real-device usability, and larger workspace performance
  using observed pilot results.

## 3. Extend the workflow

- Improve source and artifact traceability across product revisions.
- Expand review and export workflows where pilots identify missing handoffs.
- Evaluate optional integrations with CAD, test equipment, and external
  engineering systems without bypassing change review.
- Measure model cost, latency, and evidence quality before making claims about
  model performance.

The [hardware team audit](docs/hardware-team-audit.md) contains the current
findings and the proposed pilot checks. Priorities can change as evidence
arrives.
