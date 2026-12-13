"use client";
import {
  assessEvidence,
  verificationMethods,
  type Change,
  type ChangeContent,
  type Evidence,
  type Requirement,
} from "@/lib/changes/model";
import { ACCEPT } from "../inputs";
import { Input, Section } from "./ui";
import { CsvResult } from "./CsvResult";
const uid = () => crypto.randomUUID();
type Props = { draft: ChangeContent; edit: (content: ChangeContent) => void };

export function RequirementFields({ draft, edit }: Props) {
  return (
    <Section number="2" title="Measurable requirements">
      {draft.requirements.map((r, i) => (
        <article className="cw-card" key={r.id}>
          <header>
            <strong>Requirement {i + 1}</strong>
            <button
              aria-label={`Remove requirement ${i + 1}`}
              onClick={() =>
                edit({
                  ...draft,
                  requirements: draft.requirements.filter((x) => x.id !== r.id),
                  evidence: draft.evidence.filter(
                    (e) => e.requirementId !== r.id,
                  ),
                })
              }
            >
              Remove
            </button>
          </header>
          <Input
            label="Requirement"
            value={r.statement}
            onChange={(statement) =>
              edit({
                ...draft,
                requirements: draft.requirements.map((x) =>
                  x.id === r.id ? { ...r, statement } : x,
                ),
              })
            }
          />
          <div className="cw-row">
            <label>
              Comparison
              <select
                value={r.operator}
                onChange={(e) =>
                  edit({
                    ...draft,
                    requirements: draft.requirements.map((x) =>
                      x.id === r.id
                        ? {
                            ...r,
                            operator: e.target.value as ">=" | "<=",
                          }
                        : x,
                    ),
                  })
                }
              >
                <option value=">=">At least ≥</option>
                <option value="<=">At most ≤</option>
              </select>
            </label>
            <Input
              label="Target"
              type="number"
              value={String(r.target)}
              onChange={(v) =>
                edit({
                  ...draft,
                  requirements: draft.requirements.map((x) =>
                    x.id === r.id ? { ...r, target: Number(v) } : x,
                  ),
                })
              }
            />
            <Input
              label="Unit"
              maxLength={80}
              value={r.unit}
              onChange={(unit) =>
                edit({
                  ...draft,
                  requirements: draft.requirements.map((x) =>
                    x.id === r.id ? { ...r, unit } : x,
                  ),
                })
              }
            />
          </div>
          <label>
            Required verification
            <select
              value={r.verification ?? "any"}
              onChange={(event) =>
                edit({
                  ...draft,
                  requirements: draft.requirements.map((x) =>
                    x.id === r.id
                      ? {
                          ...r,
                          verification: event.target
                            .value as Requirement["verification"],
                        }
                      : x,
                  ),
                })
              }
            >
              <option disabled value="unselected">
                Choose a verification method
              </option>
              <option value="any">
                Any calculation, simulation or physical test
              </option>
              {verificationMethods.map((method) => (
                <option key={method}>{method}</option>
              ))}
            </select>
          </label>
          <Input
            label="Operating conditions and acceptance method"
            value={r.conditions}
            multiline
            onChange={(conditions) =>
              edit({
                ...draft,
                requirements: draft.requirements.map((x) =>
                  x.id === r.id ? { ...r, conditions } : x,
                ),
              })
            }
          />
        </article>
      ))}
      <button
        onClick={() =>
          edit({
            ...draft,
            requirements: [
              ...draft.requirements,
              {
                id: uid(),
                statement: "",
                target: Number.NaN,
                verification: "unselected",
                operator: ">=",
                unit: "",
                conditions: "",
              },
            ],
          })
        }
      >
        + Add requirement
      </button>
    </Section>
  );
}

