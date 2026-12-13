# Caid Labs · Hardware team workflows

December 13, 2026 · Local development · Six industries, 24 examples

**Start with jigs and fixtures.** A toolmaker can show a changed contact surface, metrology can supply the readings, and production can confirm how operators identify and load the fixture. One disagreement about the measurement or revision is enough to exercise the full review process.

## Pilot order

| Industry in development order | First pilot · 4 | Next · 10 | Specialist review · 10 |
| --- | --- | --- | --- |
| 1. [Manufacturing](#manufacturing) | Jigs and fixtures, Sheet metal parts | Pump sets | Process skids |
| 2. [Product design](#product-design) | Enclosures | Housings, Heat sinks, Moulded parts | — |
| 3. [Robotics](#robotics) | Grippers | End effectors, Machine frames | Robot cells |
| 4. [Construction](#construction) | — | Ductwork, Bathroom pods | Plant rooms, Steel frames |
| 5. [Automotive](#automotive) | — | Tooling | Mounts, Battery housings, Suspension parts |
| 6. [Aerospace](#aerospace) | — | Brackets | Ground equipment, Fittings, Ducting |

The order reflects fit with the current local workflow. Priority goes to changes with a named artifact, a repeatable check and a second person who can independently inspect the record. The first four cases meet all three with a small scope. The next ten depend on specific equipment, supplier records or model exports. The last ten need specialist controls outside the app. Market demand, customer adoption and willingness to pay remain unmeasured.

## Run one change locally

1. Start the [local workspace](../README.md#get-started) and open **Objectives → Team workflows** at `/workspace`. Pick an industry, search by part or role, or compare handoffs in the details. No model is required.
2. For practice, choose **Open example**. It creates a separate proposal in browser storage with an original text request and an example product ID. Edit the proposed design and check. **Export review** downloads a Markdown copy. An existing objective stays intact.
3. For a new product, choose **Use my own data**. Supply the artifact ID, drawing revision, current design, objective and constraints. Attach your source documents. Edit the suggested metric, method, units, handoffs and evidence list for the project. Set the target and conditions from your specification. Existing products should start from their current saved graph to retain revision history.
4. Sign in to the [local team workspace](persistent-change-workflow.md#run-locally). **Review change** shares the draft and files with workspace members. Compare both options under **Design** and explain the selection. Under **Evidence**, attach a report, identify its configuration and check the selected CSV cell against the original file. The team owns measurement collection and any calculations.
5. In **Review**, select an independent member. Choose a handoff and edit its scope. Example roles and checked preparation tasks carry no voting authority. A failed result needs an explanation on retest. A returned review needs a response and another decision.
6. After approval, save a revision. Have a second person open the package and find the changed artifact, original result, test conditions and reviewer scope without asking the author. Use the saved graph to start the next revision.

**Pilot measurements** · Record time from the first proposal to a reviewable draft, requests for clarification about the baseline or units, and whether a second person can recover the original evidence. Repeat after one changed part revision. Stop if the workflow loses a failed run, accepts a missing result, mixes sample and project evidence or carries old approvals over a design change.

**Demo boundary** · A Vercel-mode build offers three example workflows for jigs and fixtures, enclosures and grippers. It supports editing and Markdown export in the browser. Team identities, shared decisions and saved revisions run on the local server. Use synthetic data for demos.

**Scope of evidence** · The role links describe responsibilities. The industry links give examples of methods or processes. Each scenario combines these into a fictional exercise. Part numbers, designs, targets, conditions, assignments and values are illustrative. They are neither vendor specifications nor evidence of actual performance. No listed employer participated. Supplier qualification, commissioning, product release and regulatory sign-off stay with the responsible organizations.

## What the software checks

- All 24 examples have a source, two options, three handoffs and one planned check. The server imports them into separate drafts without measurements, selected options, assigned users or decisions. A zero limit remains distinct from an empty target.
- The four first pilots have a synthetic regression from a failing CSV row through a second row, a required explanation, an independent test account, a revision and a checked export. The fixture files exercise software behavior only.
- Reproduce with `npm run check` and then `npm run test:browser`. The browser test uses its own loopback server and disposable accounts. See the [original audit](hardware-team-audit.md) for the separate cross-functional test and the hosting limitation.

## Manufacturing

Start here. The designer and inspector can identify one drawing revision, measure one change and exchange a small report.

[Bosch · Prototypes engineer](https://jobs.smartrecruiters.com/BoschGroup/744000163899384-prototypes-engineer) · Turns drawings into fixture and build requirements, then coordinates assembly, inspection and testing. The example connects the toolmaker’s change to the measurements a second reviewer needs.

### Jigs and fixtures · First pilot

**Stop a housing from shifting in its inspection nest** · Tooling engineer · `JIG-14`

The housing rocks between two locating pads after a rib change.

- **Keep fixed** · Housing drawing datums and the inspection program.
- **Option A** · Relieve the nest under the new rib and retain the locating pads. Quick to machine, but the modified nest only accepts the new housing.
- **Option B** · Fit interchangeable locating inserts for both housing revisions. Supports mixed production and adds an insert identification step.
- **Collect** · Nest drawing and reload measurements
- **Illustrative check** · Maximum variation in seated height ≤ 0.1 mm · physical test. Use the same reference housing for ten reloads. Record the highest minus lowest seated height.

1. Toolmaker — mark the modified contact surfaces on the nest drawing.
2. Metrology — check the probe setup and ten individual readings.
3. Production lead — confirm the revision marking and operator loading sequence.

**Why this priority** · A small team can repeat one measurement and trace the change to one drawing. Background reading from [Formlabs · Dorman test fixtures](https://formlabs.com/uk/blog/3d-printing-helps-dorman-keep-pace-with-automotive-oems/).

### Sheet metal parts · First pilot

**Keep a connector cutout clear of the bend** · Sheet metal designer · `PANEL-07`

The supplier flagged a cutout that distorts during forming.

- **Keep fixed** · Panel envelope and connector type.
- **Option A** · Move the opening inward and update the flat pattern. Keeps the bend tool but changes connector alignment.
- **Option B** · Change the flange relief and keep the opening in place. Preserves the cable route and requires a new forming trial.
- **Collect** · Bend drawing, supplier markup and first-off dimensions
- **Illustrative check** · Minimum cutout clearance after forming ≥ 3 mm · physical test. Measure the shortest cutout-to-bend distance on five first-off panels using the drawing datum. Report the minimum.

1. Fabricator — mark tooling constraints on the flat pattern.
2. Electrical designer — check connector and cable fit.
3. Quality technician — compare the five readings with the drawing revision.

**Why this priority** · Supplier feedback and a first-off inspection make the revision easy to check. Background reading from [Protolabs · Sheet metal manufacturability](https://www.protolabs.com/help-center/sheet-metal-quoting-and-dfm/).

### Pump sets · Next

**Compare two pump sets at the specified flow** · Applications engineer · `PUMP-02`

The existing set falls below the requested head at the duty point.

- **Keep fixed** · Fluid, base footprint and specified flow.
- **Option A** · Specify the supplier’s alternate pump set on the same base. Reuses the base but changes service spares.
- **Option B** · Keep the pump family and request an alternate impeller selection. Simplifies spares but needs a revised performance curve.
- **Collect** · Duty specification, performance curve and test certificate
- **Illustrative check** · Head at the duty point ≥ 22 m · physical test. Use the supplier test report for water at 12 m³/h on the identified serial number. Compare measured head at that flow.

1. Supplier engineer — identify the offered pump, impeller and performance curve.
2. Test engineer — match the report to the duty point and serial number.
3. Maintenance lead — check the service envelope and spare parts list.

**Why this priority** · The team needs a matched test point and supplier data. Background reading from [KSB · Pump acceptance testing](https://www.ksb.com/en-global/centrifugal-pump-lexicon/article/acceptance-test-1116932).

### Process skids · Specialist review

**Reconcile utility connections before factory acceptance** · Package engineer · `SKID-04`

The fabricator’s connection list disagrees with the site interface schedule.

- **Keep fixed** · Approved process diagram and equipment list.
- **Option A** · Revise the skid connection plate to match the site schedule. Avoids site work but changes a fabricated part.
- **Option B** · Revise the site connection schedule against the built module. Avoids shop rework but changes site coordination.
- **Collect** · Interface schedule, tagged photos and factory acceptance log
- **Illustrative check** · Unresolved connection discrepancies ≤ 0 items · physical test. Compare every labeled connection on the assembled skid with the signed interface schedule at the witnessed shop inspection.

1. Process engineer — reconcile each tag with the approved diagram.
2. Fabricator — record as-built positions and plate revision.
3. Customer inspector — review the discrepancy log and witness record.

**Why this priority** · A witnessed multi-party acceptance process needs controls beyond a single numeric check. Background reading from [Alfa Laval · Skid acceptance at Leemberg](https://www.alfalaval.com/industries/marine-transportation/marine/marine-service/finding-ways-in-marine-service/keeping-social-distance-by-moving-skids/).

## Product design

Bench-level fit checks expose electrical and mechanical interface errors early. Thermal and mould trials need more controlled conditions.

[Apple · Product design engineer](https://jobs.apple.com/en-us/details/200581775-3715/product-design-engineer-mac-input?team=STDNT) · Combines tolerances, design choices, testing and production ramp. The enclosure example keeps the board revision fixed and asks the validation engineer to check connector fit.

### Enclosures · First pilot

**Clear the USB plug without moving the board** · Mechanical designer · `CASE-12`

The overmould on the new cable touches the enclosure lip.

- **Keep fixed** · Board location, mounting bosses and connector datum.
- **Option A** · Widen the front-panel opening around the connector. Uses the existing board but reduces the visible lip.
- **Option B** · Recess the inside edge and keep the exterior opening. Preserves the front face and adds a machining operation.
- **Collect** · Panel drawing, connector envelope and assembled fit log
- **Illustrative check** · Minimum plug clearance ≥ 0.8 mm · physical test. Measure the smallest gap on three assembled units with the specified cable fully seated. Include all four sides.

1. Electrical engineer — confirm connector position and board revision.
2. Industrial designer — review the exposed lip and visible gaps.
3. Validation engineer — record plug fit on each assembled unit.

**Why this priority** · The electrical and mechanical handoff is easy to reproduce on a bench. Background reading from [Protolabs · Sheet metal enclosures](https://www.protolabs.com/resources/design-tips/designing-sheet-metal-enclosures/).

### Housings · Next

**Close a visible seam between housing halves** · Mechanical designer · `BODY-05`

A new internal boss prevents the two shells seating flush.

- **Keep fixed** · External profile and fastener pattern.
- **Option A** · Shorten the interfering boss on the rear shell. Changes one tool feature but reduces engagement.
- **Option B** · Add local clearance to the opposing shell. Retains the boss and changes the second mould.
- **Collect** · Section drawing and seam inspection map
- **Illustrative check** · Largest seam gap ≤ 0.4 mm · physical test. Use the assembly drawing’s fastening sequence. Record the widest of eight marked seam points across three matched pairs.

1. Toolmaker — identify the affected cavity and boss.
2. Assembly engineer — confirm fastening sequence and mating shell versions.
3. Quality engineer — review the gap map by cavity pair.

**Why this priority** · The result depends on matching cavity pairs and assembly conditions. Background reading from [Protolabs · Design for mouldability](https://www.protolabs.com/resources/design-for-moldability-toolkit/).

### Heat sinks · Next

**Reduce temperature rise in a fan-cooled controller** · Thermal engineer · `SINK-08`

A board revision moves the heat source behind a cable bundle.

- **Keep fixed** · Controller load, fan setting and board position.
- **Option A** · Orient the fins along the measured airflow. Fits the available height but changes the mounting detail.
- **Option B** · Increase fin area within the existing mounting pattern. Preserves mounting and reduces space for the cable bundle.
- **Collect** · Thermal setup sketch, load record and time series
- **Illustrative check** · Steady-state base temperature rise ≤ 25 °C · physical test. At the same 12 W load and fan setting, subtract inlet air temperature from base temperature after stabilization. Record both traces.

1. Electrical engineer — confirm the applied load and board variant.
2. Mechanical engineer — check fin orientation and airflow restrictions.
3. Test engineer — review sensor placement, stabilization and ambient trace.

**Why this priority** · The comparison needs controlled airflow and consistent sensor placement. Background reading from [Advanced Thermal Solutions · Heat sink testing](https://www.qats.com/cms/wp-content/uploads/2013/09/Qpedia_Oct08_How-Air-Velocity-Affects-HS-Performance.pdf#page=4).

### Moulded parts · Next

**Reduce sink marks beside a rib** · Product designer · `TRIM-03`

First samples show a depression on the cosmetic face opposite the rib.

- **Keep fixed** · Resin grade, texture and mating features.
- **Option A** · Reduce the rib root thickness on the tool insert. Changes the insert and needs a stiffness review.
- **Option B** · Move the rib away from the visible surface. Preserves the rib section and affects adjacent assembly space.
- **Collect** · Tool revision, cavity map and surface profiles
- **Illustrative check** · Maximum surface depression ≤ 0.15 mm · physical test. Use the same profile trace across the rib after a fixed conditioning period. Compare the worst result across the pilot cavities.

1. Moulding engineer — capture resin lot and process window.
2. Toolmaker — map the change to the insert and cavity IDs.
3. Quality engineer — review profiles and appearance samples per cavity.

**Why this priority** · A useful follow-on once the team has controlled trial samples. Background reading from [Protolabs · Nokia moulding project](https://www.protolabs.com/en-gb/resources/case-studies/nokia/).

## Robotics

Start with one tool or fixture. Cell-wide comparisons depend on versioned programs and simulation inputs.

[Amazon · Mechanical engineer, manipulation](https://amazon.jobs/en-gb/jobs/10496157/member-of-technical-staff-mechanical-engineer-manipulation-frontier-ai-robotics) · Designs grippers, end-of-arm tooling and data collection fixtures. The example connects a jaw change to repeatable placement measurements for two variants.

### Grippers · First pilot

**Locate a second casting with the same gripper** · Tooling designer · `JAW-03`

A second casting variant sits off-centre in the original fingers.

- **Keep fixed** · Wrist interface, receiving nest and casting datums.
- **Option A** · Fit profiled jaw inserts for the new casting. Keeps the wrist tooling but requires insert identification.
- **Option B** · Use a dedicated finger pair for each casting variant. Improves separation at the cost of more tooling changes.
- **Collect** · Finger drawing, casting variants and transfer log
- **Illustrative check** · Maximum placement offset ≤ 0.5 mm · physical test. Compare recorded placement centres to the receiving nest datum for 30 transfers of each variant. Use the largest absolute offset.

1. Machining lead — identify the two casting revisions and contact faces.
2. Robotics engineer — verify the gripper and program revision in the run log.
3. Quality technician — inspect offsets for each casting independently.

**Why this priority** · The case isolates a part change and a measurable placement outcome. Background reading from [Universal Robots · WST Fab machine tending](https://www.universal-robots.com/case-stories/wst-fab/).

### End effectors · Next

**Keep the camera aligned after tool swaps** · Automation engineer · `EOAT-06`

Image registration drifts after the camera head is reinstalled.

- **Keep fixed** · Camera, lens and reference target.
- **Option A** · Add repeatable locating features to the camera adapter. Reduces alignment work but changes the adapter drawing.
- **Option B** · Keep the adapter and run registration after each swap. Avoids new tooling and adds a calibration task.
- **Collect** · Adapter drawing, calibration record and image offsets
- **Illustrative check** · Worst registration error ≤ 2 px · physical test. Compare the reference target centre after ten swaps using the same camera settings and calibration file.

1. Tool designer — inspect locating faces against the interface drawing.
2. Vision engineer — verify calibration ID and target coordinates.
3. Validation lead — reconcile captured images with the swap sequence.

**Why this priority** · Requires calibration history alongside the mechanical change. Background reading from [Universal Robots · All Axis tooling](https://www.universal-robots.com/case-stories/all-axis-machining/).

### Machine frames · Next

**Align two stations on a modular frame** · Machine designer · `FRAME-11`

The new conveyor bed changes the handoff height between stations.

- **Keep fixed** · Station footprints and conveyor model.
- **Option A** · Revise the mounting cross-member height. Maintains the datum and requires a frame drawing revision.
- **Option B** · Use an adjustable mounting plate at the transfer station. Adds adjustment range and a setup check.
- **Collect** · Frame drawing, cut list and datum survey
- **Illustrative check** · Maximum handoff height mismatch ≤ 0.6 mm · physical test. Compare the two bed heights at the three marked transfer positions against the same surveyed datum.

1. Frame supplier — revise the cut list and assembly drawing.
2. Integration engineer — review station datum references.
3. Metrology — verify the as-built height survey.

**Why this priority** · Needs an assembled frame and a shared measurement datum. Background reading from [Vention · Equipment design review](https://vention.io/resources/101/design-review-checklist-101/download.pdf#page=1).

### Robot cells · Specialist review

**Check a revised cell layout against the cycle budget** · Cell integrator · `CELL-02`

A second product mix increases queueing at the shared load station.

- **Keep fixed** · Product mix, model boundary and station cycle assumptions.
- **Option A** · Move the buffer in the simulation and revise the sequence. Reduces waiting in the model and requires a layout review.
- **Option B** · Keep the buffer location and change scheduling in the model. Avoids a physical move and needs different control logic.
- **Collect** · Layout revision, simulation inputs and cycle report
- **Illustrative check** · Simulated mean cycle time ≤ 45 s · simulation. Run the same 100-part job mix after warm-up in both simulation revisions. Compare mean time per completed part.

1. Industrial engineer — freeze the part mix and baseline timing.
2. Controls engineer — identify the modeled sequence and assumptions.
3. Production engineer — check simulated throughput against line observations.

**Why this priority** · Simulation requires separate integration, commissioning and site acceptance. Background reading from [ABB · Integrated welding cell](https://new.abb.com/news/detail/11776/integrated-welding-cell-helps-major-agricultural-machinery-manufacturer-to-cut-production-times-by-two-thirds).

## Construction

Work from exported issues and surveys. Keep clash detection and model editing in the team’s BIM software.

[Bechtel · BIM VDC coordinator](https://jobs.bechtel.com/us/en/job/296455/PIIM-BIM-Coordinator) · Checks intersecting models, routes conflicts to people and tracks closure. The ductwork case links each interface question to a revision and a coordination report.

### Ductwork · Next

**Resolve a corridor duct and beam clash** · Building services coordinator · `DUCT-17`

The coordinated model shows a supply duct crossing a beam.

- **Keep fixed** · Beam geometry, terminal locations and ceiling level.
- **Option A** · Offset one duct section within the available ceiling zone. Keeps the beam unchanged and adds bends.
- **Option B** · Change the duct profile through the constrained bay. Avoids the offset and requires airflow review.
- **Collect** · Coordinated model revisions, clash report and spool drawing
- **Illustrative check** · Open clashes in the affected bay ≤ 0 clashes · simulation. Run the same clash rules against the coordinated revisions including insulation and support envelopes. Restrict the report to the named bay.

1. Structural engineer — confirm the issued beam model.
2. Ventilation designer — check pressure loss and access constraints.
3. Duct fabricator — review the spool drawing against the clash report.

**Why this priority** · Useful with exported coordination reports. Model geometry stays in the authoring tool. Background reading from [Autodesk University · Volvo coordination study](https://static.au-uw2-prd.autodesk.com/Class_Handout_BLD124206_Design_BIM_LOD_400Case_Study_of_Volvo_Successes_Limitations_and_Lessons_Learned_Anthony_Offak_1.pdf#page=14).

### Bathroom pods · Next

**Align a pod outlet to the floor opening** · Pod design coordinator · `POD-09`

The prototype outlet position conflicts with the builder’s opening schedule.

- **Keep fixed** · Pod footprint and surveyed grid datum.
- **Option A** · Shift the outlet within the pod service zone. Keeps the slab opening but affects the pod service drawing.
- **Option B** · Re-coordinate the opening schedule before site issue. Preserves the pod standard and changes site documentation.
- **Collect** · Opening schedule, service drawing and prototype survey
- **Illustrative check** · Outlet centre deviation ≤ 4 mm · physical test. On the prototype, compare the measured outlet centre with the approved setting-out point using the project datum.

1. Site surveyor — confirm the opening schedule and project grid.
2. Services engineer — check the revised interface drawing.
3. Factory inspector — record prototype dimensions and outstanding exceptions.

**Why this priority** · A repeatable prototype can anchor factory and site handoffs. Background reading from [Offsite Solutions · Pod manufacture](https://www.offsitesolutions.com/manufacture).

### Plant rooms · Specialist review

**Preserve the filter withdrawal path in a plant module** · Mechanical services lead · `PLANT-05`

The supplier’s replacement unit has a longer filter cassette.

- **Keep fixed** · Module envelope, door location and unit connection points.
- **Option A** · Move the adjacent services rack in the coordination model. Recovers access and changes the support layout.
- **Option B** · Specify a shorter cassette from the equipment supplier. Retains the rack and changes the maintenance parts list.
- **Collect** · Equipment submittal, model section and access report
- **Illustrative check** · Modelled withdrawal space ≥ 750 mm · simulation. Check the supplier’s service envelope in the coordinated model at the recorded equipment and rack revisions.

1. Equipment supplier — issue the maintenance envelope.
2. Module fabricator — coordinate supports and services.
3. Facilities engineer — review access and confirm the site check still required.

**Why this priority** · Requires equipment, fabrication and facilities coordination before field checks. Background reading from [SES · Quadram Institute](https://www.ses-ltd.co.uk/projects/group/high-tech/quadram-institute/).

### Steel frames · Specialist review

**Reconcile revised steelwork interface drawings** · Steel detailer · `FRAME-22`

A revised grid reference differs across the issued connection details.

- **Keep fixed** · Engineer-issued design basis and approved connection references.
- **Option A** · Reissue the affected shop details against the resolved grid. Creates a coordinated set but requires a revision check for each sheet.
- **Option B** · Hold the affected details until a consolidated design issue. Avoids an interim drawing issue but affects fabrication scheduling.
- **Collect** · Clarification response, mark list and shop drawing register
- **Illustrative check** · Unresolved drawing references ≤ 0 items · calculation. Count unmatched detail IDs and superseded sheet references in the affected issue register. Preserve the checked register.

1. Design engineer — close the grid clarification request.
2. Fabrication lead — identify affected marks and drawing issues.
3. Document controller — check the return status and superseded details.

**Why this priority** · Document reconciliation cannot replace structural review or fabrication authorization. Background reading from [AISC · Shop drawing review](https://www.aisc.org/bridges/aashtonsba-collaboration/collaboration-documents/guideline-g-documents/).

## Automotive

Start with tooling. Ask supplier quality to define lot traceability, production checks and customer sign-off before expanding.

[Zoox · Senior supplier quality engineer](https://jobs.lever.co/zoox/972635b6-713a-44cf-b82f-87a504bcdf3f) · Supports supplier tooling changes, production readiness and dimensional reviews. The role covers interior parts. Here the same review responsibilities inform a tooling example.

### Tooling · Next

**Cut changeover time on a trim fixture** · Manufacturing engineer · `TOOL-16`

A common fixture takes too long to switch between two trim variants.

- **Keep fixed** · Trim datums, work station and inspection sequence.
- **Option A** · Use keyed removable locators for the variant features. Reduces adjustments and adds locator inventory.
- **Option B** · Build a complete fixture for each variant. Avoids insert changes but adds storage and duplication.
- **Collect** · Tool drawing, changeover log and first-off records
- **Illustrative check** · Longest accepted changeover ≤ 8 min · physical test. Time five changeovers from the last accepted part of one variant to the first accepted part of the next. Include inspection.

1. Toolmaker — verify locator identity for each variant.
2. Line supervisor — record operator and changeover times.
3. Quality engineer — reconcile first-off acceptance with the time log.

**Why this priority** · A follow-on to fixture work once line timing and acceptance are available. Background reading from [Formlabs · Productive Plastics tooling](https://formlabs.com/blog/manufacturing-aids-productive-plastics/).

### Mounts · Specialist review

**Compare mount interface measurements across suppliers** · Supplier quality engineer · `MT-08`

The second source uses a different inspection datum for the mount.

- **Keep fixed** · Released geometry, material specification and drawing datums.
- **Option A** · Align the supplier fixture to the released interface drawing. Creates comparable measurements and requires a fixture study.
- **Option B** · Use a common independent inspection laboratory for both sources. Avoids fixture changes and adds sample logistics.
- **Collect** · Drawing characteristic, measurement study and lot report
- **Illustrative check** · Maximum absolute centre distance error ≤ 0.2 mm · physical test. Compare five parts per supplier with the same datum setup and record deviations by lot and part serial.

1. Design engineer — confirm the characteristic and released drawing.
2. Supplier metrology — provide fixture and measurement study IDs.
3. Plant quality — review differences by supplier and lot.

**Why this priority** · A production source change needs supplier qualification beyond dimensional agreement. Background reading from [AIAG · Automotive quality tools](https://www.aiag.org/expertise-areas/quality).

### Battery housings · Specialist review

**Trace leak-test results to a housing revision** · Battery enclosure quality lead · `TRAY-04`

Inspection reports for two empty tray revisions were combined in a single file.

- **Keep fixed** · Customer-approved inspection procedure and acceptance limits.
- **Option A** · Record the drawing revision in the supplier’s test export. Simplifies traceability and changes the supplier report format.
- **Option B** · Join the export to the build manifest using the tray serial number. Preserves the report format but adds a reconciliation step.
- **Collect** · Housing serial register and supplier inspection export
- **Illustrative check** · Test records without a matching tray revision ≤ 0 records · calculation. Join the report to the issued serial register. Count missing, duplicated or ambiguous matches and retain the exceptions.

1. Supplier engineer — identify tray revisions and lot boundaries.
2. Test engineer — match report IDs to the approved procedure revision.
3. Plant quality — resolve missing or ambiguous serial records.

**Why this priority** · Traceability alone cannot determine leak integrity or vehicle suitability. Background reading from [INFICON · Housing leak testing](https://www.inficon.com/media/5407/download/Leak-Testing-of-Battery-Packs-for-E-Vehicles.pdf?inline=true&language=en&v=1#page=2).

### Suspension parts · Specialist review

**Audit a revised suspension part inspection package** · Supplier quality engineer · `SUSP-31`

Supplier reports reference characteristic numbers from an earlier drawing.

- **Keep fixed** · Customer-controlled geometry and qualification requirements.
- **Option A** · Reissue the dimensional report against the current numbered drawing. Preserves a direct checklist and requires supplier rework.
- **Option B** · Prepare a controlled cross-reference between drawing issues. Preserves older results but requires independent review of every mapping.
- **Collect** · Numbered drawing, revision history and inspection register
- **Illustrative check** · Unmapped drawing characteristics ≤ 0 items · calculation. Count characteristics lacking a unique approved mapping to the current inspection report. Include changed and newly introduced IDs.

1. Design authority — identify the affected drawing characteristics.
2. Supplier inspector — link each result to its original inspection record.
3. Customer quality — review exceptions and identify remaining approval work.

**Why this priority** · A completeness check cannot establish fatigue, durability or vehicle release. Background reading from [AIAG · Automotive quality tools](https://www.aiag.org/expertise-areas/quality).

## Aerospace

Start with a prototype comparison. Involve the program’s configuration and quality authorities before using inspection packages.

[Safran · Supplier quality assurance lead](https://www.safran-group.com/jobs/india/bengaluru/supplier-quality-assurance-lead-mf-172385) · Checks first-article packages against drawings and supplier requirements. The fittings example traces characteristic IDs to records and flags gaps for the responsible authority.

### Brackets · Next

**Compare a one-piece sensor bracket with an assembly** · Mechanical design engineer · `BRKT-02`

The prototype uses a separate spacer and a machined sensor bracket.

- **Keep fixed** · Sensor interface, attachment datums and measurement boundary.
- **Option A** · Combine the spacer and bracket in a single prototype. Reduces part count and introduces a different manufacturing process.
- **Option B** · Keep the assembly and compare a revised spacer. Retains the current process but adds another controlled component.
- **Collect** · Prototype drawing, mass comparison and configuration list
- **Illustrative check** · Prototype assembly mass ≤ 120 g · physical test. Use the same included hardware list and a recorded balance ID for both configurations. Report the candidate assembly mass.

1. Manufacturing engineer — compare the two process routes.
2. Metrology — record the serial, included hardware and balance reading.
3. Configuration manager — reconcile the drawing and bill of materials.

**Why this priority** · A prototype trade study is practical. Qualification and flight release remain separate. Background reading from [ESA · Satellite sensor bracket](https://www.esa.int/ESA_Multimedia/Images/2014/11/One-piece_3D-printed_satellite_bracket).

### Ground equipment · Specialist review

**Check a ground support adapter against a new interface issue** · Ground equipment engineer · `GSE-14`

The adapter drawing cites an older interface control document.

- **Keep fixed** · Approved equipment scope and program authority.
- **Option A** · Reissue the adapter interface drawing against the current document. Aligns the baseline and requires a compatibility review.
- **Option B** · Retain a dedicated adapter configuration for each interface issue. Preserves earlier compatibility and increases configuration tracking.
- **Collect** · Interface control document, serial list and discrepancy register
- **Illustrative check** · Unresolved interface discrepancies ≤ 0 items · calculation. Compare every applicable interface identifier across the drawing, configuration list and current control document. Count open discrepancies.

1. Interface owner — identify changes between controlled issues.
2. Configuration lead — identify affected adapters by serial number.
3. Program assurance — review open discrepancies and required acceptance records.

**Why this priority** · Program-specific ground equipment acceptance remains external. Background reading from [NASA · Ground support equipment](https://standards.nasa.gov/standard/NASA/NASA-STD-5005).

### Fittings · Specialist review

**Reconcile a fitting first article after a supplier change** · Supplier assurance lead · `FIT-12`

The new supplier’s inspection package uses an outdated feature index.

- **Keep fixed** · Drawing definition and contract-specific inspection requirements.
- **Option A** · Rebuild the characteristic register from the controlled drawing. Creates a direct feature map and requires a new check of the records.
- **Option B** · Remap the supplier index to the current drawing under document control. Retains supplier numbering and adds mapping review.
- **Collect** · Controlled drawing and first-article characteristic register
- **Illustrative check** · Unaccounted first-article characteristics ≤ 0 items · calculation. Compare the applicable characteristic list to identified results in the supplier package. Count omissions and ambiguous references.

1. Drawing owner — identify applicable drawing characteristics.
2. Supplier inspector — map each result to its report and equipment ID.
3. Quality authority — review exceptions and disposition status.

**Why this priority** · Record coverage cannot determine conformity or program approval. Background reading from [IAQG · First article inspection](https://iaqg.org/standard/9102-first-article-inspection-requirement/).

### Ducting · Specialist review

**Trace an environmental duct inspection to its mating interfaces** · Installation engineer · `AIR-09`

The first article report names one end flange without its clocking datum.

- **Keep fixed** · Released duct geometry and interface drawing.
- **Option A** · Reissue the dimensional report with both interface datum references. Clarifies the report and requires a supplier review.
- **Option B** · Add a controlled supplemental report linked to the serial number. Avoids a full reissue but splits the evidence across records.
- **Collect** · Interface drawing, flange feature list and first-article report
- **Illustrative check** · Interface features missing datum references ≤ 0 items · calculation. Check both flange feature lists against the numbered drawing. Count reported features without a matching datum reference.

1. Interface engineer — identify the applicable end datums.
2. Supplier metrology — attach the traceable inspection report.
3. Configuration manager — confirm serial and drawing applicability.

**Why this priority** · A documentation check cannot verify installed fit, service performance or flight suitability. Background reading from [IAQG · First article inspection](https://iaqg.org/standard/9102-first-article-inspection-requirement/).
