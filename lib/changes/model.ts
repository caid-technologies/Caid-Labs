import { ANALYSIS_LIMITS } from "../../workspace/src/analysis-limits";
import type { CsvCell } from "../../workspace/src/csv";
import {
  emptyWorkflow,
  NO_SUPPORTED_DESIGN,
  validateWorkflow,
  type Item,
  type Link,
} from "../../workspace/src/workflow";
import type { Brief } from "../../workspace/src/domain";
export const verificationMethods = [
  "calculation",
  "simulation",
  "physical test",
] as const;
export type VerificationMethod = (typeof verificationMethods)[number];
export type Requirement = {
  id: string;
  statement: string;
  target: number;
  operator: ">=" | "<=";
  unit: string;
  conditions: string;
  /** Existing records predate an explicit verification plan. */
  verification?: VerificationMethod | "any" | "unselected";
};
export type Alternative = {
  id: string;
  title: string;
  approach: string;
  tradeoffs: string;
  artifacts: { id: string; before: string; after: string }[];
};
export type Evidence = {
  id: string;
  requirementId: string;
  kind: VerificationMethod | "reference";
  result: number | null;
  unit?: string;
  configuration?: string;
  sourceId?: string;
  csvCell?: CsvCell;
  source: string;
  method: string;
  limitations: string;
};
export type ProductGraph = { items: Item[]; links: Link[] };
export type ChangeContent = {
  graph?: ProductGraph;
  title: string;
  request: string;
  requirements: Requirement[];
  alternatives: Alternative[];
  selectedAlternative: string;
  selectionReason: string;
  evidence: Evidence[];
  reviewerIds: string[];
  reviewScopes?: Record<string, string>;
};
export type Review = {
  userId: string;
  name: string;
  scope?: string;
  decision: "approve" | "request changes";
  note: string;
  at: string;
  version: number;
};
export type ReviewRound = {
  baseline: number;
  reviews: Review[];
  response?: { note: string; version: number; at: string };
};
export type SupersededFailure = {
  baseline: number;
  version: number;
  requirement: Requirement;
  evidence: Evidence;
  disposition?: { note: string; version: number; at: string };
};
export type Change = {
  proposal?: Brief;
  reports?: { id: string; name: string; size: number; sha256: string }[];
  id: string;
  product: string;
  baseline: number;
  authorId: string;
  authorName?: string;
  version: number;
  status: "draft" | "in review" | "changes requested" | "saved";
  content: ChangeContent;
  reviews: Review[];
  previousRounds?: ReviewRound[];
  supersededFailures?: SupersededFailure[];
  submittedVersion?: number;
  createdAt: string;
  updatedAt: string;
  revision?: number;
};
export type User = {
  id: string;
  name: string;
  email: string;
  role: "owner" | "reviewer";
};
export type Revision = {
  product: string;
  number: number;
  changeId: string;
  at: string;
  savedBy: string;
  digest: string;
  artifacts: Record<string, string>;
  snapshot: Change;
};

export function emptyContent(): ChangeContent {
  return {
    title: "",
    request: "",
    requirements: [],
    alternatives: [],
    selectedAlternative: "",
    selectionReason: "",
    evidence: [],
    reviewerIds: [],
  };
}

export function assessEvidence(r: Requirement, e: Evidence) {
  if (e.kind === "reference")
    return { status: "reference", label: "Reference only" } as const;
  if (
    e.result === null ||
    !Number.isFinite(e.result) ||
    !Number.isFinite(r.target)
  )
    return {
      status: "incomplete",
      label: "Enter a target and result",
    } as const;
  // Old evidence used the requirement's units. Never silently convert a new result.
  if (
    (e.unit !== undefined || r.verification) &&
    e.unit?.trim() !== r.unit.trim()
  )
    return { status: "units", label: `Expected results in ${r.unit}` } as const;
  const margin =
    r.operator === ">=" ? e.result - r.target : r.target - e.result;
  if (margin < 0)
    return { status: "failed", label: "Fails entered target", margin } as const;
  if (r.verification === "unselected")
    return {
      status: "incomplete",
      label: "Choose a verification method",
    } as const;
  if (r.verification && r.verification !== "any" && e.kind !== r.verification)
    return {
      status: "supporting",
      label: "Supporting result only",
      margin,
    } as const;
  if (
    (r.verification || e.unit !== undefined) &&
    e.kind === "physical test" &&
    !e.configuration?.trim()
  )
    return {
      status: "incomplete",
      label: "Identify the tested build or sample",
    } as const;
  return { status: "passed", label: "Meets entered target", margin } as const;
}