export function AlternativeFields({ draft, edit }: Props) {
  return (
    <Section number="3" title="Alternatives and selected design">
      {draft.alternatives.map((a, i) => (
        <article className="cw-card" key={a.id}>
          <header>
            <strong>Alternative {i + 1}</strong>
            <button
              aria-label={`Remove alternative ${i + 1}`}
              onClick={() =>
                edit({
                  ...draft,
                  alternatives: draft.alternatives.filter((x) => x.id !== a.id),
                  selectedAlternative:
                    draft.selectedAlternative === a.id
                      ? ""
                      : draft.selectedAlternative,
                })
              }
            >
              Remove
            </button>
          </header>
          {(["title", "approach", "tradeoffs"] as const).map((key) => (
            <Input
              key={key}
              label={
                key === "title"
                  ? "Name"
                  : key === "approach"
                    ? "Approach and assumptions"
                    : "Tradeoffs and remaining risks"
              }
              value={a[key]}
              maxLength={key === "title" ? 200 : 4000}
              multiline={key !== "title"}
              onChange={(v) =>
                edit({
                  ...draft,
                  alternatives: draft.alternatives.map((x) =>
                    x.id === a.id ? { ...a, [key]: v } : x,
                  ),
                })
              }
            />
          ))}
          <h3>Artifact changes</h3>
          {a.artifacts.map((f, j) => (
            <div className="cw-artifact" key={j}>
              {(["id", "before", "after"] as const).map((key) => (
                <Input
                  key={key}
                  label={
                    key === "id"
                      ? "Artifact ID"
                      : key === "before"
                        ? "Baseline value"
                        : "Proposed value"
                  }
                  value={f[key]}
                  maxLength={key === "id" ? 80 : 4000}
                  onChange={(v) =>
                    edit({
                      ...draft,
                      alternatives: draft.alternatives.map((x) =>
                        x.id === a.id
                          ? {
                              ...a,
                              artifacts: a.artifacts.map((y, k) =>
                                k === j ? { ...f, [key]: v } : y,
                              ),
                            }
                          : x,
                      ),
                    })
                  }
                />
              ))}
              <button
                onClick={() =>
                  edit({
                    ...draft,
                    alternatives: draft.alternatives.map((x) =>
                      x.id === a.id
                        ? {
                            ...a,
                            artifacts: a.artifacts.filter((_, k) => k !== j),
                          }
                        : x,
                    ),
                  })
                }
              >
                Remove artifact
              </button>
            </div>
          ))}
          <button
            onClick={() =>
              edit({
                ...draft,
                alternatives: draft.alternatives.map((x) =>
                  x.id === a.id
                    ? {
                        ...a,
                        artifacts: [
                          ...a.artifacts,
                          { id: "", before: "", after: "" },
                        ],
                      }
                    : x,
                ),
              })
            }
          >
            + Add artifact
          </button>
          <label className="cw-choice">
            <input
              type="radio"
              name="selectedAlternative"
              checked={draft.selectedAlternative === a.id}
              onChange={() => edit({ ...draft, selectedAlternative: a.id })}
            />{" "}
            Select this alternative
          </label>
        </article>
      ))}
      <button
        onClick={() =>
          edit({
            ...draft,
            alternatives: [
              ...draft.alternatives,
              {
                id: uid(),
                title: "",
                approach: "",
                tradeoffs: "",
                artifacts: [],
              },
            ],
          })
        }
      >
        + Add alternative
      </button>
      <Input
        label="Why this alternative? Which tradeoffs are being accepted?"
        multiline
        value={draft.selectionReason}
        onChange={(selectionReason) => edit({ ...draft, selectionReason })}
      />
    </Section>
  );
}

export function sourceUrl(change: Change, id: string) {
  return `/api/sources?change=${change.id}&source=${encodeURIComponent(id)}`;
}

