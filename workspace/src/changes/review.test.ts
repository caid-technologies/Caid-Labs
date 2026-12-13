import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { emptyContent, type Change, type User } from "@/lib/changes/model";
import { createBrief, draftForArtifact } from "../domain";
import { emptyWorkflow } from "../workflow";
import { graphSignIn, requestedGraph } from "../graph-navigation";
import { suggestedCategory } from "../product-types";
import { BriefView } from "../components/BriefView";
import { PreviewNotice } from "../components/PreviewNotice";
import {
  awaitingReview,
  initialChange,
  nextAction,
  ReviewEvidence,
  sameReviewRound,
} from "./review";

it("keeps graph links scoped to the same product and revision through both sign-in paths", () => {
  const query = (path: string) =>
    new URL(path, "http://localhost").searchParams;
  const local = requestedGraph(query(graphSignIn("A&B", "1")));
  expect(local?.href).toBe("/graph?product=A%26B&revision=1");
  expect(requestedGraph(query(local!.login))).toEqual(local);
  expect(requestedGraph(query(graphSignIn()))?.href).toBe("/graph");
  expect(
    requestedGraph(
      query("?view=graph&product=A&product=B&next=https://example.test"),
    )?.href,
  ).toBe("/graph?product=");
  expect(requestedGraph(query("?change=123"))).toBeUndefined();
});

const people: User[] = ["quality", "systems", "firmware"].map((id) => ({
  id,
  name: id.toUpperCase(),
  email: id + "@example.test",
  role: "reviewer",
}));
const change: Change = {
  id: "open",
  authorId: "systems",
  product: "AM-02",
  baseline: 0,
  version: 3,
  submittedVersion: 3,
  createdAt: "",
  updatedAt: "",
  status: "in review",
  content: { ...emptyContent(), reviewerIds: ["quality", "firmware"] },
  reviews: [],
};
const reviewed: Change = {
  ...change,
  version: 4,
  reviews: [
    {
      decision: "approve",
      userId: "quality",
      name: "QUALITY",
      note: "Reviewed fixture.",
      at: "",
      version: 3,
    },
  ],
};

it("opens assigned work first, honors direct links and does not replace a missing change", () => {
  const other = { ...change, id: "old", status: "saved" as const };
  expect(initialChange([other, change], "", "quality")).toBe(change);
  expect(initialChange([other, change], "old", "quality")).toBe(other);
  expect(initialChange([other, change], "unknown", "quality")).toBeUndefined();
  expect(nextAction(change, "quality", people)).toBe("Your review");
  expect(nextAction(reviewed, "systems", people)).toBe("Waiting for FIRMWARE");
  expect(awaitingReview(reviewed, "quality")).toBe(false);
  expect(awaitingReview(reviewed, "firmware")).toBe(true);
});

it("keeps unsent text only within the same active review round", () => {
  expect(sameReviewRound(reviewed, "firmware", 3)).toBe(true);
  expect(sameReviewRound(reviewed, "firmware", 1)).toBe(false);
  expect(sameReviewRound(reviewed, "quality", 3)).toBe(false);
  expect(
    sameReviewRound({ ...change, status: "changes requested" }, "quality", 3),
  ).toBe(false);
  expect(
    sameReviewRound({ ...change, submittedVersion: undefined }, "quality"),
  ).toBe(false);
});

it("shows the entered result, method mismatch, test limitations, original file and signed margin together", () => {
  const draft = {
    ...change.content,
    requirements: [
      {
        id: "fit",
        statement: "Nominal fit",
        conditions: "Centered",
        unit: "mm",
        target: 1.5,
        operator: ">=" as const,
        verification: "physical test" as const,
      },
    ],
    evidence: [
      {
        id: "width",
        requirementId: "fit",
        kind: "calculation" as const,
        source: "Drawing A",
        unit: "mm",
        result: 1.6,
        sourceId: "report",
        method: "Use nominal span.",
        limitations: "Excludes cabling.",
      },
    ],
  };
  const html = renderToStaticMarkup(
    createElement(ReviewEvidence, {
      draft,
      change: {
        ...change,
        reports: [
          { id: "report", sha256: "f".repeat(64), name: "width.csv", size: 66 },
        ],
      },
    }),
  );
  for (const text of [
    "Requires physical test",
    "Supporting result only",
    "margin 0.1 mm",
    "width.csv",
    "source=report",
    "Excludes cabling.",
  ])
    expect(html).toContain(text);
  expect(html).not.toContain("Meets entered target");
});

it("keeps the source graph when an unfinished objective has notes but no parts", () => {
  const base = createBrief("Check connector", []);
  const part = {
    id: "connector",
    name: "Connector",
    revision: "B",
    description: "Harness input",
  };
  base.workflow = { ...emptyWorkflow(), baseline: "4", items: [part] };
  const draft = draftForArtifact(
    {
      request: "Do not change.",
      workflow: { ...emptyWorkflow(), unchanged: "Board" },
      sources: [],
    },
    base,
    "Connector",
  );
  expect(draft.workflow).toMatchObject({
    unchanged: "Board",
    items: [part],
    baseline: "4",
    target: "Connector",
  });
  expect(draft.request).toBe("Do not change.");
});

it("recognizes common hardware identifiers and avoids labeling an unknown part as electrical", () => {
  expect(suggestedCategory("FW-READ")).toBe("firmware");
  expect(suggestedCategory("BOM-27")).toBe("bom");
  expect(suggestedCategory("Mount")).toBe("mechanical");
  expect(suggestedCategory("SHT40 sensor")).toBe("pcb");
  expect(suggestedCategory("A-000")).toBe("overview");
});

it("leaves export available and removes the shared handoff in the hosted preview", () => {
  const noop = () => undefined;
  const brief = createBrief("Check connector", []);
  const props = {
    brief,
    busy: false,
    errors: [],
    onFiles: noop,
    onBack: noop,
    onChange: noop,
    onDelete: noop,
    onOpenChange: noop,
    onSource: noop,
  };
  const html = renderToStaticMarkup(
    createElement(BriefView, { ...props, hostedPreview: true }),
  );
  expect(html).toContain("Export review");
  expect(html).toContain("This proposal stays in this browser");
  expect(html).not.toContain("Review change");
  expect(renderToStaticMarkup(createElement(BriefView, props))).toContain(
    "Review change",
  );
  for (const view of ["graph", "changes"] as const) {
    const notice = renderToStaticMarkup(createElement(PreviewNotice, { view }));
    expect(notice).toContain("Open local proposals");
    expect(notice).toContain("synthetic rover example");
  }
});
