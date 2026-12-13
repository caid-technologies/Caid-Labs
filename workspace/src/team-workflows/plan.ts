import { z } from "zod";
import type { Brief } from "../domain";

export const sectors = [
  "Manufacturing",
  "Product design",
  "Robotics",
  "Construction",
  "Automotive",
  "Aerospace",
] as const;
export const priorityLabels = [
  "First pilot",
  "Next",
  "Specialist review",
] as const;
export const methods = ["physical test", "calculation", "simulation"] as const;
const text = z.string().max(4000);
const short = z.string().max(200);

// This is a preparation record. Results, product baselines and identities
// are never accepted from the workflow library.
export const planSchema = z
  .object({
    sector: z.enum(sectors),
    subcategory: short.min(1),
    example: z.boolean(),
    document: short,
    check: z
      .object({
        statement: short,
        operator: z.enum(["<=", ">="]),
        target: z.number().finite().nullable(),
        unit: z.string().max(80),
        verification: z.enum(methods),
        conditions: text,
      })
      .strict(),
    tradeoff: text,
    other: text,
    otherTradeoff: text,
  })
  .strict();

export type TeamPlan = z.infer<typeof planSchema>;
export type TeamWorkflow = Omit<TeamPlan, "example" | "check"> & {
  check: TeamPlan["check"] & { target: number };
  priority: 1 | 2 | 3;
  title: string;
  part: string;
  baseline: string;
  proposal: string;
  fixed: string;
  owner: string;
  team: [string, string, string];
  reason: string;
  reference: { label: string; url: string };
};

export function checkLabel(check: TeamPlan["check"]) {
  return [
    check.statement,
    check.operator === "<=" ? "≤" : "≥",
    check.target ?? "…",
    check.unit,
  ].join(" ");
}

export function exampleProduct(brief: Brief) {
  return "EXAMPLE-" + brief.id.slice(0, 12);
}

export function teamPlanIssue(brief: Brief) {
  const p = brief.teamPlan,
    w = brief.workflow;
  if (!p) return;
  if (!brief.title.trim() || !brief.request.trim())
    return "Enter the change title and objective.";
  if (!w || !/^[a-zA-Z0-9_-]{1,80}$/.test(w.target.trim()))
    return "Enter an affected artifact ID using letters, numbers, dashes or underscores.";
  if (w.items.length && !w.items.some((item) => item.id === w.target.trim()))
    return "Use an affected artifact ID from the parts list.";
  if (
    !w.baseline.trim() ||
    !w.current?.trim() ||
    !w.proposed.trim() ||
    !w.unchanged.trim()
  )
    return "Describe the baseline revision, current design, proposed change and what stays fixed.";
  if (w.current.trim() === w.proposed.trim())
    return "Describe a change from the current design.";
  if (w.current.length > 4000 || w.proposed.length > 4000)
    return "Limit each design description to 4,000 characters.";
  if (
    !p.tradeoff.trim() ||
    !p.other.trim() ||
    !p.otherTradeoff.trim() ||
    p.other.trim() === w.proposed.trim()
  )
    return "Provide two distinct options and their tradeoffs.";
  if (
    !p.check.statement.trim() ||
    p.check.target === null ||
    !p.check.conditions.trim() ||
    !p.check.unit.trim()
  )
    return "Complete the planned check, including a numeric target, unit and conditions.";
  if (!p.document.trim()) return "Describe the evidence to collect.";
}

export function originalPlanContext(brief: Brief) {
  const w = brief.workflow;
  if (!w || !brief.teamPlan) return [];
  return [
    "Original artifact · " + w.target + " · " + w.baseline,
    "Keep fixed · " + w.unchanged,
    "Evidence to collect · " + brief.teamPlan.document,
    ...(w.owner.trim() ? ["Suggested owner · " + w.owner] : []),
  ];
}

export function planSummary(p: TeamPlan) {
  return [
    p.sector + " / " + p.subcategory,
    p.example
      ? "Illustrative example · All starting values are fictional."
      : "Team preparation · Verify project-specific acceptance criteria.",
    "Proposed option tradeoff · " + p.tradeoff,
    "Second option · " + p.other,
    "Second option tradeoff · " + p.otherTradeoff,
    "Planned check · " + checkLabel(p.check) + " · " + p.check.verification,
    "Conditions · " + p.check.conditions,
    "Evidence to collect · " + p.document,
    "A planned check records no result and confers no approval.",
  ].join("\n");
}
