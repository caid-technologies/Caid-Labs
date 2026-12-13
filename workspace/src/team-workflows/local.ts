import type { TeamWorkflow } from "./plan";

export const additional: TeamWorkflow[] = [
  {
    sector: "Manufacturing",
    subcategory: "Sheet metal parts",
    priority: 1,
    part: "PANEL-07",
    title: "Keep a connector cutout clear of the bend",
    baseline: "The supplier flagged a cutout that distorts during forming.",
    proposal: "Move the opening inward and update the flat pattern.",
    tradeoff: "Keeps the bend tool but changes connector alignment.",
    other: "Change the flange relief and keep the opening in place.",
    otherTradeoff:
      "Preserves the cable route and requires a new forming trial.",
    fixed: "Panel envelope and connector type.",
    check: {
      statement: "Minimum cutout clearance after forming",
      operator: ">=",
      target: 3,
      unit: "mm",
      verification: "physical test",
      conditions:
        "Measure the shortest cutout-to-bend distance on five first-off panels using the drawing datum. Report the minimum.",
    },
    owner: "Sheet metal designer",
    team: [
      "Fabricator — mark tooling constraints on the flat pattern.",
      "Electrical designer — check connector and cable fit.",
      "Quality technician — compare the five readings with the drawing revision.",
    ],
    document: "Bend drawing, supplier markup and first-off dimensions",
    reason:
      "Supplier feedback and a first-off inspection make the revision easy to check.",
    reference: {
      label: "Protolabs · Sheet metal manufacturability",
      url: "https://www.protolabs.com/help-center/sheet-metal-quoting-and-dfm/",
    },
  },
  {
    sector: "Manufacturing",
    subcategory: "Pump sets",
    priority: 2,
    part: "PUMP-02",
    title: "Compare two pump sets at the specified flow",
    baseline:
      "The existing set falls below the requested head at the duty point.",
    proposal: "Specify the supplier’s alternate pump set on the same base.",
    tradeoff: "Reuses the base but changes service spares.",
    other: "Keep the pump family and request an alternate impeller selection.",
    otherTradeoff: "Simplifies spares but needs a revised performance curve.",
    fixed: "Fluid, base footprint and specified flow.",
    check: {
      statement: "Head at the duty point",
      operator: ">=",
      target: 22,
      unit: "m",
      verification: "physical test",
      conditions:
        "Use the supplier test report for water at 12 m³/h on the identified serial number. Compare measured head at that flow.",
    },
    owner: "Applications engineer",
    team: [
      "Supplier engineer — identify the offered pump, impeller and performance curve.",
      "Test engineer — match the report to the duty point and serial number.",
      "Maintenance lead — check the service envelope and spare parts list.",
    ],
    document: "Duty specification, performance curve and test certificate",
    reason: "The team needs a matched test point and supplier data.",
    reference: {
      label: "KSB · Pump acceptance testing",
      url: "https://www.ksb.com/en-global/centrifugal-pump-lexicon/article/acceptance-test-1116932",
    },
  },
  {
    sector: "Manufacturing",
    subcategory: "Process skids",
    priority: 3,
    part: "SKID-04",
    title: "Reconcile utility connections before factory acceptance",
    baseline:
      "The fabricator’s connection list disagrees with the site interface schedule.",
    proposal: "Revise the skid connection plate to match the site schedule.",
    tradeoff: "Avoids site work but changes a fabricated part.",
    other: "Revise the site connection schedule against the built module.",
    otherTradeoff: "Avoids shop rework but changes site coordination.",
    fixed: "Approved process diagram and equipment list.",
    check: {
      statement: "Unresolved connection discrepancies",
      operator: "<=",
      target: 0,
      unit: "items",
      verification: "physical test",
      conditions:
        "Compare every labeled connection on the assembled skid with the signed interface schedule at the witnessed shop inspection.",
    },
    owner: "Package engineer",
    team: [
      "Process engineer — reconcile each tag with the approved diagram.",
      "Fabricator — record as-built positions and plate revision.",
      "Customer inspector — review the discrepancy log and witness record.",
    ],
    document: "Interface schedule, tagged photos and factory acceptance log",
    reason:
      "A witnessed multi-party acceptance process needs controls beyond a single numeric check.",
    reference: {
      label: "Alfa Laval · Skid acceptance at Leemberg",
      url: "https://www.alfalaval.com/industries/marine-transportation/marine/marine-service/finding-ways-in-marine-service/keeping-social-distance-by-moving-skids/",
    },
  },
  {
    sector: "Product design",
    subcategory: "Housings",
    priority: 2,
    part: "BODY-05",
    title: "Close a visible seam between housing halves",
    baseline: "A new internal boss prevents the two shells seating flush.",
    proposal: "Shorten the interfering boss on the rear shell.",
    tradeoff: "Changes one tool feature but reduces engagement.",
    other: "Add local clearance to the opposing shell.",
    otherTradeoff: "Retains the boss and changes the second mould.",
    fixed: "External profile and fastener pattern.",
    check: {
      statement: "Largest seam gap",
      operator: "<=",
      target: 0.4,
      unit: "mm",
      verification: "physical test",
      conditions:
        "Use the assembly drawing’s fastening sequence. Record the widest of eight marked seam points across three matched pairs.",
    },
    owner: "Mechanical designer",
    team: [
      "Toolmaker — identify the affected cavity and boss.",
      "Assembly engineer — confirm fastening sequence and mating shell versions.",
      "Quality engineer — review the gap map by cavity pair.",
    ],
    document: "Section drawing and seam inspection map",
    reason:
      "The result depends on matching cavity pairs and assembly conditions.",
    reference: {
      label: "Protolabs · Design for mouldability",
      url: "https://www.protolabs.com/resources/design-for-moldability-toolkit/",
    },
  },
  {
    sector: "Product design",
    subcategory: "Heat sinks",
    priority: 2,
    part: "SINK-08",
    title: "Reduce temperature rise in a fan-cooled controller",
    baseline: "A board revision moves the heat source behind a cable bundle.",
    proposal: "Orient the fins along the measured airflow.",
    tradeoff: "Fits the available height but changes the mounting detail.",
    other: "Increase fin area within the existing mounting pattern.",
    otherTradeoff: "Preserves mounting and reduces space for the cable bundle.",
    fixed: "Controller load, fan setting and board position.",
    check: {
      statement: "Steady-state base temperature rise",
      operator: "<=",
      target: 25,
      unit: "°C",
      verification: "physical test",
      conditions:
        "At the same 12 W load and fan setting, subtract inlet air temperature from base temperature after stabilization. Record both traces.",
    },
    owner: "Thermal engineer",
    team: [
      "Electrical engineer — confirm the applied load and board variant.",
      "Mechanical engineer — check fin orientation and airflow restrictions.",
      "Test engineer — review sensor placement, stabilization and ambient trace.",
    ],
    document: "Thermal setup sketch, load record and time series",
    reason:
      "The comparison needs controlled airflow and consistent sensor placement.",
    reference: {
      label: "Advanced Thermal Solutions · Heat sink testing",
      url: "https://www.qats.com/cms/wp-content/uploads/2013/09/Qpedia_Oct08_How-Air-Velocity-Affects-HS-Performance.pdf#page=4",
    },
  },
  {
    sector: "Product design",
    subcategory: "Moulded parts",
    priority: 2,
    part: "TRIM-03",
    title: "Reduce sink marks beside a rib",
    baseline:
      "First samples show a depression on the cosmetic face opposite the rib.",
    proposal: "Reduce the rib root thickness on the tool insert.",
    tradeoff: "Changes the insert and needs a stiffness review.",
    other: "Move the rib away from the visible surface.",
    otherTradeoff:
      "Preserves the rib section and affects adjacent assembly space.",
    fixed: "Resin grade, texture and mating features.",
    check: {
      statement: "Maximum surface depression",
      operator: "<=",
      target: 0.15,
      unit: "mm",
      verification: "physical test",
      conditions:
        "Use the same profile trace across the rib after a fixed conditioning period. Compare the worst result across the pilot cavities.",
    },
    owner: "Product designer",
    team: [
      "Moulding engineer — capture resin lot and process window.",
      "Toolmaker — map the change to the insert and cavity IDs.",
      "Quality engineer — review profiles and appearance samples per cavity.",
    ],
    document: "Tool revision, cavity map and surface profiles",
    reason: "A useful follow-on once the team has controlled trial samples.",
    reference: {
      label: "Protolabs · Nokia moulding project",
      url: "https://www.protolabs.com/en-gb/resources/case-studies/nokia/",
    },
  },
  {
    sector: "Robotics",
    subcategory: "End effectors",
    priority: 2,
    part: "EOAT-06",
    title: "Keep the camera aligned after tool swaps",
    baseline: "Image registration drifts after the camera head is reinstalled.",
    proposal: "Add repeatable locating features to the camera adapter.",
    tradeoff: "Reduces alignment work but changes the adapter drawing.",
    other: "Keep the adapter and run registration after each swap.",
    otherTradeoff: "Avoids new tooling and adds a calibration task.",
    fixed: "Camera, lens and reference target.",
    check: {
      statement: "Worst registration error",
      operator: "<=",
      target: 2,
      unit: "px",
      verification: "physical test",
      conditions:
        "Compare the reference target centre after ten swaps using the same camera settings and calibration file.",
    },
    owner: "Automation engineer",
    team: [
      "Tool designer — inspect locating faces against the interface drawing.",
      "Vision engineer — verify calibration ID and target coordinates.",
      "Validation lead — reconcile captured images with the swap sequence.",
    ],
    document: "Adapter drawing, calibration record and image offsets",
    reason: "Requires calibration history alongside the mechanical change.",
    reference: {
      label: "Universal Robots · All Axis tooling",
      url: "https://www.universal-robots.com/case-stories/all-axis-machining/",
    },
  },
  {
    sector: "Robotics",
    subcategory: "Machine frames",
    priority: 2,
    part: "FRAME-11",
    title: "Align two stations on a modular frame",
    baseline:
      "The new conveyor bed changes the handoff height between stations.",
    proposal: "Revise the mounting cross-member height.",
    tradeoff: "Maintains the datum and requires a frame drawing revision.",
    other: "Use an adjustable mounting plate at the transfer station.",
    otherTradeoff: "Adds adjustment range and a setup check.",
    fixed: "Station footprints and conveyor model.",
    check: {
      statement: "Maximum handoff height mismatch",
      operator: "<=",
      target: 0.6,
      unit: "mm",
      verification: "physical test",
      conditions:
        "Compare the two bed heights at the three marked transfer positions against the same surveyed datum.",
    },
    owner: "Machine designer",
    team: [
      "Frame supplier — revise the cut list and assembly drawing.",
      "Integration engineer — review station datum references.",
      "Metrology — verify the as-built height survey.",
    ],
    document: "Frame drawing, cut list and datum survey",
    reason: "Needs an assembled frame and a shared measurement datum.",
    reference: {
      label: "Vention · Equipment design review",
      url: "https://vention.io/resources/101/design-review-checklist-101/download.pdf#page=1",
    },
  },
  {
    sector: "Robotics",
    subcategory: "Robot cells",
    priority: 3,
    part: "CELL-02",
    title: "Check a revised cell layout against the cycle budget",
    baseline:
      "A second product mix increases queueing at the shared load station.",
    proposal: "Move the buffer in the simulation and revise the sequence.",
    tradeoff: "Reduces waiting in the model and requires a layout review.",
    other: "Keep the buffer location and change scheduling in the model.",
    otherTradeoff: "Avoids a physical move and needs different control logic.",
    fixed: "Product mix, model boundary and station cycle assumptions.",
    check: {
      statement: "Simulated mean cycle time",
      operator: "<=",
      target: 45,
      unit: "s",
      verification: "simulation",
      conditions:
        "Run the same 100-part job mix after warm-up in both simulation revisions. Compare mean time per completed part.",
    },
    owner: "Cell integrator",
    team: [
      "Industrial engineer — freeze the part mix and baseline timing.",
      "Controls engineer — identify the modeled sequence and assumptions.",
      "Production engineer — check simulated throughput against line observations.",
    ],
    document: "Layout revision, simulation inputs and cycle report",
    reason:
      "Simulation requires separate integration, commissioning and site acceptance.",
    reference: {
      label: "ABB · Integrated welding cell",
      url: "https://new.abb.com/news/detail/11776/integrated-welding-cell-helps-major-agricultural-machinery-manufacturer-to-cut-production-times-by-two-thirds",
    },
  },
  {
    sector: "Construction",
    subcategory: "Ductwork",
    priority: 2,
    part: "DUCT-17",
    title: "Resolve a corridor duct and beam clash",
    baseline: "The coordinated model shows a supply duct crossing a beam.",
    proposal: "Offset one duct section within the available ceiling zone.",
    tradeoff: "Keeps the beam unchanged and adds bends.",
    other: "Change the duct profile through the constrained bay.",
    otherTradeoff: "Avoids the offset and requires airflow review.",
    fixed: "Beam geometry, terminal locations and ceiling level.",
    check: {
      statement: "Open clashes in the affected bay",
      operator: "<=",
      target: 0,
      unit: "clashes",
      verification: "simulation",
      conditions:
        "Run the same clash rules against the coordinated revisions including insulation and support envelopes. Restrict the report to the named bay.",
    },
    owner: "Building services coordinator",
    team: [
      "Structural engineer — confirm the issued beam model.",
      "Ventilation designer — check pressure loss and access constraints.",
      "Duct fabricator — review the spool drawing against the clash report.",
    ],
    document: "Coordinated model revisions, clash report and spool drawing",
    reason:
      "Useful with exported coordination reports. Model geometry stays in the authoring tool.",
    reference: {
      label: "Autodesk University · Volvo coordination study",
      url: "https://static.au-uw2-prd.autodesk.com/Class_Handout_BLD124206_Design_BIM_LOD_400Case_Study_of_Volvo_Successes_Limitations_and_Lessons_Learned_Anthony_Offak_1.pdf#page=14",
    },
  },
  {
    sector: "Construction",
    subcategory: "Bathroom pods",
    priority: 2,
    part: "POD-09",
    title: "Align a pod outlet to the floor opening",
    baseline:
      "The prototype outlet position conflicts with the builder’s opening schedule.",
    proposal: "Shift the outlet within the pod service zone.",
    tradeoff: "Keeps the slab opening but affects the pod service drawing.",
    other: "Re-coordinate the opening schedule before site issue.",
    otherTradeoff: "Preserves the pod standard and changes site documentation.",
    fixed: "Pod footprint and surveyed grid datum.",
    check: {
      statement: "Outlet centre deviation",
      operator: "<=",
      target: 4,
      unit: "mm",
      verification: "physical test",
      conditions:
        "On the prototype, compare the measured outlet centre with the approved setting-out point using the project datum.",
    },
    owner: "Pod design coordinator",
    team: [
      "Site surveyor — confirm the opening schedule and project grid.",
      "Services engineer — check the revised interface drawing.",
      "Factory inspector — record prototype dimensions and outstanding exceptions.",
    ],
    document: "Opening schedule, service drawing and prototype survey",
    reason: "A repeatable prototype can anchor factory and site handoffs.",
    reference: {
      label: "Offsite Solutions · Pod manufacture",
      url: "https://www.offsitesolutions.com/manufacture",
    },
  },
  {
    sector: "Construction",
    subcategory: "Plant rooms",
    priority: 3,
    part: "PLANT-05",
    title: "Preserve the filter withdrawal path in a plant module",
    baseline: "The supplier’s replacement unit has a longer filter cassette.",
    proposal: "Move the adjacent services rack in the coordination model.",
    tradeoff: "Recovers access and changes the support layout.",
    other: "Specify a shorter cassette from the equipment supplier.",
    otherTradeoff: "Retains the rack and changes the maintenance parts list.",
    fixed: "Module envelope, door location and unit connection points.",
    check: {
      statement: "Modelled withdrawal space",
      operator: ">=",
      target: 750,
      unit: "mm",
      verification: "simulation",
      conditions:
        "Check the supplier’s service envelope in the coordinated model at the recorded equipment and rack revisions.",
    },
    owner: "Mechanical services lead",
    team: [
      "Equipment supplier — issue the maintenance envelope.",
      "Module fabricator — coordinate supports and services.",
      "Facilities engineer — review access and confirm the site check still required.",
    ],
    document: "Equipment submittal, model section and access report",
    reason:
      "Requires equipment, fabrication and facilities coordination before field checks.",
    reference: {
      label: "SES · Quadram Institute",
      url: "https://www.ses-ltd.co.uk/projects/group/high-tech/quadram-institute/",
    },
  },
  {
    sector: "Construction",
    subcategory: "Steel frames",
    priority: 3,
    part: "FRAME-22",
    title: "Reconcile revised steelwork interface drawings",
    baseline:
      "A revised grid reference differs across the issued connection details.",
    proposal: "Reissue the affected shop details against the resolved grid.",
    tradeoff:
      "Creates a coordinated set but requires a revision check for each sheet.",
    other: "Hold the affected details until a consolidated design issue.",
    otherTradeoff:
      "Avoids an interim drawing issue but affects fabrication scheduling.",
    fixed: "Engineer-issued design basis and approved connection references.",
    check: {
      statement: "Unresolved drawing references",
      operator: "<=",
      target: 0,
      unit: "items",
      verification: "calculation",
      conditions:
        "Count unmatched detail IDs and superseded sheet references in the affected issue register. Preserve the checked register.",
    },
    owner: "Steel detailer",
    team: [
      "Design engineer — close the grid clarification request.",
      "Fabrication lead — identify affected marks and drawing issues.",
      "Document controller — check the return status and superseded details.",
    ],
    document: "Clarification response, mark list and shop drawing register",
    reason:
      "Document reconciliation cannot replace structural review or fabrication authorization.",
    reference: {
      label: "AISC · Shop drawing review",
      url: "https://www.aisc.org/bridges/aashtonsba-collaboration/collaboration-documents/guideline-g-documents/",
    },
  },
  {
    sector: "Automotive",
    subcategory: "Tooling",
    priority: 2,
    part: "TOOL-16",
    title: "Cut changeover time on a trim fixture",
    baseline:
      "A common fixture takes too long to switch between two trim variants.",
    proposal: "Use keyed removable locators for the variant features.",
    tradeoff: "Reduces adjustments and adds locator inventory.",
    other: "Build a complete fixture for each variant.",
    otherTradeoff: "Avoids insert changes but adds storage and duplication.",
    fixed: "Trim datums, work station and inspection sequence.",
    check: {
      statement: "Longest accepted changeover",
      operator: "<=",
      target: 8,
      unit: "min",
      verification: "physical test",
      conditions:
        "Time five changeovers from the last accepted part of one variant to the first accepted part of the next. Include inspection.",
    },
    owner: "Manufacturing engineer",
    team: [
      "Toolmaker — verify locator identity for each variant.",
      "Line supervisor — record operator and changeover times.",
      "Quality engineer — reconcile first-off acceptance with the time log.",
    ],
    document: "Tool drawing, changeover log and first-off records",
    reason:
      "A follow-on to fixture work once line timing and acceptance are available.",
    reference: {
      label: "Formlabs · Productive Plastics tooling",
      url: "https://formlabs.com/blog/manufacturing-aids-productive-plastics/",
    },
  },
  {
    sector: "Automotive",
    subcategory: "Mounts",
    priority: 3,
    part: "MT-08",
    title: "Compare mount interface measurements across suppliers",
    baseline:
      "The second source uses a different inspection datum for the mount.",
    proposal: "Align the supplier fixture to the released interface drawing.",
    tradeoff: "Creates comparable measurements and requires a fixture study.",
    other: "Use a common independent inspection laboratory for both sources.",
    otherTradeoff: "Avoids fixture changes and adds sample logistics.",
    fixed: "Released geometry, material specification and drawing datums.",
    check: {
      statement: "Maximum absolute centre distance error",
      operator: "<=",
      target: 0.2,
      unit: "mm",
      verification: "physical test",
      conditions:
        "Compare five parts per supplier with the same datum setup and record deviations by lot and part serial.",
    },
    owner: "Supplier quality engineer",
    team: [
      "Design engineer — confirm the characteristic and released drawing.",
      "Supplier metrology — provide fixture and measurement study IDs.",
      "Plant quality — review differences by supplier and lot.",
    ],
    document: "Drawing characteristic, measurement study and lot report",
    reason:
      "A production source change needs supplier qualification beyond dimensional agreement.",
    reference: {
      label: "AIAG · Automotive quality tools",
      url: "https://www.aiag.org/expertise-areas/quality",
    },
  },
  {
    sector: "Automotive",
    subcategory: "Battery housings",
    priority: 3,
    part: "TRAY-04",
    title: "Trace leak-test results to a housing revision",
    baseline:
      "Inspection reports for two empty tray revisions were combined in a single file.",
    proposal: "Record the drawing revision in the supplier’s test export.",
    tradeoff: "Simplifies traceability and changes the supplier report format.",
    other:
      "Join the export to the build manifest using the tray serial number.",
    otherTradeoff:
      "Preserves the report format but adds a reconciliation step.",
    fixed: "Customer-approved inspection procedure and acceptance limits.",
    check: {
      statement: "Test records without a matching tray revision",
      operator: "<=",
      target: 0,
      unit: "records",
      verification: "calculation",
      conditions:
        "Join the report to the issued serial register. Count missing, duplicated or ambiguous matches and retain the exceptions.",
    },
    owner: "Battery enclosure quality lead",
    team: [
      "Supplier engineer — identify tray revisions and lot boundaries.",
      "Test engineer — match report IDs to the approved procedure revision.",
      "Plant quality — resolve missing or ambiguous serial records.",
    ],
    document: "Housing serial register and supplier inspection export",
    reason:
      "Traceability alone cannot determine leak integrity or vehicle suitability.",
    reference: {
      label: "INFICON · Housing leak testing",
      url: "https://www.inficon.com/media/5407/download/Leak-Testing-of-Battery-Packs-for-E-Vehicles.pdf?inline=true&language=en&v=1#page=2",
    },
  },
  {
    sector: "Automotive",
    subcategory: "Suspension parts",
    priority: 3,
    part: "SUSP-31",
    title: "Audit a revised suspension part inspection package",
    baseline:
      "Supplier reports reference characteristic numbers from an earlier drawing.",
    proposal:
      "Reissue the dimensional report against the current numbered drawing.",
    tradeoff: "Preserves a direct checklist and requires supplier rework.",
    other: "Prepare a controlled cross-reference between drawing issues.",
    otherTradeoff:
      "Preserves older results but requires independent review of every mapping.",
    fixed: "Customer-controlled geometry and qualification requirements.",
    check: {
      statement: "Unmapped drawing characteristics",
      operator: "<=",
      target: 0,
      unit: "items",
      verification: "calculation",
      conditions:
        "Count characteristics lacking a unique approved mapping to the current inspection report. Include changed and newly introduced IDs.",
    },
    owner: "Supplier quality engineer",
    team: [
      "Design authority — identify the affected drawing characteristics.",
      "Supplier inspector — link each result to its original inspection record.",
      "Customer quality — review exceptions and identify remaining approval work.",
    ],
    document: "Numbered drawing, revision history and inspection register",
    reason:
      "A completeness check cannot establish fatigue, durability or vehicle release.",
    reference: {
      label: "AIAG · Automotive quality tools",
      url: "https://www.aiag.org/expertise-areas/quality",
    },
  },
  {
    sector: "Aerospace",
    subcategory: "Brackets",
    priority: 2,
    part: "BRKT-02",
    title: "Compare a one-piece sensor bracket with an assembly",
    baseline:
      "The prototype uses a separate spacer and a machined sensor bracket.",
    proposal: "Combine the spacer and bracket in a single prototype.",
    tradeoff:
      "Reduces part count and introduces a different manufacturing process.",
    other: "Keep the assembly and compare a revised spacer.",
    otherTradeoff:
      "Retains the current process but adds another controlled component.",
    fixed: "Sensor interface, attachment datums and measurement boundary.",
    check: {
      statement: "Prototype assembly mass",
      operator: "<=",
      target: 120,
      unit: "g",
      verification: "physical test",
      conditions:
        "Use the same included hardware list and a recorded balance ID for both configurations. Report the candidate assembly mass.",
    },
    owner: "Mechanical design engineer",
    team: [
      "Manufacturing engineer — compare the two process routes.",
      "Metrology — record the serial, included hardware and balance reading.",
      "Configuration manager — reconcile the drawing and bill of materials.",
    ],
    document: "Prototype drawing, mass comparison and configuration list",
    reason:
      "A prototype trade study is practical. Qualification and flight release remain separate.",
    reference: {
      label: "ESA · Satellite sensor bracket",
      url: "https://www.esa.int/ESA_Multimedia/Images/2014/11/One-piece_3D-printed_satellite_bracket",
    },
  },
  {
    sector: "Aerospace",
    subcategory: "Ground equipment",
    priority: 3,
    part: "GSE-14",
    title: "Check a ground support adapter against a new interface issue",
    baseline: "The adapter drawing cites an older interface control document.",
    proposal:
      "Reissue the adapter interface drawing against the current document.",
    tradeoff: "Aligns the baseline and requires a compatibility review.",
    other: "Retain a dedicated adapter configuration for each interface issue.",
    otherTradeoff:
      "Preserves earlier compatibility and increases configuration tracking.",
    fixed: "Approved equipment scope and program authority.",
    check: {
      statement: "Unresolved interface discrepancies",
      operator: "<=",
      target: 0,
      unit: "items",
      verification: "calculation",
      conditions:
        "Compare every applicable interface identifier across the drawing, configuration list and current control document. Count open discrepancies.",
    },
    owner: "Ground equipment engineer",
    team: [
      "Interface owner — identify changes between controlled issues.",
      "Configuration lead — identify affected adapters by serial number.",
      "Program assurance — review open discrepancies and required acceptance records.",
    ],
    document:
      "Interface control document, serial list and discrepancy register",
    reason: "Program-specific ground equipment acceptance remains external.",
    reference: {
      label: "NASA · Ground support equipment",
      url: "https://standards.nasa.gov/standard/NASA/NASA-STD-5005",
    },
  },
  {
    sector: "Aerospace",
    subcategory: "Fittings",
    priority: 3,
    part: "FIT-12",
    title: "Reconcile a fitting first article after a supplier change",
    baseline:
      "The new supplier’s inspection package uses an outdated feature index.",
    proposal:
      "Rebuild the characteristic register from the controlled drawing.",
    tradeoff:
      "Creates a direct feature map and requires a new check of the records.",
    other:
      "Remap the supplier index to the current drawing under document control.",
    otherTradeoff: "Retains supplier numbering and adds mapping review.",
    fixed: "Drawing definition and contract-specific inspection requirements.",
    check: {
      statement: "Unaccounted first-article characteristics",
      operator: "<=",
      target: 0,
      unit: "items",
      verification: "calculation",
      conditions:
        "Compare the applicable characteristic list to identified results in the supplier package. Count omissions and ambiguous references.",
    },
    owner: "Supplier assurance lead",
    team: [
      "Drawing owner — identify applicable drawing characteristics.",
      "Supplier inspector — map each result to its report and equipment ID.",
      "Quality authority — review exceptions and disposition status.",
    ],
    document: "Controlled drawing and first-article characteristic register",
    reason: "Record coverage cannot determine conformity or program approval.",
    reference: {
      label: "IAQG · First article inspection",
      url: "https://iaqg.org/standard/9102-first-article-inspection-requirement/",
    },
  },
  {
    sector: "Aerospace",
    subcategory: "Ducting",
    priority: 3,
    part: "AIR-09",
    title: "Trace an environmental duct inspection to its mating interfaces",
    baseline:
      "The first article report names one end flange without its clocking datum.",
    proposal:
      "Reissue the dimensional report with both interface datum references.",
    tradeoff: "Clarifies the report and requires a supplier review.",
    other: "Add a controlled supplemental report linked to the serial number.",
    otherTradeoff:
      "Avoids a full reissue but splits the evidence across records.",
    fixed: "Released duct geometry and interface drawing.",
    check: {
      statement: "Interface features missing datum references",
      operator: "<=",
      target: 0,
      unit: "items",
      verification: "calculation",
      conditions:
        "Check both flange feature lists against the numbered drawing. Count reported features without a matching datum reference.",
    },
    owner: "Installation engineer",
    team: [
      "Interface engineer — identify the applicable end datums.",
      "Supplier metrology — attach the traceable inspection report.",
      "Configuration manager — confirm serial and drawing applicability.",
    ],
    document: "Interface drawing, flange feature list and first-article report",
    reason:
      "A documentation check cannot verify installed fit, service performance or flight suitability.",
    reference: {
      label: "IAQG · First article inspection",
      url: "https://iaqg.org/standard/9102-first-article-inspection-requirement/",
    },
  },
];
