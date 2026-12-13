import { createBrief, validateBrief, type Brief, type Source } from "../domain";
import { emptyWorkflow } from "../workflow";
import { planSummary, type TeamWorkflow, type TeamPlan } from "./plan";

export function prepareTeamBrief(w: TeamWorkflow, example: boolean): Brief {
  const {
    sector,
    subcategory,
    document,
    check,
    other,
    tradeoff,
    otherTradeoff,
  } = w;
  const teamPlan: TeamPlan = {
    sector,
    subcategory,
    document,
    example,
    check: example ? { ...check } : { ...check, target: null, conditions: "" },
    tradeoff: example ? tradeoff : "",
    other: example ? other : "",
    otherTradeoff: example ? otherTradeoff : "",
  };
  const label = sector + " / " + subcategory;
  const brief = createBrief(example ? w.title : label, []);
  const workflow = emptyWorkflow();
  workflow.owner = w.owner;
  workflow.reviewer = w.team.map((t) => t.split(" — ")[0]).join(", ");
  const nextSteps = w.team.map((text) => ({
    id: crypto.randomUUID(),
    text,
    done: false,
  }));
  const generation = example
    ? "Illustrative example · " +
      label +
      ". The dimensions, limits and project details are fictional. No tests or approvals have been recorded."
    : "Project draft · " +
      label +
      ". Adapt the suggested check and handoffs to your drawing and procedure.";
  if (!example)
    return validateBrief({
      ...brief,
      teamPlan,
      title: subcategory + " review",
      request: "",
      generation,
      nextSteps,
      workflow,
    });
  const sourceId = crypto.randomUUID();
  const text = [
    "CAID LABS  /  EXAMPLE ONLY  /  " + w.part + "  /  Revision A",
    w.title,
    w.baseline,
    w.proposal,
    "Keep fixed · " + w.fixed,
    planSummary(teamPlan),
    ...w.team,
    "Background on the workflow · " + w.reference.label,
    w.reference.url,
    "The reference provides context for this example. The sample limits and parts are invented.",
  ].join("\n\n");
  const blob = new Blob([text], { type: "text/plain" });
  const source: Source = {
    id: sourceId,
    name: w.part + "-example.txt",
    kind: "text",
    mime: blob.type,
    size: blob.size,
    blob,
    text,
    note: "Example design request only. Collect independent evidence for the planned check.",
    status: "ready",
  };
  return validateBrief({
    ...brief,
    teamPlan,
    generation,
    title: "Example · " + w.title,
    request:
      w.title +
      ". " +
      w.baseline +
      " Preserve the following constraints. " +
      w.fixed,
    sources: [source],
    nextSteps,
    observations: [
      {
        id: crypto.randomUUID(),
        sourceId,
        quote: w.baseline,
        text: "Starting condition from the example request. Confirm on the actual build.",
      },
    ],
    workflow: {
      ...workflow,
      target: w.part,
      baseline: "A",
      current: w.baseline,
      proposed: w.proposal,
      unchanged: w.fixed,
      items: [
        {
          id: w.part,
          name: subcategory + " · " + w.part,
          revision: "A",
          description: w.baseline,
          category: "mechanical",
          sourceIds: [sourceId],
        },
        {
          id: "REQUEST-01",
          name: "Original example request",
          revision: "A",
          description:
            "Fictional design context only. See the change for current requirements.",
          category: "documents",
          sourceIds: [sourceId],
        },
      ],
      links: [
        {
          id: "original-request",
          from: w.part,
          to: "REQUEST-01",
          relation: "described in",
          sourceIds: [sourceId],
        },
      ],
    },
  });
}
