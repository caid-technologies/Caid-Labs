import { describe, expect, it } from "vitest";
import { exportMarkdown, validateBrief } from "../domain";
import { featured } from "./featured";
import { additional } from "./local";
import { prepareTeamBrief } from "./prepare";
import { checkLabel, exampleProduct, sectors, teamPlanIssue } from "./plan";

const library = [...featured, ...additional];
it("covers all six industries and keeps the browser preview small", () => {
  const groups = {
    Manufacturing: [
      "Jigs and fixtures",
      "Sheet metal parts",
      "Pump sets",
      "Process skids",
    ],
    "Product design": ["Enclosures", "Housings", "Heat sinks", "Moulded parts"],
    Robotics: ["Grippers", "End effectors", "Machine frames", "Robot cells"],
    Construction: ["Ductwork", "Bathroom pods", "Plant rooms", "Steel frames"],
    Automotive: ["Tooling", "Mounts", "Battery housings", "Suspension parts"],
    Aerospace: ["Brackets", "Ground equipment", "Fittings", "Ducting"],
  };
  expect(sectors).toEqual(Object.keys(groups));
  for (const sector of sectors)
    expect(
      library.filter((w) => w.sector === sector).map((w) => w.subcategory),
    ).toEqual(groups[sector]);
  expect(new Set(library.map((w) => w.part)).size).toBe(24);
  expect(featured.map((w) => w.subcategory)).toEqual([
    "Jigs and fixtures",
    "Enclosures",
    "Grippers",
  ]);
  expect(library.filter((w) => w.priority === 1)).toHaveLength(4);
});

describe.each(library)("$sector / $subcategory", (w) => {
  it("exports the original, both options and the planned check from an independent draft", async () => {
    const b = validateBrief(structuredClone(prepareTeamBrief(w, true)));
    expect(teamPlanIssue(b)).toBeUndefined();
    expect(b.workflow?.status).toBe("Draft");
    expect(b.workflow?.items[0].id).toBe(w.part);
    expect(b.nextSteps.map((s) => s.text)).toEqual(w.team);
    expect(b.nextSteps.every((s) => !s.done)).toBe(true);
    expect(b.sources).toHaveLength(1);
    expect(await b.sources[0].blob?.text()).toBe(b.sources[0].text);
    expect(b.sources[0].text).toContain(w.reference.url);
    expect(b.sources[0].text).toContain(b.observations[0].quote);
    const md = exportMarkdown(b);
    for (const note of [
      w.subcategory,
      w.baseline,
      w.proposal,
      w.other,
      w.tradeoff,
      w.otherTradeoff,
      ...w.team,
      checkLabel(w.check),
      w.check.conditions,
      w.document,
    ])
      expect(md).toContain(note);
    expect(exampleProduct(b)).not.toEqual(
      exampleProduct(prepareTeamBrief(w, true)),
    );
  });
  it("offers roles without carrying sample data into a project", () => {
    const b = prepareTeamBrief(w, false);
    expect(b.teamPlan?.example).toBe(false);
    expect(b.teamPlan?.check.target).toBeNull();
    expect(b.teamPlan?.check.conditions).toBe("");
    expect(b.teamPlan?.other).toBe("");
    expect(b.nextSteps.map((s) => s.text)).toEqual(w.team);
    expect(b.request).toBe("");
    expect(b.sources).toEqual([]);
    expect(b.observations).toEqual([]);
    expect(b.workflow?.items).toEqual([]);
    expect(b.workflow?.target).toBe("");
    expect(b.workflow?.proposed).toBe("");
    expect(teamPlanIssue(b)).toBeTruthy();
  });
});
