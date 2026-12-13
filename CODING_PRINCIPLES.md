# Coding principles

These principles adapt Caid's existing coding guidance to this repository.
They describe how to keep engineering decisions traceable as the product grows.

## Keep authority clear

Give each durable fact one owner. Shared change and revision rules belong in
`lib/changes`. Browser drafts are preparation records. A product graph reads
saved revisions. Place validation at the boundary that commits the state so an
additional interface cannot bypass it.

## Keep execution modular

Use small, explicit interfaces between the UI, request handlers, stores, model
providers, and external tools. Keep provider-specific behavior in adapters and
shared policy above them. A replacement backend should preserve the same
identity, version, and review guarantees.

## Make interfaces simpler

Choose ordinary names, predictable results, and errors that say what failed
and what the caller can do. Add an abstraction when it removes repeated
knowledge or makes a real boundary easier to understand. Keep implementation
details out of the user interface unless they help a person make a decision.

## Keep independent concerns independent

Local drafting, shared review, model analysis, and physical verification have
different authorities. A change to one should not silently alter another.
Examples and fixtures should remain identifiable as examples.

## Encode and test the important rules

Use types, schemas, transactions, and explicit state transitions for
invariants. Test behavior where it can fail. A pure calculation may need a unit
test. A membership rule, stale write, report download, or reviewer handoff
needs a boundary or integration test. When fixing a bug, add a regression that
would have caught the observed failure.

Document tradeoffs where they matter. Report what a check actually verified,
including its inputs and limits. A passing fixture, model output, or numerical
comparison does not prove a real-world engineering result.

## Protect data and credentials

Keep secrets, local databases, user files, and generated output out of source
control. Treat uploaded originals and exported review packages as potentially
confidential. Contain privileged operations behind the existing request and
membership boundaries.

Before proposing a change, ask where the state is owned, which contract it
changes, how another interface will observe it, and what test would catch a
regression.
