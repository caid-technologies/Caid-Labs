// Synthetic software exercise. No connected hardware, measured results, or human approvals.
export const reviewers = {
  electrical: "Electrical lead",
  mechanical: "Mechanical lead",
  firmware: "Firmware lead",
  validation: "Test lead",
  quality: "Quality engineer",
  npi: "Manufacturing lead",
  program: "Program manager",
};
export const assignments = {
  electrical: "Verify the fixed I²C address and the chosen channel isolation.",
  mechanical:
    "Check nominal outline clearance and list exclusions for cables and tolerances.",
  firmware:
    "Trace the selected channel to the firmware configuration in the CSV.",
  validation:
    "Check the test identifier, 1,000 reads, pass limit and retest record.",
  quality:
    "Reconcile the failed run with the retest and the author's corrective action.",
  npi: "Check BOM quantities, revision references and unresolved assembly steps.",
  program:
    "Check outstanding reviews, dependencies and the limits of this approval.",
};
export const reviewNotes = {
  electrical:
    "The two fixed addresses require separate channels. Electrical margins remain a bench task.",
  mechanical:
    "Confirmed the nominal board-only calculation. Check tolerance and harness access before a build.",
  firmware:
    "Inspected the channel-selection change and configuration ID in the simulated report.",
  validation:
    "Matched the second row, read count and error count. This is test data for the software only.",
  quality:
    "The response identifies the sample, firmware change and retest row.",
  npi: "The bill of materials names two breakouts and the multiplexer. No purchase is authorized.",
  program:
    "All assigned functions are represented. This exercise authorizes no hardware release.",
};
export const title = "Add a second SHT40 channel";
export const request =
  "Add a second SHT40 sensor to the air monitor. Preserve the controller and verify independent readings.";
export const requirements = [
  {
    id: "READ-01",
    statement: "Cross-channel read errors",
    operator: "<=",
    target: 0,
    unit: "errors",
    verification: "physical test",
    conditions:
      "1,000 alternating reads on the named build. Synthetic software fixture only.",
  },
  {
    id: "FIT-01",
    statement: "Nominal side clearance",
    operator: ">=",
    target: 1.5,
    unit: "mm",
    verification: "calculation",
    conditions: "Centered boards with 2 mm between outlines.",
  },
];
export const alternatives = [
  {
    id: "mux",
    title: "Multiplex the two addresses",
    approach: "Select one downstream channel for each reading.",
    tradeoffs:
      "One more part and added firmware state. Cable access remains open.",
    artifacts: [
      {
        id: "BOM-27",
        before: "One SHT40",
        after: "Two SHT40 boards and a PCA9546",
      },
      {
        id: "FW-READ",
        before: "One fixed address",
        after: "Select each channel before reading",
      },
    ],
  },
  {
    id: "buses",
    title: "Use two controller buses",
    approach: "Use an independent bus for each sensor.",
    tradeoffs: "Needs spare pins and board routing.",
    artifacts: [],
  },
];
export const selectionReason =
  "Preserve the controller pin allocation and accept the additional part.";
export const evidence = [
  {
    id: "run",
    requirementId: "READ-01",
    kind: "physical test",
    result: 0,
    unit: "errors",
    source: "Synthetic CSV, second run",
    method: "Compare channel IDs over 1,000 reads.",
    configuration: "DEMO-01 · FW 2.1",
    limitations: "Software fixture only. No device was tested.",
  },
  {
    id: "width",
    requirementId: "FIT-01",
    kind: "calculation",
    result: 1.6,
    unit: "mm",
    source: "AM-02 note A, board outline",
    method: "(56.00 − 2 × 25.40 − 2.00) / 2",
    configuration: "Nominal enclosure A",
    limitations:
      "Excludes tolerances, cables, switch placement and connector access.",
  },
];
export const objection =
  "Which firmware fixed the errors on the first run? Document the retest.";
export const disposition =
  "Three cross-channel errors in the first fixture prompted a channel-selection change. The retest has zero. The physical cause remains unverified.";
export const response =
  "The example switches from FW 2.0 to 2.1. The second row shows zero errors on DEMO-01. Real testing is still required.";
