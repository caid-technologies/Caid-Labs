import type { TeamWorkflow } from "./plan";

export const featured: TeamWorkflow[] = [
  {
    sector: "Manufacturing",
    subcategory: "Jigs and fixtures",
    priority: 1,
    part: "JIG-14",
    title: "Stop a housing from shifting in its inspection nest",
    baseline: "The housing rocks between two locating pads after a rib change.",
    proposal:
      "Relieve the nest under the new rib and retain the locating pads.",
    tradeoff:
      "Quick to machine, but the modified nest only accepts the new housing.",
    other: "Fit interchangeable locating inserts for both housing revisions.",
    otherTradeoff:
      "Supports mixed production and adds an insert identification step.",
    fixed: "Housing drawing datums and the inspection program.",
    check: {
      statement: "Maximum variation in seated height",
      operator: "<=",
      target: 0.1,
      unit: "mm",
      verification: "physical test",
      conditions:
        "Use the same reference housing for ten reloads. Record the highest minus lowest seated height.",
    },
    owner: "Tooling engineer",
    team: [
      "Toolmaker — mark the modified contact surfaces on the nest drawing.",
      "Metrology — check the probe setup and ten individual readings.",
      "Production lead — confirm the revision marking and operator loading sequence.",
    ],
    document: "Nest drawing and reload measurements",
    reason:
      "A small team can repeat one measurement and trace the change to one drawing.",
    reference: {
      label: "Formlabs · Dorman test fixtures",
      url: "https://formlabs.com/uk/blog/3d-printing-helps-dorman-keep-pace-with-automotive-oems/",
    },
  },
  {
    sector: "Product design",
    subcategory: "Enclosures",
    priority: 1,
    part: "CASE-12",
    title: "Clear the USB plug without moving the board",
    baseline: "The overmould on the new cable touches the enclosure lip.",
    proposal: "Widen the front-panel opening around the connector.",
    tradeoff: "Uses the existing board but reduces the visible lip.",
    other: "Recess the inside edge and keep the exterior opening.",
    otherTradeoff: "Preserves the front face and adds a machining operation.",
    fixed: "Board location, mounting bosses and connector datum.",
    check: {
      statement: "Minimum plug clearance",
      operator: ">=",
      target: 0.8,
      unit: "mm",
      verification: "physical test",
      conditions:
        "Measure the smallest gap on three assembled units with the specified cable fully seated. Include all four sides.",
    },
    owner: "Mechanical designer",
    team: [
      "Electrical engineer — confirm connector position and board revision.",
      "Industrial designer — review the exposed lip and visible gaps.",
      "Validation engineer — record plug fit on each assembled unit.",
    ],
    document: "Panel drawing, connector envelope and assembled fit log",
    reason:
      "The electrical and mechanical handoff is easy to reproduce on a bench.",
    reference: {
      label: "Protolabs · Sheet metal enclosures",
      url: "https://www.protolabs.com/resources/design-tips/designing-sheet-metal-enclosures/",
    },
  },
  {
    sector: "Robotics",
    subcategory: "Grippers",
    priority: 1,
    part: "JAW-03",
    title: "Locate a second casting with the same gripper",
    baseline:
      "A second casting variant sits off-centre in the original fingers.",
    proposal: "Fit profiled jaw inserts for the new casting.",
    tradeoff: "Keeps the wrist tooling but requires insert identification.",
    other: "Use a dedicated finger pair for each casting variant.",
    otherTradeoff: "Improves separation at the cost of more tooling changes.",
    fixed: "Wrist interface, receiving nest and casting datums.",
    check: {
      statement: "Maximum placement offset",
      operator: "<=",
      target: 0.5,
      unit: "mm",
      verification: "physical test",
      conditions:
        "Compare recorded placement centres to the receiving nest datum for 30 transfers of each variant. Use the largest absolute offset.",
    },
    owner: "Tooling designer",
    team: [
      "Machining lead — identify the two casting revisions and contact faces.",
      "Robotics engineer — verify the gripper and program revision in the run log.",
      "Quality technician — inspect offsets for each casting independently.",
    ],
    document: "Finger drawing, casting variants and transfer log",
    reason:
      "The case isolates a part change and a measurable placement outcome.",
    reference: {
      label: "Universal Robots · WST Fab machine tending",
      url: "https://www.universal-robots.com/case-stories/wst-fab/",
    },
  },
];
