# Caid Labs hardware team audit

December 13, 2026 · Engineering change review · Baseline `8eff1c2`

## Decision

The [industry workflow guide](team-workflows.md) applies these findings to 24 local examples. Start with the four pilot cases. Keep the Vercel build for a browser demonstration.

**Use a persistent local server for a supervised pilot. Public team review is blocked.** The audit identified 14 findings. Thirteen passed their local checks. The remaining finding, #8, requires durable hosting. The browser-only version now explains its limits when built locally. No deployment was made.

The three most consequential failures were accepting the wrong kind of evidence, losing a quality objection, and changing the approved product while rebasing. Addressing these took precedence over visual polish. Keep manufacturing release and physical acceptance with the responsible engineers.

The scope ran from a source document through a design decision to the next proposed change. I compared [GitHub main](https://github.com/deanhu0822/caid-labs/commit/113eb0e689f8e867b84397564d6ed08218d045ba) with the local `codex/unify-engineering-workspace` baseline, eight commits ahead before this audit. The fixes and screenshots are from the local checkout. I inspected the hosted pages through read-only requests. All browser actions, writes, test accounts and simulated decisions used isolated local servers.

## Findings before edits

These observations came from the local production build in Chromium, separate local test accounts, HTTP requests, and inspection of the server rules. The production alias was checked with read-only HTTP requests. Priority 0 means a wrong design or review decision could survive. Priority 1 means a team could lose work or miss a handoff. Priority 2 covers avoidable friction.

| ID | Priority | Reproduction and consequence | Acceptance check |
| --- | --- | --- | --- |
| 1 | 0 | A requirement asked for a physical test over 1,000 reads. A calculation of zero errors turned green and submitted with HTTP 200. The parser dropped the extra verification field. New targets and results both started at zero. | Require a deliberate number. Enforce the chosen method at submission and save. Keep missing, contradictory, and mismatched results visible. |
| 2 | 0 | Quality requested a test. An unchanged resubmission returned 200, erased the objection and left an activity entry that just said “review”. | Retain the reviewer and reason, require a response and fresh review, and keep closed rounds in the revision export. |
| 3 | 0 | A stale change rebased from 0 onto 1 while keeping its older graph. Saving revision 2 removed a new connector and link from revision 1. | Preserve independent graph edits. Stop and explain a conflict when both drafts change the same part or their sources disagree. |
| 4 | 0 | Requesting revision 1 opened revision 2. An unknown product selected panel-B. Two products were both labeled “Air monitor”. The graph relabeled an unchanged BOM entry with the new product revision. | Use the exact product and revision in the URL and picker, link to the approving change and prevent new work on a historical baseline. |
| 5 | 1 | A design edit and a new result in one save returned 200 with an empty evidence list. Browser Back discarded an unsaved evidence note. | Warn before invalidation, prevent a silent loss of newly entered results, and guard unsaved edits and review notes. |
| 6 | 1 | A reviewer signed in to “No changes yet” beside two real records. All seven reviewer checkboxes appeared disabled above the evidence. No queue indicated whose action was due. | Open the requested change or the next assignment. Show the people, remaining approvals and next action. Let reviewers inspect evidence before deciding. |
| 7 | 1 | A source with no actionable proposal produced “No supported design option” as the proposed value for every part. Observations were separated from the document links in Changes. | Keep a gap as a gap. Require deliberate artifact values and make source identity and limits available during review. |
| 8 | 1 | The public /changes page returned 200 but /api/changes returned 503 for unavailable persistent storage. /graph rendered the synthetic rover. The local preview path still offered sharing controls. | Give the preview an honest route back to local work. Never simulate persistence or show example data as team records. |
| 9 | 2 | With analysis unavailable, a disabled primary action dominated intake. The working local path was collapsed. The new owner saw “Sign in” before discovering setup. The proposal handoff had an unstyled product field. | Surface the usable action, distinguish local drafting from live analysis and make account setup and sharing legible. |

## Additional findings during execution

| ID | Priority | Reproduction and consequence | Acceptance check |
| --- | --- | --- | --- |
| 10 | 0 | Replacing a failed result could remove the only record of that failure. A handwritten locator could not prove which CSV row supported a number. | Retain saved failures, require an explanation, and match a linked value to the stored bytes at draft, submission and save. Let a reviewer inspect both rows. |
| 11 | 1 | A second review from an older version required a reload that could discard a prepared note. Successful logins also consumed the team's shared allowance. | Keep same-round notes through a conflict and require a deliberate new decision. Repeated successful logins must leave the failure allowance intact. |
| 12 | 1 | An assignment gave the reviewer no specific question. A saved revision lacked a portable set of the actual reports and design files for another team to check. | Preserve the scope with the decision. Export a readable summary, complete snapshot, named originals and checksums. Refuse incomplete exports. |
| 13 | 2 | A phone user had to hit very small graph nodes. BOM and firmware IDs could appear as generic electrical items. An artifact-specific proposal could lose its selected target. | Make the artifact selectable by name, expose its category and stable ID, and carry the intended value and baseline into the proposal. |
| 14 | 0 | A signed-out reader followed an approved revision 1 link. Signing in landed on an unrelated firmware draft. | Sign in from a historical URL after revision 2 exists. Verify the selected revision and the approving change ID. |

## What changed and what passed

| ID | Status | Observed result after the change |
| --- | --- | --- |
| 1 | Passed locally | Blank new inputs stayed blank. Missing plans in the new editor, wrong units, a missing test configuration and calculation-only support for a physical test all blocked submission. |
| 2 | Passed locally | Quality returned the request. The original decision, rationale, reviewer focus, author response and seven new approvals remained in the saved snapshot. Removing the objector or recycling an earlier vote failed. |
| 3 | Passed locally | A draft based on revision 1 retained the revision 2 drawing and its own test log after rebase. Five items and four connections survived. Conflicting part edits and incompatible source sets left the original draft intact. |
| 4 | Passed locally | Exact revision links, two product IDs, history navigation and an unchanged BOM value from revision 1 survived the revision 2 drawing update. Unknown or ambiguous links failed explicitly. Earlier graphs were read-only. |
| 5 | Passed locally | Mixed edits that would discard new evidence were rejected. Canceling browser Back or header navigation left the typed draft intact. |
| 6 | Passed locally | Reviewers opened a requested change or assignment. Search and **Awaiting me** narrowed the register. The author could see outstanding decisions and could not save early. |
| 7 | Passed locally | The proposal preserved linked sources and left gaps unresolved. Placeholder and unchanged artifact values were blocked. The source opened again from the approved graph. |
| 8 | Open on public site | The locally built preview offered local drafting, reload and Markdown export. It explained unavailable review and graph storage. The public changes API still returned 503. |
| 9 | Passed locally | Setup preceded sign-in on an empty workspace. Drafting from attached text, including Ctrl+Enter, worked without live analysis. The handoff showed the product ID before sharing. |
| 10 | Passed locally | The old and new report rows remained independently inspectable. Wrong numeric values were rejected. A changed firmware field with the same result triggered a checksum warning. Changing bytes after approval prevented saving. |
| 11 | Passed locally | With two reviewers open, the second received 409. Reload kept the rationale, cleared the decision, and accepted a new choice. The login regression passed. |
| 12 | Passed locally | Both ZIP files passed independent checksum, CRC and exact-original comparisons. Saved JSON matched the package. A changed snapshot or missing original blocked the export. |
| 13 | Passed locally | The phone picker reached FW-READ and the proposed change touched only that artifact. Controls for drafting, account access and export remained reachable at 320 px. Small graph labels still benefit from zoom. |
| 14 | Passed locally | A fresh local session opened AM-02 revision 1 and its approval after signing in. Managed password return paths were checked with unit tests. A live managed account was outside the exercise. |

## Engineering responsibilities used for the walkthrough

The eight postings below informed the test cases. They illustrate a range of responsibilities across four employers. Nobody from these organizations participated or endorsed the result. The systems account authored AM-02. Seven other accounts exercised assigned reviews. All decisions were scripted.

| Role and employer source | Job responsibility used | Exercise |
| --- | --- | --- |
| [Systems engineering · Boston Scientific](https://jobs.bostonscientific.com/job/Maple-Grove-Principal-Systems-Engineer-P5-MN-55311/1448949400/) | Trace requirements and manage interfaces across disciplines. | Bind the independent-read requirement to an acceptance method and evidence. |
| [Electrical hardware · Amazon Lab126](https://www.amazon.jobs/en/jobs/10603032/hardware-development-engineer-asia-development-center) | Assess boards and validate electrical interfaces with firmware and manufacturing. | Identify the address collision, compare channel isolation with independent buses. |
| [Mechanical design · Apple](https://jobs.apple.com/tr-tr/details/200581776-3435/in-region-product-design-engineer-mechanical?team=HRDWR) | Check enclosure fit and tolerance and respond to build issues. | Carry the drawing, board-only clearance calculation and connector exclusion into review. |
| [Embedded firmware · Amazon Devices](https://www.amazon.jobs/en/jobs/10596462/software-development-engineer-ii-alexa-connectivity-devices) | Bring up interfaces and debug behavior with hardware engineers. | Inspect the driver address and identify the firmware configuration used for the run. |
| [Hardware validation · Amazon](https://amazon.jobs/en/jobs/10510773/hw-validation-engineer-amazon-leo-hardware-development) | Agree acceptance criteria, analyze failures and document results. | Try the wrong verification method, a failing result and a corrected report. |
| [Manufacturing quality · Apple](https://jobs.apple.com/en-us/details/200662571-3435/thermal-manufacturing-quality-engineer) | Audit test results and drive corrective action. | Return the change, inspect the response and verify that approval cannot be reused. |
| [Configuration and NPI · Noctrix Health](https://job-boards.greenhouse.io/noctrixhealth/jobs/5430428008) | Maintain the bill of materials, document history and engineering change approvals. | Trace each changed artifact and open the correct revision after a second change. |
| [Hardware program management · Amazon](https://amazon.jobs/en/jobs/10600455/sr-technical-program-manager-server-hardware-engineering-edge-ai-ml-accelerator-team) | Coordinate build readiness, dependencies and risks. | Identify which reviews are outstanding, which change is stale and what still blocks release. |

## Reference hardware and assumptions

The example change adds a second SHT40 breakout to a hypothetical air monitor. Adafruit documents a [fixed I²C address of 0x44 and channel isolation options](https://learn.adafruit.com/adafruit-sht40-temperature-humidity-sensor/pinouts). The [driver header](https://github.com/adafruit/Adafruit_SHT4X/blob/546b3026caf76597197239919a8f861fa9810100/Adafruit_SHT4x.h#L27) uses that default. The outer dimension wires in the [EAGLE board file](https://github.com/adafruit/Adafruit-SHT40-PCB/blob/40fe2b3aca1aaa3b2185d3d138e77d5b043a56e1/Adafruit%20SHT40.brd#L192-L199) span 25.40 by 17.78 mm. The [manufacturer's downloads](https://learn.adafruit.com/adafruit-sht40-temperature-humidity-sensor/downloads) include schematic and fabrication references.

The proposed switch family has a [four-channel option from Texas Instruments](https://www.ti.com/product/PCA9546A). The exercise assumes one channel selected per read. The alternative uses two independent controller buses. Neither configuration was built.

Two nominal 25.40 mm outlines in an assumed 56.00 mm internal span with a 2.00 mm gap leave 3.20 mm total, or 1.60 mm per side when centered. That leaves just 0.10 mm above the assumed 1.50 mm threshold. The calculation excludes tolerance, wiring, connector access, switch placement, thermal coupling and assembly variation. The enclosure, program targets, people, lot IDs, readings and approvals are fixtures. No adapter connected to hardware. Nothing here qualifies a product for manufacture.


## What we executed

### AM-02 — Cross-functional change review

1. Imported the [interface note](../tests/hardware-team/monitor-interface.txt) from a local objective. The design compared two alternatives and tracked changes to BOM-27 and FW-READ. The author assigned seven distinct review questions from the [role exercise](../tests/hardware-team/case.mjs).
2. Attempted to satisfy a physical-test requirement with a calculation and then with a failing report. Both were blocked. The [synthetic channel report](../tests/hardware-team/channel-readout.csv) has three errors over 1,000 reads on firmware 2.0 and zero over 1,000 on 2.1. This CSV contains two summary rows. It contains no raw reads and offers no evidence that a device ran.
3. Linked row 2 to the active result and explained the failed first row. Quality requested the firmware change and a retest explanation. The author responded. All seven reviewers checked the revised record in separate sessions. Saved revision 1 included the previous failure, the objection, the response and the final decisions.
4. Created parallel drawing and firmware changes from revision 1. Two reviewers opened the same drawing. The second resolved a stale vote while retaining the note. The drawing became revision 2. Rebasing the firmware draft preserved both sets of independent graph edits. That draft remained unapproved.
5. Reopened both revisions, followed their approval links, checked the original file, and started a proposal on FW-READ alone. The existing BOM value still pointed to revision 1. After a restart a different reviewer downloaded the same approved snapshot and the original report.

### SHT4X-EVENT — Published firmware correction

The [Adafruit change](https://github.com/adafruit/Adafruit_SHT4X/commit/04434ca2198ffbe74a6e9b3825ab00bf8af9e56f) corrects a humidity event tagged as ambient temperature. The [host harness](../scripts/replay-sht4x.mjs) checks the SHA-256 of both complete source files, extracts the two original event builders, and compiles each pair against a minimal C++17 test double. It checks identifiers, payloads and timestamps before counting wrong type tags. The reference run used Apple Clang 17 on arm64.

| Exact input | Temperature tag | Humidity tag | Incorrect tags |
| --- | --- | --- | --- |
| [Earlier driver, lines 244–261](https://github.com/adafruit/Adafruit_SHT4X/blob/546b3026caf76597197239919a8f861fa9810100/Adafruit_SHT4x.cpp#L244-L261) | Correct | Temperature | 1 of 2 |
| [Corrected driver, lines 244–261](https://github.com/adafruit/Adafruit_SHT4X/blob/04434ca2198ffbe74a6e9b3825ab00bf8af9e56f/Adafruit_SHT4x.cpp#L244-L261) | Correct | Relative humidity | 0 of 2 |

The [CSV](../tests/hardware-team/driver-replay.csv) records those executions. The [method and limits](../tests/hardware-team/driver-replay.txt) identify the files, controls and test doubles. The inputs were artificial. No sensor, target toolchain, hardware bus or binary compatibility was tested. This narrow check cannot establish driver reliability or accuracy.

A firmware account submitted the CSV as **simulation**. The first row blocked submission. Caid Labs required a disposition after selecting the corrected row. Validation, quality and systems accounts opened the underlying CSV in the review, then recorded simulated decisions. The automated regression also tried to count the passing simulation as physical evidence and changed the report bytes after approval. Both operations failed as intended.

To repeat the optional C++ test, download the two linked raw source files unmodified as `earlier.cpp` and `corrected.cpp` outside the checkout. With Node 26 and a C++17 compiler available, run the following from the repository root, substituting those file paths. The harness operates offline.

```sh
node scripts/replay-sht4x.mjs /path/to/earlier.cpp /path/to/corrected.cpp | cmp - tests/hardware-team/driver-replay.csv
```

### Verification record

- `npm run check` passed 34 domain and store tests, 111 workspace tests and 18 analysis tests, followed by lint, production compilation and disposable HTTP tests. The managed identity checks use a local issuer. They sent no mail. The analysis tests use controlled providers.
- `npm run test:browser`, `npx tsc --noEmit`, `npm ls --depth=0` and `git diff --check` passed. The [browser test](../scripts/verify-review-browser.mjs) exercises the local production build and a separate temporary database. The [team exercise](../scripts/verify-hardware-team.mjs) runs during the HTTP check. The larger manual-scripted walkthrough also inspected desktop, 788 × 640, 375 × 812 and 320 × 568 views.
- Each downloaded ZIP passed a second reader's CRC checks, all five SHA-256 checks and byte comparisons against both input files. The independently exported AM-02 JSON matched the archived JSON. The SHT4X-EVENT JSON matched the API record. Both saved digests matched the snapshot and manifest. See [verification instructions](persistent-change-workflow.md#reports-and-review-packages).
- Both local server modes were built and tested separately. With `VERCEL=1`, local drafting, keyboard submission, reload and Markdown export worked without a shared-workspace request. Review and graph routes explained the limitation and linked back to local proposals.
- The public [workspace](https://caid-labs.vercel.app/workspace) still served its older bundle. [Changes](https://caid-labs.vercel.app/changes) returned a page, the [changes API](https://caid-labs.vercel.app/api/changes) returned 503 for missing persistent storage, and the [graph](https://caid-labs.vercel.app/graph) contained the example rover. This was observed twice on December 13. The live site was left unchanged.

## What remains before a team relies on this

**Hosting owner.** For a small pilot, use one persistent Node server with a backed-up volume and HTTPS. Before opening public team review, verify authenticated membership, backup restoration, two independent sessions and one surviving approved revision after a restart. On Vercel, use a managed transactional store and durable execution for analysis. The SQLite serverless guard is intentional. See the [hosting contract](persistent-change-workflow.md#production-hosting-contract).

**Pilot owner.** Choose one actual change and name an author and reviewers. The questions below are proposed checks for a live pilot. They have not been answered by human participants.

| Responsible team | Evidence to capture | Stop the pilot if |
| --- | --- | --- |
| Systems and program | A requirement, configuration, exact revision, acceptance method, named approvers and scope exclusions | Any reviewer sees the wrong revision or an approval is carried into a different round. |
| Electrical and firmware | Board revision, device identifiers, bus configuration, firmware commit and time-stamped channel trace | Channel identity or the tested build cannot be reconciled with the report. |
| Mechanical | Drawing revision, installed switch and cable envelope, tolerances and measured fit | A nominal calculation is the only evidence for physical fit. |
| Test and quality | Instrument ID, calibration status, procedure, raw readings, analysis version, uncertainty, failed run and retest | A failure disappears, a nonconforming method passes, or a reviewer loses a note during a concurrent review. |
| NPI and configuration management | Approved BOM and drawing revisions, effectivity, original files and verified archive in a second account | Any file hash, approval, part value or configuration differs, or a design approval is presented as release authorization. |

Record time to find the assigned review, first-pass completeness, revision mismatches, lost notes, invalid approvals and file verification failures. Target zero for the last four, with every required reviewer independently locating the original evidence. Establish a realistic time target with the team after watching the first pilot.

**Limits.** The product has one shared membership boundary. Verify the real identity provider and access model before admitting confidential designs. Existing integrations that omit the explicit verification plan retain broad method acceptance. Manual measurements, labels, calibration and test conditions still depend on reviewer judgment. Source hashes establish file consistency. They cannot establish a physical fact or a human signature. No deployment, model-accuracy evaluation, live managed sign-in, physical validation or customer usability study was performed. Browser checks used Chromium with simulated viewport sizes. Test keyboard-only use, screen readers, real touch devices, long register lists and production report sizes before rollout.