export function designChanged(before: ChangeContent, after: ChangeContent) {
  const design = (v: ChangeContent) =>
    JSON.stringify([
      v.request,
      v.requirements,
      v.alternatives,
      v.selectedAlternative,
      v.graph,
    ]);
  return design(before) !== design(after);
}

export function openRequests(change: Change) {
  const outstanding = new Map<string, Review>();
  for (const round of [...(change.previousRounds ?? []), change]) {
    for (const review of round.reviews) {
      if (review.decision === "request changes")
        outstanding.set(review.userId, review);
      else outstanding.delete(review.userId);
    }
  }
  return [...outstanding.values()];
}

export function needsResponse(change: Change) {
  return (
    change.previousRounds?.some(
      (round) =>
        !round.response &&
        round.reviews.some((r) => r.decision === "request changes"),
    ) ?? false
  );
}

export function needsDisposition(change: Change) {
  return (
    change.supersededFailures?.some((failure) => !failure.disposition) ?? false
  );
}

export function blockers(
  change: Change,
  response = "",
  disposition = "",
): string[] {
  const c = change.content;
  const issues: string[] = [];
  if (!c.title.trim() || !c.request.trim())
    issues.push("Describe the requested change.");
  if (!c.requirements.length)
    issues.push("Add at least one measurable requirement.");
  if (c.alternatives.length < 2)
    issues.push(
      "Compare at least two alternatives, including keeping the baseline if appropriate.",
    );
  const option = c.alternatives.find((a) => a.id === c.selectedAlternative);
  if (!option || !c.selectionReason.trim())
    issues.push("Select an alternative and explain the tradeoff.");
  if (option && !option.artifacts.length)
    issues.push("Record the selected alternative’s artifact changes.");
  // Older drafts could copy the source-gap message into the design itself.
  if (
    option?.approach.trim() === NO_SUPPORTED_DESIGN ||
    option?.artifacts.some((a) => a.after.trim() === NO_SUPPORTED_DESIGN)
  )
    issues.push("Replace the source gap with a specific design change.");
  for (const a of option?.artifacts ?? []) {
    if (a.before === "Unknown external baseline")
      issues.push(
        `${a.id}: record the actual baseline or identify a new part.`,
      );
    if (a.before.trim() === a.after.trim())
      issues.push(
        `${a.id}: record a change or remove this unchanged artifact.`,
      );
  }
  for (const r of c.requirements) {
    const name = r.statement || "Untitled requirement";
    const results = c.evidence
      .filter((e) => e.requirementId === r.id && e.kind !== "reference")
      .map((e) => assessEvidence(r, e));
    const problems = new Set(
      results
        .filter((result) =>
          ["failed", "units", "incomplete"].includes(result.status),
        )
        .map((result) => result.label),
    );
    if (r.verification === "unselected")
      problems.add("Choose a verification method");
    for (const problem of problems) issues.push(`${name}: ${problem}.`);
    if (
      !problems.size &&
      !results.some((result) => result.status === "passed")
    ) {
      const method =
        r.verification && r.verification !== "any"
          ? r.verification
          : "calculation, simulation, or physical test";
      issues.push(`${name}: add a passing ${method} result.`);
    }
  }
  if (!c.reviewerIds.length)
    issues.push("Assign at least one independent reviewer.");
  if (c.reviewerIds.includes(change.authorId))
    issues.push("The author cannot be their own reviewer.");
  for (const request of openRequests(change))
    if (!c.reviewerIds.includes(request.userId))
      issues.push(`Keep ${request.name} assigned to resolve their request.`);
  if (change.status === "changes requested")
    issues.push("Save your changes before responding to the review.");
  if (needsResponse(change) && !response.trim())
    issues.push("Explain how you addressed the requested changes.");
  if (needsDisposition(change) && !disposition.trim())
    issues.push(
      "Explain the failed results and what changed before the retest.",
    );
  return issues;
}

