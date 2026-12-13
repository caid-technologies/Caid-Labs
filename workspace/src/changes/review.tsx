"use client";

import {
  assessEvidence,
  needsDisposition,
  needsResponse,
  type Change,
  type ChangeContent,
  type User,
} from "@/lib/changes/model";
import { sourceUrl } from "./design-fields";
import { CsvInspection } from "./CsvResult";
import { Input, Section } from "./ui";

export function AssignReviewers({
  draft,
  edit,
  users,
  authorId,
  requested,
  tasks,
}: {
  draft: ChangeContent;
  edit: (draft: ChangeContent) => void;
  users: User[];
  authorId: string;
  requested: string[];
  tasks?: string[];
}) {
  const scopes = draft.reviewScopes ?? {};
  const suggestions = [
    ...new Set(tasks?.filter((t) => t.trim() && t.length <= 500)),
  ];
  const toggle = (id: string, checked: boolean) => {
    const reviewScopes = { ...scopes };
    if (!checked) delete reviewScopes[id];
    edit({
      ...draft,
      reviewScopes,
      reviewerIds: checked
        ? [...draft.reviewerIds, id]
        : draft.reviewerIds.filter((v) => v !== id),
    });
  };
  return (
    <Section number="5" title="Reviewers">
      <p>
        Assign each review and describe what to check. The author cannot approve
        their own change.
      </p>
      {users
        .filter((u) => u.id !== authorId)
        .map((u) => {
          const assigned = draft.reviewerIds.includes(u.id);
          return (
            <div className="cw-assignment" key={u.id}>
              <label className="cw-choice">
                <input
                  type="checkbox"
                  checked={assigned}
                  disabled={assigned && requested.includes(u.id)}
                  onChange={(e) => toggle(u.id, e.target.checked)}
                />
                {u.name} · {u.email}
              </label>
              {assigned && (
                <div className="cw-scope">
                  {suggestions.length > 0 && (
                    <label>
                      Team handoff
                      <select
                        aria-label={`Team handoff for ${u.name}`}
                        value={
                          suggestions.includes(scopes[u.id]) ? scopes[u.id] : ""
                        }
                        onChange={(event) =>
                          edit({
                            ...draft,
                            reviewScopes: {
                              ...scopes,
                              [u.id]: event.target.value,
                            },
                          })
                        }
                      >
                        <option value="" disabled>
                          {scopes[u.id]?.trim()
                            ? "Custom task below"
                            : "Choose a task or enter your own below"}
                        </option>
                        {suggestions.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  <textarea
                    rows={suggestions.length ? 3 : 1}
                    value={scopes[u.id] ?? ""}
                    maxLength={500}
                    aria-label={`Review focus for ${u.name}`}
                    placeholder="What should they verify? (optional)"
                    onChange={(e) =>
                      edit({
                        ...draft,
                        reviewScopes: { ...scopes, [u.id]: e.target.value },
                      })
                    }
                  />
                </div>
              )}
            </div>
          );
        })}
      {users.length === 1 && (
        <p>Add a team member in Settings before submitting for review.</p>
      )}
      {requested.length > 0 && (
        <p>
          Reviewers who requested changes remain assigned until they approve.
        </p>
      )}
    </Section>
  );
}

export function ReviewEvidence({
  change,
  draft,
}: {
  change: Change;
  draft: ChangeContent;
}) {
  return (
    <>
      <p className="cw-caption">
        Targets are compared with entered numbers. Verify the source,
        configuration and limitations before approving.
      </p>
      {draft.requirements.length > 0 && (
        <div
          className="cw-table"
          tabIndex={0}
          role="region"
          aria-label="Verification by requirement"
        >
          <table>
            <thead>
              <tr>
                <th scope="col">Requirement and target</th>
                <th scope="col">Evidence and margin</th>
              </tr>
            </thead>
            <tbody>
              {draft.requirements.map((r, i) => {
                const evidence = draft.evidence.filter(
                  (e) => e.requirementId === r.id,
                );
                return (
                  <tr key={r.id}>
                    <th scope="row">
                      {i + 1}. {r.statement}
                      <small>
                        {r.operator}{" "}
                        {Number.isFinite(r.target) ? r.target : "…"} {r.unit}
                      </small>
                      {r.verification === "unselected" ? (
                        <small>Verification method pending</small>
                      ) : (
                        <small>
                          {r.verification && r.verification !== "any"
                            ? `Requires ${r.verification}`
                            : "Any quantitative method accepted"}
                        </small>
                      )}
                      <small>{r.conditions}</small>
                    </th>
                    <td>
                      {!evidence.length && "No evidence"}
                      {evidence.map((e) => {
                        const result = assessEvidence(r, e);
                        const file = [
                          ...(change.reports ?? []),
                          ...(change.proposal?.sources ?? []),
                        ].find((s) => s.id === e.sourceId);
                        return (
                          <div key={e.id} className="cw-result">
                            <strong
                              className={
                                result.status === "passed"
                                  ? "cw-pass"
                                  : result.status === "reference" ||
                                      result.status === "supporting"
                                    ? "cw-caption"
                                    : "cw-fail"
                              }
                            >
                              {result.label}
                            </strong>
                            <div>
                              {e.kind}
                              {e.result !== null &&
                                Number.isFinite(e.result) &&
                                ` · ${e.result} ${e.unit ?? r.unit}`}
                              {result.margin !== undefined &&
                                Number.isFinite(result.margin) &&
                                ` · margin ${Number(result.margin.toPrecision(5))} ${r.unit}`}
                            </div>
                            {e.configuration && <div>{e.configuration}</div>}
                            <div>{e.source}</div>
                            {e.csvCell ? (
                              <small>
                                CSV data row {e.csvCell.row} ·{" "}
                                {e.csvCell.column}
                              </small>
                            ) : (
                              e.kind !== "reference" && (
                                <small>Manually entered result</small>
                              )
                            )}
                            {file && (
                              <a
                                href={sourceUrl(change, file.id)}
                                download={file.name}
                              >
                                {file.name} · {file.sha256?.slice(0, 12)}
                              </a>
                            )}
                            {file && e.csvCell && (
                              <CsvInspection
                                change={change}
                                evidence={e}
                                url={sourceUrl(change, file.id)}
                              />
                            )}
                            <small>
                              <b>Method</b> · {e.method}
                            </small>
                            <small>
                              <b>Limitations</b> · {e.limitations}
                            </small>
                          </div>
                        );
                      })}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

export function ReviewHistory({
  change,
  editable,
  response,
  onResponse,
  disposition,
  onDisposition,
}: {
  change: Change;
  editable: boolean;
  response: string;
  onResponse: (value: string) => void;
  disposition: string;
  onDisposition: (value: string) => void;
}) {
  return (
    <>
      {change.previousRounds?.map((round, i) => (
        <details
          key={i}
          className="cw-round"
          open={round.reviews.some((r) => r.decision === "request changes")}
        >
          <summary>
            Previous review {i + 1} · Baseline {round.baseline}
          </summary>
          {round.reviews.map((review) => (
            <p key={review.userId}>
              <strong>
                {review.name} · {review.decision}
              </strong>{" "}
              · v{review.version} · {new Date(review.at).toLocaleString()}
              {review.scope && (
                <>
                  <br />
                  Review focus · {review.scope}
                </>
              )}
              <br />
              {review.note}
            </p>
          ))}
          {round.response && (
            <p>
              <strong>Author response</strong> · v{round.response.version} ·{" "}
              {new Date(round.response.at).toLocaleString()}
              <br />
              {round.response.note}
            </p>
          )}
        </details>
      ))}
      {needsResponse(change) && editable && (
        <Input
          label="Response to the previous review (sent on resubmission)"
          value={response}
          onChange={onResponse}
          multiline
        />
      )}
      {change.supersededFailures?.map(
        ({ requirement, evidence, baseline, version, disposition }, i) => (
          <details
            key={`${version}-${i}`}
            className="cw-round"
            open={!disposition}
          >
            <summary>
              Previous failure · {requirement.statement} · {evidence.result}{" "}
              {evidence.unit ?? requirement.unit} · v{version}
            </summary>
            <p>
              Baseline {baseline} · Target {requirement.operator}{" "}
              {requirement.target} {requirement.unit} · {requirement.conditions}
            </p>
            <p>
              {evidence.kind} · {evidence.configuration} · {evidence.source}
              {evidence.csvCell &&
                ` · CSV data row ${evidence.csvCell.row} · ${evidence.csvCell.column}`}
              {evidence.sourceId && (
                <>
                  {" "}
                  ·{" "}
                  <a href={sourceUrl(change, evidence.sourceId)}>
                    Download original
                  </a>
                </>
              )}
            </p>
            <p>
              {evidence.method} · {evidence.limitations}
            </p>
            {evidence.sourceId && evidence.csvCell && (
              <CsvInspection
                change={change}
                evidence={evidence}
                url={sourceUrl(change, evidence.sourceId)}
              />
            )}
            {disposition && (
              <p>
                <strong>Author disposition</strong> · v{disposition.version} ·{" "}
                {new Date(disposition.at).toLocaleString()}
                <br />
                {disposition.note}
              </p>
            )}
          </details>
        ),
      )}
      {needsDisposition(change) && editable && (
        <Input
          label="What caused the failed results and what changed for the retest?"
          value={disposition}
          onChange={onDisposition}
          multiline
        />
      )}
    </>
  );
}

export function awaitingReview(change: Change, userId: string) {
  return (
    change.status === "in review" &&
    change.content.reviewerIds.includes(userId) &&
    !change.reviews.some((r) => r.userId === userId)
  );
}

export function sameReviewRound(
  change: Change,
  userId: string,
  submittedVersion?: number,
) {
  return (
    submittedVersion !== undefined &&
    change.submittedVersion === submittedVersion &&
    awaitingReview(change, userId)
  );
}

export function nextAction(change: Change, userId: string, users: User[]) {
  if (change.status === "saved") return `Revision ${change.revision}`;
  if (change.status === "changes requested")
    return change.authorId === userId ? "Respond to review" : "With author";
  if (change.status === "draft")
    return change.authorId === userId ? "Your draft" : "Draft";
  if (awaitingReview(change, userId)) return "Your review";
  const remaining = change.content.reviewerIds.filter(
    (id) =>
      !change.reviews.some((r) => r.userId === id && r.decision === "approve"),
  );
  if (!remaining.length)
    return change.authorId === userId ? "Ready to save" : "Approved";
  if (remaining.length === 1)
    return `Waiting for ${users.find((u) => u.id === remaining[0])?.name ?? "reviewer"}`;
  return `${remaining.length} reviews pending`;
}

export function initialChange(changes: Change[], id: string, userId: string) {
  if (id) return changes.find((c) => c.id === id);
  return (
    changes.find((c) => awaitingReview(c, userId)) ??
    changes.find(
      (c) => c.authorId === userId && c.status === "changes requested",
    ) ??
    changes[0]
  );
}
