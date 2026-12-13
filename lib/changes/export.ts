import { createHash } from "node:crypto";
import { strToU8, zipSync } from "fflate";
import { originalPlanContext } from "../../workspace/src/team-workflows/plan";
import { assessEvidence, type Evidence, type Revision } from "./model";
import { ChangeStore, WorkspaceError } from "./store";

const digest = (bytes: Uint8Array | string) =>
  createHash("sha256").update(bytes).digest("hex");

// Archive paths never come directly from a file name. Keep original names and
// stable IDs in the manifest, including when two reports have the same name.
function pathFor(index: number, type: string, name: string) {
  const extension =
    /\.(csv|md|txt|pdf|png|jpe?g|webp)$/i.exec(name)?.[1]?.toLowerCase() ??
    "bin";
  const stem =
    name
      .replace(/\.[^.]*$/, "")
      .replace(/[^a-z0-9_-]+/gi, "-")
      .slice(0, 80) || "source";
  return `${type}/${String(index + 1).padStart(2, "0")}-${stem}.${extension}`;
}

function summary(revision: Revision) {
  const { product, number, at, snapshot } = revision;
  const c = snapshot.content;
  const selected = c.alternatives.find((a) => a.id === c.selectedAlternative);
  function original(e: Evidence) {
    const file = [
      ...(snapshot.proposal?.sources ?? []),
      ...(snapshot.reports ?? []),
    ].find((f) => f.id === e.sourceId);
    if (!file) return "External citation";
    return [
      file.name,
      file.sha256?.slice(0, 12),
      e.csvCell && `CSV data row ${e.csvCell.row} · ${e.csvCell.column}`,
    ]
      .filter(Boolean)
      .join(" · ");
  }
  return [
    "Caid Labs  /  Engineering change review",
    `${product}  /  Revision ${number}  /  ${at}`,
    c.title,
    ...(snapshot.proposal?.teamPlan
      ? [
          `${snapshot.proposal.teamPlan.example ? "EXAMPLE  ·  " : ""}${snapshot.proposal.teamPlan.sector} / ${snapshot.proposal.teamPlan.subcategory}`,
          ...originalPlanContext(snapshot.proposal),
        ]
      : []),
    "",
    "This record documents the team's design decision. Physical qualification and manufacturing release require separate evidence and authorization.",
    "",
    `Author  ·  ${snapshot.authorName ?? snapshot.authorId}`,
    `Baseline  ·  ${snapshot.baseline === 0 ? "External design" : "Revision " + snapshot.baseline}`,
    c.request,
    "",
    "Selected design",
    selected?.title,
    selected?.approach,
    selected?.tradeoffs,
    c.selectionReason,
    ...(selected?.artifacts ?? []).map(
      (a) => `${a.id}  ·  ${a.before}  →  ${a.after}`,
    ),
    "",
    "Requirements and entered results",
    "A CSV link identifies the numeric cell in the supplied report. Check the conditions and configuration against the original. All other results are entered manually.",
    ...c.requirements.flatMap((r) => [
      `${r.statement}  ·  ${r.operator} ${r.target} ${r.unit}  ·  ${r.verification ?? "any"}`,
      r.conditions,
      ...c.evidence
        .filter((e) => e.requirementId === r.id)
        .map((e) =>
          [
            e.kind,
            e.kind !== "reference" && `${e.result} ${e.unit ?? r.unit}`,
            assessEvidence(r, e).label,
            e.configuration,
            e.source,
            original(e),
            e.method,
            e.limitations,
          ]
            .filter(Boolean)
            .join("  ·  "),
        ),
    ]),
    "",
    "Previous failures and review requests",
    ...(snapshot.supersededFailures ?? []).map((f) =>
      [
        `${f.requirement.statement}  ·  ${f.evidence.result} ${f.requirement.unit}  ·  target ${f.requirement.operator} ${f.requirement.target} ${f.requirement.unit}`,
        f.evidence.configuration,
        f.evidence.source,
        original(f.evidence),
        f.evidence.method,
        f.evidence.limitations,
        f.disposition?.note ?? "No disposition recorded",
      ]
        .filter(Boolean)
        .join("\n"),
    ),
    ...(snapshot.previousRounds ?? []).flatMap((round) => [
      ...round.reviews
        .filter((r) => r.decision === "request changes")
        .map((r) => `${r.name}  ·  ${r.note}`),
      ...(round.response ? [`Author response  ·  ${round.response.note}`] : []),
    ]),
    "",
    "Current approvals",
    ...snapshot.reviews.map((r) =>
      [r.name, r.scope, r.decision, r.note, r.at].filter(Boolean).join("  ·  "),
    ),
    "",
    "Files",
    "revision.json contains the saved snapshot and artifact manifest.",
    "originals.json maps cited file IDs to the included source and report files. External document citations are not downloaded.",
    "SHA256SUMS covers the files in this package. File checksums alone do not establish accuracy or authorship.",
    "",
    `Saved record digest  ·  ${revision.digest}`,
    "",
  ].join("\n");
}

export function revisionPackage(store: ChangeStore, id: string) {
  const c = store.get(id);
  if (c.status !== "saved" || !c.revision)
    throw new WorkspaceError(
      "Save an approved revision before exporting a review package.",
      409,
    );
  const revision = store.revision(c.product, c.revision);
  if (
    !revision ||
    revision.changeId !== id ||
    revision.snapshot.id !== id ||
    digest(
      JSON.stringify({
        snapshot: revision.snapshot,
        artifacts: revision.artifacts,
      }),
    ) !== revision.digest
  )
    throw new WorkspaceError(
      "The saved revision could not be verified. No package was created.",
      409,
    );

  const { snapshot } = revision;
  const entries: Record<string, Uint8Array> = {
    "review.txt": strToU8(summary(revision)),
    "revision.json": strToU8(JSON.stringify(revision, null, 2)),
  };
  const source = store.db.prepare(
    "SELECT bytes FROM sources WHERE change_id=? AND source_id=?",
  );
  const files = [
    ...(snapshot.proposal?.sources ?? []).map((f) => ({
      ...f,
      type: "sources",
    })),
    ...(snapshot.reports ?? []).map((f) => ({ ...f, type: "reports" })),
  ].map(({ id: sourceId, name, size, sha256, type }, index) => {
    const row = source.get(id, sourceId) as { bytes: Uint8Array } | undefined;
    if (!row || row.bytes.length !== size || digest(row.bytes) !== sha256)
      throw new WorkspaceError(
        "An original file is missing or changed. No package was created.",
        409,
      );
    const path = pathFor(index, type, name);
    entries[path] = row.bytes;
    return { id: sourceId, name, size, sha256, path };
  });
  entries["originals.json"] = strToU8(JSON.stringify(files, null, 2));
  entries["SHA256SUMS"] = strToU8(
    Object.entries(entries)
      .map(([path, bytes]) => `${digest(bytes)}  ${path}\n`)
      .join(""),
  );
  return {
    name: `${c.product}-revision-${c.revision}.zip`,
    bytes: zipSync(entries, { level: 0, mtime: new Date(revision.at) }),
  };
}