export function EvidenceFields({
  draft,
  edit,
  change,
  onUpload,
  canAttach,
  resetPending,
}: Props & {
  change?: Change;
  onUpload?: (file: File) => void;
  canAttach: boolean;
  resetPending: boolean;
}) {
  const files = [
    ...(change?.reports ?? []),
    ...(change?.proposal?.sources ?? []),
  ];
  function update(id: string, patch: Partial<Evidence>) {
    edit({
      ...draft,
      evidence: draft.evidence.map((e) =>
        e.id === id ? { ...e, ...patch } : e,
      ),
    });
  }
  return (
    <Section number="4" title="Evidence and verification">
      <p className="cw-caption">
        Enter results for the selected design in the requirement’s units. A
        reference alone cannot verify a requirement. Reviewers check the
        original data, method and limitations.
      </p>
      {!draft.requirements.length && (
        <p role="status">Add a measurable requirement under Design first.</p>
      )}
      {!!files.length && change && (
        <ul className="cw-files" aria-label="Originals and reports">
          {files.map((file) => (
            <li key={file.id}>
              <a href={sourceUrl(change, file.id)} download={file.name}>
                {file.name}
              </a>
              <small>
                {change.reports?.some((r) => r.id === file.id)
                  ? "Report"
                  : "Proposal source"}{" "}
                · {Math.ceil(file.size / 1024)} KB
              </small>
              <small title={file.sha256}>
                SHA-256 {file.sha256?.slice(0, 12)}
              </small>
            </li>
          ))}
        </ul>
      )}
      {onUpload && (
        <div className="cw-upload">
          <label>
            Attach a report
            <input
              type="file"
              accept={ACCEPT}
              disabled={!canAttach}
              onChange={(event) => {
                const file = event.currentTarget.files?.[0];
                event.currentTarget.value = "";
                if (file) onUpload(file);
              }}
            />
          </label>
          <p className="cw-caption">
            {canAttach
              ? "Uploads the original to this shared change. Select it below to link a result. Up to 8 reports, 24 MB total."
              : "Save a draft before attaching a report. You can also cite an external document."}
          </p>
        </div>
      )}
      <fieldset disabled={resetPending}>
        {draft.evidence.map((e, index) => {
          const r = draft.requirements.find(
            (item) => item.id === e.requirementId,
          );
          const assessment = r && assessEvidence(r, e);
          return (
            <article className="cw-card" key={e.id}>
              <header>
                <strong>Evidence {index + 1}</strong>
                <button
                  aria-label={`Remove evidence ${index + 1}`}
                  onClick={() =>
                    edit({
                      ...draft,
                      evidence: draft.evidence.filter((x) => x.id !== e.id),
                    })
                  }
                >
                  Remove
                </button>
              </header>
              <label>
                Requirement
                <select
                  value={e.requirementId}
                  onChange={(event) => {
                    const requirementId = event.target.value;
                    const next = draft.requirements.find(
                      (x) => x.id === requirementId,
                    );
                    update(e.id, {
                      requirementId,
                      unit: next?.unit,
                      result: null,
                      csvCell: undefined,
                    });
                  }}
                >
                  {draft.requirements.map((item, i) => (
                    <option key={item.id} value={item.id}>
                      {i + 1}. {item.statement || "Untitled requirement"}
                    </option>
                  ))}
                </select>
              </label>
              {r && (
                <p className="cw-caption">
                  {r.operator} {Number.isFinite(r.target) ? r.target : "…"}{" "}
                  {r.unit}
                  {r.verification === "unselected"
                    ? " · Choose verification under Design"
                    : r.verification && r.verification !== "any"
                      ? ` · Requires ${r.verification}`
                      : ""}
                  {" · "}
                  {r.conditions}
                </p>
              )}
              <div className="cw-row">
                <label>
                  Evidence type
                  <select
                    value={e.kind}
                    onChange={(event) => {
                      const kind = event.target.value as Evidence["kind"];
                      update(e.id, {
                        kind,
                        ...(kind === "reference"
                          ? { result: null, csvCell: undefined }
                          : {}),
                      });
                    }}
                  >
                    {[...verificationMethods, "reference"].map((kind) => (
                      <option key={kind}>{kind}</option>
                    ))}
                  </select>
                </label>
                {e.kind !== "reference" && (
                  <>
                    {e.csvCell ? (
                      <label>
                        Result
                        <input type="number" readOnly value={e.result ?? ""} />
                      </label>
                    ) : (
                      <Input
                        key={e.requirementId}
                        label="Result"
                        type="number"
                        value={String(e.result ?? "")}
                        onChange={(v) => update(e.id, { result: Number(v) })}
                      />
                    )}
                    <Input
                      label="Result unit"
                      value={e.unit ?? r?.unit ?? ""}
                      maxLength={80}
                      onChange={(unit) => update(e.id, { unit })}
                    />
                  </>
                )}
              </div>
              {assessment && !resetPending && (
                <p
                  role="status"
                  className={
                    assessment.status === "passed"
                      ? "cw-pass"
                      : assessment.status === "reference"
                        ? "cw-caption"
                        : "cw-fail"
                  }
                >
                  {assessment.label}
                </p>
              )}
              {e.kind !== "reference" && (
                <Input
                  label={
                    e.kind === "physical test"
                      ? "Tested build, sample or serial number"
                      : "Design or firmware version (optional)"
                  }
                  value={e.configuration ?? ""}
                  onChange={(configuration) => update(e.id, { configuration })}
                />
              )}
              {files.length > 0 && (
                <label>
                  Linked original
                  <select
                    value={e.sourceId ?? ""}
                    onChange={(event) =>
                      update(e.id, {
                        sourceId: event.target.value || undefined,
                        ...(e.csvCell
                          ? { result: null, csvCell: undefined }
                          : {}),
                      })
                    }
                  >
                    <option value="">External reference only</option>
                    {files.map((file) => (
                      <option key={file.id} value={file.id}>
                        {file.name} · {file.sha256?.slice(0, 8)}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {change &&
                e.kind !== "reference" &&
                e.sourceId &&
                files.some(
                  (f) => f.id === e.sourceId && /\.csv$/i.test(f.name),
                ) && (
                  <CsvResult
                    key={e.sourceId}
                    url={sourceUrl(change, e.sourceId)}
                    evidence={e}
                    editable={!!onUpload}
                    update={(patch) => update(e.id, patch)}
                  />
                )}
              <Input
                label="Source URL or document ID, revision, and section"
                value={e.source}
                maxLength={4000}
                onChange={(source) => update(e.id, { source })}
              />
              <Input
                label="Method, operating conditions, and tool version"
                multiline
                value={e.method}
                onChange={(method) => update(e.id, { method })}
              />
              <Input
                label="Limitations, uncertainty, and untested conditions"
                multiline
                value={e.limitations}
                onChange={(limitations) => update(e.id, { limitations })}
              />
            </article>
          );
        })}
        <button
          disabled={!draft.requirements.length}
          onClick={() => {
            const first =
              draft.requirements.find(
                (r) =>
                  !draft.evidence.some(
                    (e) => e.requirementId === r.id && e.kind !== "reference",
                  ),
              ) ?? draft.requirements[0];
            edit({
              ...draft,
              evidence: [
                ...draft.evidence,
                {
                  id: uid(),
                  requirementId: first.id,
                  kind:
                    first.verification &&
                    first.verification !== "any" &&
                    first.verification !== "unselected"
                      ? first.verification
                      : "calculation",
                  result: null,
                  unit: first.unit,
                  source: "",
                  method: "",
                  limitations: "",
                },
              ],
            });
          }}
        >
          + Add evidence
        </button>
      </fieldset>
    </Section>
  );
}