// Parse at the server boundary as well as in the editor; reject oversized or malformed records.
export function parseContent(value: unknown): ChangeContent {
  const obj = (v: unknown): Record<string, unknown> => {
    if (!v || typeof v !== "object" || Array.isArray(v))
      throw new Error("Expected an object.");
    return v as Record<string, unknown>;
  };
  const str = (v: unknown, max = 4000, required = true) => {
    if (typeof v !== "string" || v.length > max || (required && !v.trim()))
      throw new Error("A required text field is missing or too long.");
    return v.trim();
  };
  const list = (v: unknown, max = 40): unknown[] => {
    if (!Array.isArray(v) || v.length > max)
      throw new Error("Invalid or oversized list.");
    return v;
  };
  const num = (v: unknown) => {
    if (typeof v !== "number" || !Number.isFinite(v))
      throw new Error("Enter a finite numeric target or result.");
    return v;
  };
  const id = (v: unknown) => {
    const result = str(v, 80);
    if (!/^[a-zA-Z0-9_-]+$/.test(result))
      throw new Error("Invalid record identifier.");
    return result;
  };
  const unique = (items: { id: string }[]) => {
    if (new Set(items.map((i) => i.id)).size !== items.length)
      throw new Error("Duplicate record identifier.");
  };
  const c = obj(value);
  const requirements = list(c.requirements).map((v) => {
    const r = obj(v);
    if (r.operator !== ">=" && r.operator !== "<=")
      throw new Error("Invalid comparison.");
    if (
      r.verification !== undefined &&
      !["any", "unselected", ...verificationMethods].includes(
        r.verification as string,
      )
    )
      throw new Error("Choose a supported verification method.");
    return {
      id: id(r.id),
      statement: str(r.statement),
      target: num(r.target),
      operator: r.operator,
      unit: str(r.unit, 80),
      conditions: str(r.conditions),
      ...(r.verification !== undefined ? { verification: r.verification } : {}),
    } as Requirement;
  });
  const alternatives = list(c.alternatives, 10).map((v) => {
    const a = obj(v);
    const artifacts = list(a.artifacts).map((v) => {
      const f = obj(v);
      return { id: id(f.id), before: str(f.before), after: str(f.after) };
    });
    unique(artifacts);
    return {
      id: id(a.id),
      title: str(a.title, 200),
      approach: str(a.approach),
      tradeoffs: str(a.tradeoffs),
      artifacts,
    };
  });
  const evidence = list(c.evidence, 100).map((v) => {
    const e = obj(v);
    if (![...verificationMethods, "reference"].includes(e.kind as string))
      throw new Error("Invalid evidence type.");
    const requirementId = id(e.requirementId);
    if (!requirements.some((r) => r.id === requirementId))
      throw new Error("Evidence must reference an existing requirement.");
    const cell = e.csvCell === undefined ? undefined : obj(e.csvCell);
    if (
      cell &&
      (!e.sourceId ||
        e.kind === "reference" ||
        !Number.isSafeInteger(cell.row) ||
        Number(cell.row) < 1)
    )
      throw new Error(
        "Choose an original CSV and a valid data row for the result.",
      );
    return {
      id: id(e.id),
      requirementId,
      kind: e.kind as Evidence["kind"],
      result: e.kind === "reference" && e.result == null ? null : num(e.result),
      ...(e.unit !== undefined ? { unit: str(e.unit, 80, false) } : {}),
      ...(e.configuration !== undefined
        ? { configuration: str(e.configuration, 200, false) }
        : {}),
      ...(e.sourceId !== undefined ? { sourceId: str(e.sourceId, 200) } : {}),
      ...(cell
        ? { csvCell: { row: Number(cell.row), column: str(cell.column, 200) } }
        : {}),
      source: str(e.source),
      method: str(e.method),
      limitations: str(e.limitations),
    };
  });
  unique(requirements);
  unique(alternatives);
  unique(evidence);
  const reviewerIds = list(c.reviewerIds, 20).map(id);
  if (new Set(reviewerIds).size !== reviewerIds.length)
    throw new Error("Duplicate reviewer.");
  const scopes = c.reviewScopes === undefined ? {} : obj(c.reviewScopes);
  const reviewScopes = Object.fromEntries(
    Object.entries(scopes)
      .map(([key, value]) => {
        if (!reviewerIds.includes(key))
          throw new Error("Only assigned reviewers can have a review scope.");
        return [key, str(value, 500, false)];
      })
      .filter(([, scope]) => scope),
  );
  const selectedAlternative = str(c.selectedAlternative, 80, false);
  if (
    selectedAlternative &&
    !alternatives.some((a) => a.id === selectedAlternative)
  )
    throw new Error("Select an existing alternative.");
  return {
    ...(c.graph === undefined
      ? {}
      : {
          graph: (() => {
            const graph = obj(c.graph);
            list(graph.items, 100);
            list(graph.links, 200);
            const w = validateWorkflow({
              ...emptyWorkflow(),
              items: graph.items,
              links: graph.links,
            });
            if (JSON.stringify(graph).length > 100000)
              throw new Error("Product graph is too large.");
            return { items: w.items, links: w.links };
          })(),
        }),
    title: str(c.title, 200),
    request: str(c.request, ANALYSIS_LIMITS.objectiveCharacters),
    requirements,
    alternatives,
    selectedAlternative,
    selectionReason: str(c.selectionReason, 4000, false),
    evidence,
    reviewerIds,
    ...(Object.keys(reviewScopes).length ? { reviewScopes } : {}),
  };
}
