"use client";

import Link from "next/link";
import { ANALYSIS_LIMITS } from "@/workspace/src/analysis-limits";
import { Dialog } from "@/workspace/src/components/Dialog";
import { PartsEditor } from "@/workspace/src/components/WorkflowEditor";
import { emptyWorkflow } from "@/workspace/src/workflow";
import {
  identityClient,
  shareIdentitySession,
} from "@/workspace/src/identity-client";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  blockers,
  emptyContent,
  evidencePasses,
  type Change,
  type ChangeContent,
  type Revision,
  type User,
} from "@/lib/changes/model";
import "./workspace.css";
import { Input, Section } from "./ui";
import {
  RequirementFields,
  AlternativeFields,
  EvidenceFields,
} from "./design-fields";

type Snapshot = {
  identity?: {
    mode: "local" | "supabase";
    url?: string;
    publishableKey?: string;
  };
  user: User | null;
  verifiedEmail?: string;
  needsSetup?: boolean;
  users?: User[];
  changes?: Change[];
  heads?: Record<string, number>;
  revisions?: Revision[];
  events?: { actor: string; action: string; at: string; version: number }[];
};
const field = (event: FormEvent<HTMLFormElement>, name: string) =>
  String(new FormData(event.currentTarget).get(name) || "");
export default function Changes({
  onDirtyChange,
  onStartObjective,
}: {
  onDirtyChange?: (dirty: boolean) => void;
  onStartObjective: () => void;
}) {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [selected, setSelected] = useState("");
  const [draft, setDraft] = useState<ChangeContent>(emptyContent);
  const [product, setProduct] = useState("");
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [viewVersion, setViewVersion] = useState(0);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [newChange, setNewChange] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [tab, setTab] = useState("proposal");
  useEffect(() => {
    onDirtyChange?.(dirty);
    return () => onDirtyChange?.(false);
  }, [dirty, onDirtyChange]);
  const change = snapshot?.changes?.find((c) => c.id === selected);
  const user = snapshot?.user;
  const editable =
    newChange ||
    (!!change && user?.id === change.authorId && change.status !== "saved");

  const reload = useCallback(async (id = "") => {
    const res = await fetch(
      `/api/changes${id ? `?id=${encodeURIComponent(id)}` : ""}`,
      { cache: "no-store" },
    );
    const data = (await res.json()) as Snapshot & { error?: string };
    if (!res.ok) throw new Error(data.error || "Workspace request failed.");
    setSnapshot(data);
    return data as Snapshot;
  }, []);
  useEffect(() => {
    async function load() {
      const id = new URLSearchParams(location.search).get("id") || "";
      try {
        const res = await fetch(
          `/api/changes${id ? `?id=${encodeURIComponent(id)}` : ""}`,
          { cache: "no-store" },
        );
        const data = (await res.json()) as Snapshot & { error?: string };
        if (!res.ok) throw new Error(data.error || "Workspace request failed.");
        setSnapshot(data);
        const selectedId = id || data.changes?.[0]?.id || "";
        setSelected(selectedId);
        setNewChange(false);
        setDirty(false);
        const found = data.changes?.find((c) => c.id === selectedId);
        if (found) {
          setDraft(found.content);
          setProduct(found.product);
          setViewVersion(found.version);
          if (!id)
            void reload(found.id).catch((error) => setError(error.message));
        } else if (id && data.user) setError("This change could not be found.");
      } catch (e) {
        setError((e as Error).message);
      }
    }
    void load();
    window.addEventListener("popstate", load);
    return () => window.removeEventListener("popstate", load);
  }, [reload]);
  const signedInUserId = snapshot?.user?.id;
  const identityUrl = snapshot?.identity?.url;
  const identityKey = snapshot?.identity?.publishableKey;
  useEffect(() => {
    if (!identityUrl || !identityKey) return;
    let current = true;
    let unsubscribe: (() => void) | undefined;
    void identityClient(identityUrl, identityKey)
      .then((client) => {
        const subscription = client.auth.onAuthStateChange(
          (_event, session) => {
            if (!session?.access_token) return;
            void shareIdentitySession(session)
              .then(async () => {
                const fresh = await fetch(
                  `/api/changes${selected ? `?id=${encodeURIComponent(selected)}` : ""}`,
                  { cache: "no-store" },
                );
                const data = await fresh.json();
                if (!fresh.ok) throw new Error(data.error);
                if (current) {
                  setSnapshot(data);
                  if (!signedInUserId && (data.user || data.verifiedEmail))
                    setError("");
                  if (!signedInUserId && data.user) {
                    const found = data.changes?.find(
                      (change: Change) => change.id === selected,
                    );
                    if (found) {
                      setDraft(found.content);
                      setProduct(found.product);
                      setViewVersion(found.version);
                    }
                  }
                }
              })
              .catch((error) => {
                if (current) setError(error.message);
              });
          },
        );
        unsubscribe = () => subscription.data.subscription.unsubscribe();
        if (!current) unsubscribe();
      })
      .catch((error) => {
        if (current) setError(error.message);
      });
    return () => {
      current = false;
      unsubscribe?.();
    };
  }, [identityUrl, identityKey, signedInUserId, selected]);
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (dirty) event.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function choose(c?: Change) {
    if (dirty && !window.confirm("Discard unsaved edits?")) return;
    setViewVersion(c?.version || 0);
    setSelected(c?.id || "");
    setDraft(c?.content || emptyContent());
    setProduct(c?.product || "");
    setNewChange(!c);
    setTab("proposal");
    setDirty(false);
    setError("");
    setNotice("");
    history.pushState(null, "", c ? `/changes?id=${c.id}` : "/changes");
    if (c) void reload(c.id).catch((e) => setError(e.message));
  }
  function edit(next: ChangeContent) {
    setDraft(next);
    setDirty(true);
    setNotice("");
  }
  async function send(action: string, payload: Record<string, unknown> = {}) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const res = await fetch("/api/changes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          id: change?.id,
          version: viewVersion,
          ...payload,
        }),
      });
      const data = (await res.json()) as { error?: string; change?: Change };
      if (!res.ok) throw new Error(data.error || "Workspace request failed.");
      const c = data.change as Change | undefined;
      if (c) {
        setViewVersion(c.version);
        setSelected(c.id);
        setDraft(c.content);
        setProduct(c.product);
        setDirty(false);
        setNewChange(false);
        history.replaceState(null, "", `/changes?id=${c.id}`);
      }
      if (action === "logout") {
        if (identityUrl && identityKey) {
          const client = await identityClient(identityUrl, identityKey);
          await client.auth.signOut({
            scope: "local",
          });
        }
        setSelected("");
        setDraft(emptyContent());
        setDirty(false);
        setNewChange(false);
        setSettingsOpen(false);
      }
      const refreshed = await reload(c?.id || selected);
      if (action === "login") {
        const found = refreshed.changes?.find((x) => x.id === selected);
        if (found) {
          setDraft(found.content);
          setProduct(found.product);
          setViewVersion(found.version);
        }
      }
      if ((action === "setup" || action === "login") && refreshed.user)
        setSettingsOpen(false);
      setNotice(
        action === "save"
          ? "Revision saved."
          : action === "edit"
            ? "Draft saved. Review decisions reset; changed designs need fresh evidence."
            : action === "setup"
              ? "Workspace initialized."
              : action === "login" || action === "logout"
                ? ""
                : "Saved.",
      );
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  }
  const issues = change ? blockers({ ...change, content: draft }) : [];
  const stale =
    !!change &&
    change.baseline !== snapshot?.heads?.[change.product] &&
    change.status !== "saved";
  const option = draft.alternatives.find(
    (a) => a.id === draft.selectedAlternative,
  );
  const revision = snapshot?.revisions?.find((r) => r.changeId === selected);
  const canSave =
    change?.status === "in review" &&
    !issues.length &&
    !stale &&
    change.content.reviewerIds.every((id) =>
      change.reviews.some((r) => r.userId === id && r.decision === "approve"),
    );

  return (
    <main className="cw">
      <div className="cw-shell">
        <div className="cw-toolbar">
          <h1>
            {change?.content.title || (newChange ? "New change" : "Changes")}
          </h1>
          <div>
            {user && (
              <button disabled={busy || dirty} onClick={() => choose()}>
                New change
              </button>
            )}
            <button
              aria-label="Workspace settings"
              onClick={() => setSettingsOpen(true)}
            >
              Settings
            </button>
          </div>
        </div>
        {error && (
          <div className="cw-alert" role="alert">
            {error}
            <button
              disabled={busy}
              onClick={() => {
                void reload(selected)
                  .then(() => setError(""))
                  .catch((e) => setError(e.message));
              }}
            >
              {user ? "Reload latest records" : "Check sign-in status"}
            </button>
            {!user && <Link href="/auth/login">Login</Link>}
            {user && selected && (
              <span>
                Your editor text is preserved. Reload the selected change to
                replace it.
              </span>
            )}
          </div>
        )}
        {notice && (
          <p className="cw-notice" role="status">
            {notice}
          </p>
        )}
        {!snapshot && !error && <p role="status">Loading workspace…</p>}
        {snapshot && !user && (
          <section className="cw-access">
            <h2>
              {snapshot.verifiedEmail
                ? "Finish workspace setup"
                : "Review your changes"}
            </h2>
            <p>
              {snapshot.verifiedEmail
                ? `Signed in as ${snapshot.verifiedEmail}. Finish setup in workspace settings.`
                : "Sign in to review proposals and save product revisions."}
            </p>
            {snapshot?.identity?.mode === "supabase" &&
            !snapshot.verifiedEmail ? (
              <>
                <Link className="cw-primary cw-action" href="/auth/login">
                  Sign in
                </Link>
                <Link href="/auth/sign-up">Create an account</Link>
              </>
            ) : (
              <button
                className="cw-primary"
                onClick={() => setSettingsOpen(true)}
              >
                {snapshot.verifiedEmail ? "Open settings" : "Sign in"}
              </button>
            )}
          </section>
        )}
        {user && (
          <div className="cw-layout">
            <aside className="cw-sidebar">
              <h2>Changes</h2>
              {!snapshot?.changes?.length && (
                <p>Shared proposals appear here.</p>
              )}
              {snapshot?.changes?.map((c) => (
                <button
                  className={selected === c.id ? "cw-selected" : ""}
                  key={c.id}
                  onClick={() => choose(c)}
                  disabled={busy}
                >
                  <strong>{c.content.title}</strong>
                  <span>
                    {c.product} · {c.status}
                  </span>
                  <small>
                    Baseline {c.baseline}
                    {c.revision ? ` → Revision ${c.revision}` : ""}
                  </small>
                </button>
              ))}
            </aside>
            <div className="cw-main">
              {!change && !newChange ? (
                <section className="cw-empty">
                  <h2>No changes yet</h2>
                  <p>
                    Start with an objective, then open its proposal for review.
                  </p>
                  <button className="cw-primary" onClick={onStartObjective}>
                    New objective
                  </button>
                </section>
              ) : (
                <>
                  <div className="cw-context">
                    <span>{newChange ? "Draft" : change?.status}</span>
                    <span>
                      {product} ·{" "}
                      {revision
                        ? `Revision ${revision.number}`
                        : `Baseline ${change?.baseline ?? snapshot?.heads?.[product] ?? 0}`}
                    </span>
                  </div>
                  {change && change.version !== viewVersion && (
                    <p className="cw-alert">
                      This record changed elsewhere. Reload the selected change
                      before taking another action. Unsaved edits have been
                      preserved.
                    </p>
                  )}
                  <nav className="cw-tabs" aria-label="Change sections">
                    {[
                      ["proposal", "Proposal"],
                      ["design", "Design"],
                      ["evidence", "Evidence"],
                      ["review", "Review"],
                    ].map(([id, label]) => (
                      <button
                        key={id}
                        aria-pressed={tab === id}
                        onClick={() => setTab(id)}
                      >
                        {label}
                      </button>
                    ))}
                  </nav>
                  {stale && (
                    <div className="cw-alert">
                      A newer revision exists. Rebase this request and verify it
                      against the new baseline.
                      {editable && (
                        <button
                          disabled={busy || dirty}
                          onClick={() => void send("rebase")}
                        >
                          Rebase and clear evidence / reviews
                        </button>
                      )}
                    </div>
                  )}
                  {change?.proposal && (
                    <details className="cw-section" hidden={tab !== "proposal"}>
                      <summary>Sources and original proposal</summary>
                      <p>{change.proposal.generation}</p>
                      <ul>
                        {change.proposal.sources.map((source) => (
                          <li key={source.id}>
                            <a
                              href={`/api/sources?change=${change.id}&source=${encodeURIComponent(source.id)}`}
                            >
                              {source.name}
                            </a>{" "}
                            {source.note}
                          </li>
                        ))}
                      </ul>
                      {change.proposal.observations.map((o) => (
                        <blockquote key={o.id}>
                          {o.text}
                          {o.quote && <p>{o.quote}</p>}
                          {o.page && <small>Page {o.page}</small>}
                        </blockquote>
                      ))}
                      <ul>
                        {change.proposal.nextSteps.map((step) => (
                          <li key={step.id}>{step.text}</li>
                        ))}
                      </ul>
                    </details>
                  )}
                  <div key={`${selected}:${viewVersion}`} className="cw-editor">
                    <fieldset
                      disabled={!editable || busy}
                      hidden={tab !== "proposal"}
                    >
                      <Section number="1" title="Objective">
                        <Input
                          label="Change title"
                          value={draft.title}
                          onChange={(title) => edit({ ...draft, title })}
                        />
                        {newChange && (
                          <Input
                            label="Product ID"
                            value={product}
                            onChange={(v) => {
                              setProduct(v);
                              setDirty(true);
                            }}
                          />
                        )}
                        <Input
                          label="Requested outcome and scope"
                          maxLength={ANALYSIS_LIMITS.objectiveCharacters}
                          value={draft.request}
                          multiline
                          onChange={(request) => edit({ ...draft, request })}
                        />
                      </Section>
                    </fieldset>
                    <fieldset
                      disabled={!editable || busy}
                      hidden={tab !== "design"}
                    >
                      <RequirementFields draft={draft} edit={edit} />
                      <AlternativeFields draft={draft} edit={edit} />
                      {draft.graph && (
                        <Section number="graph" title="Parts and connections">
                          <div className="evidence-workspace">
                            <PartsEditor
                              value={{ ...emptyWorkflow(), ...draft.graph }}
                              onChange={(w) =>
                                edit({
                                  ...draft,
                                  graph: { items: w.items, links: w.links },
                                })
                              }
                            />
                            <PartsEditor
                              connections
                              value={{ ...emptyWorkflow(), ...draft.graph }}
                              onChange={(w) =>
                                edit({
                                  ...draft,
                                  graph: { items: w.items, links: w.links },
                                })
                              }
                            />
                          </div>
                        </Section>
                      )}
                    </fieldset>
                    <fieldset
                      disabled={!editable || busy}
                      hidden={tab !== "evidence"}
                    >
                      <EvidenceFields draft={draft} edit={edit} />
                    </fieldset>
                    <fieldset
                      disabled={!editable || busy}
                      hidden={tab !== "review"}
                    >
                      <Section number="5" title="Reviewers">
                        <p>
                          Assign people responsible for the affected
                          disciplines. The author cannot approve their own
                          change.
                        </p>
                        {snapshot?.users
                          ?.filter(
                            (u) => u.id !== (change?.authorId || user.id),
                          )
                          .map((u) => (
                            <label className="cw-choice" key={u.id}>
                              <input
                                type="checkbox"
                                checked={draft.reviewerIds.includes(u.id)}
                                onChange={(e) =>
                                  edit({
                                    ...draft,
                                    reviewerIds: e.target.checked
                                      ? [...draft.reviewerIds, u.id]
                                      : draft.reviewerIds.filter(
                                          (id) => id !== u.id,
                                        ),
                                  })
                                }
                              />
                              {u.name} · {u.email}
                            </label>
                          ))}
                        {snapshot?.users?.length === 1 && (
                          <p>
                            Add another team member before submitting for
                            review.
                          </p>
                        )}
                      </Section>
                    </fieldset>
                  </div>
                  {editable && (
                    <div className="cw-savebar">
                      <span>{dirty ? "Unsaved edits" : "Saved"}</span>
                      <button
                        className="cw-primary"
                        disabled={busy || (!newChange && !dirty)}
                        onClick={() =>
                          void send(newChange ? "create" : "edit", {
                            product,
                            content: draft,
                          })
                        }
                      >
                        {newChange ? "Save request" : "Save draft"}
                      </button>
                      {change && tab === "review" && (
                        <button
                          disabled={
                            busy ||
                            dirty ||
                            !!issues.length ||
                            stale ||
                            change.status === "in review"
                          }
                          onClick={() => void send("submit")}
                        >
                          Submit for review
                        </button>
                      )}
                    </div>
                  )}
                  {change && (
                    <div hidden={tab !== "review"}>
                      <Section
                        number="6"
                        title={
                          revision
                            ? `Saved revision ${revision.number}`
                            : "Review decisions"
                        }
                      >
                        <p className="cw-caption">
                          A passing number is a comparison against the entered
                          target, not independent proof. Review the source,
                          method, and uncertainty before approving.
                        </p>
                        <div className="cw-table">
                          <table>
                            <thead>
                              <tr>
                                <th>Requirement</th>
                                <th>Target</th>
                                <th>Evidence and margin</th>
                              </tr>
                            </thead>
                            <tbody>
                              {draft.requirements.map((r) => (
                                <tr key={r.id}>
                                  <th>
                                    {r.statement}
                                    <small>{r.conditions}</small>
                                  </th>
                                  <td>
                                    {r.operator} {r.target} {r.unit}
                                  </td>
                                  <td>
                                    {draft.evidence
                                      .filter((e) => e.requirementId === r.id)
                                      .map((e) => (
                                        <p key={e.id}>
                                          <strong
                                            className={
                                              evidencePasses(r, e)
                                                ? "cw-pass"
                                                : "cw-fail"
                                            }
                                          >
                                            {e.kind === "reference"
                                              ? "Reference only"
                                              : evidencePasses(r, e)
                                                ? "Meets entered target"
                                                : "Fails entered target"}
                                          </strong>
                                          <br />
                                          {e.result} {r.unit} · {e.kind}
                                          {e.kind !== "reference" &&
                                            ` · margin ${Number((r.operator === ">=" ? e.result - r.target : r.target - e.result).toPrecision(5))} ${r.unit}`}
                                          <br />
                                          <small>{e.source}</small>
                                        </p>
                                      ))}
                                    {!draft.evidence.some(
                                      (e) => e.requirementId === r.id,
                                    ) && "No evidence"}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                        {option && (
                          <div className="cw-tradeoff">
                            <strong>Selected: {option.title}</strong>
                            <p>{draft.selectionReason}</p>
                            <p>{option.tradeoffs}</p>
                            {option.artifacts.map((a) => (
                              <p key={a.id}>
                                <strong>{a.id}</strong>: {a.before} → {a.after}
                              </p>
                            ))}
                          </div>
                        )}
                        {!!issues.length && (
                          <div className="cw-blockers">
                            <h3>Before review</h3>
                            <ul>
                              {issues.map((issue) => (
                                <li key={issue}>{issue}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                        <h3>Review decisions</h3>
                        {change.content.reviewerIds.map((id) => {
                          const review = change.reviews.find(
                            (r) => r.userId === id,
                          );
                          return (
                            <article className="cw-card" key={id}>
                              <strong>
                                {
                                  snapshot?.users?.find((u) => u.id === id)
                                    ?.name
                                }{" "}
                                · {review?.decision || "Pending"}
                              </strong>
                              {review && (
                                <>
                                  <p>{review.note}</p>
                                  <small>
                                    {new Date(review.at).toLocaleString()} ·
                                    reviewed record version {review.version}
                                  </small>
                                </>
                              )}
                            </article>
                          );
                        })}
                        {change.status === "in review" &&
                          change.content.reviewerIds.includes(user.id) && (
                            <form
                              className="cw-review-form"
                              onSubmit={(e) => {
                                e.preventDefault();
                                void send("review", {
                                  decision: field(e, "decision"),
                                  note: field(e, "note"),
                                });
                              }}
                            >
                              <label>
                                Decision
                                <select name="decision">
                                  <option value="request changes">
                                    Request changes
                                  </option>
                                  <option value="approve">
                                    Approve this design revision
                                  </option>
                                </select>
                              </label>
                              <label>
                                Rationale, checked sources, and accepted
                                limitations
                                <textarea
                                  name="note"
                                  required
                                  maxLength={4000}
                                />
                              </label>
                              <button className="cw-primary" disabled={busy}>
                                Record my review
                              </button>
                            </form>
                          )}
                        {editable && (
                          <button
                            className="cw-primary"
                            disabled={busy || dirty || !canSave}
                            onClick={() => void send("save")}
                          >
                            Save reviewed revision
                          </button>
                        )}
                        {revision && (
                          <>
                            <p>
                              Immutable snapshot · saved{" "}
                              {new Date(revision.at).toLocaleString()}
                            </p>

                            <button
                              onClick={() => {
                                const url = URL.createObjectURL(
                                  new Blob(
                                    [JSON.stringify(revision, null, 2)],
                                    {
                                      type: "application/json",
                                    },
                                  ),
                                );
                                const link = document.createElement("a");
                                link.href = url;
                                link.download = `${product}-revision-${revision.number}.json`;
                                link.click();
                                URL.revokeObjectURL(url);
                              }}
                            >
                              Export revision and evidence
                            </button>
                          </>
                        )}
                        <details className="cw-history">
                          <summary>Activity history</summary>
                          {revision && (
                            <p className="cw-digest">
                              SHA-256: {revision.digest}
                            </p>
                          )}
                          {snapshot?.events?.map((event, i) => (
                            <p key={i}>
                              {
                                snapshot.users?.find(
                                  (u) => u.id === event.actor,
                                )?.name
                              }{" "}
                              · {event.action} · v{event.version} ·{" "}
                              {new Date(event.at).toLocaleString()}
                            </p>
                          ))}
                        </details>
                      </Section>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        )}
      </div>
      {settingsOpen && (
        <Dialog
          title="Workspace settings"
          onClose={() => setSettingsOpen(false)}
        >
          <div className="cw cw-settings">
            {error && (
              <p className="cw-alert" role="alert">
                {error}
              </p>
            )}
            {user && (
              <section>
                <h3>Account</h3>
                <p>
                  {user.name} · {user.email}
                </p>
                <button
                  disabled={busy || dirty}
                  onClick={() => void send("logout")}
                >
                  Sign out
                </button>
              </section>
            )}
            {snapshot && !user && (
              <section className="cw-auth">
                <h2>
                  {snapshot.needsSetup
                    ? "Set up your workspace"
                    : "Sign in to review changes"}
                </h2>
                <p>
                  {snapshot.needsSetup
                    ? snapshot?.identity?.mode === "supabase" &&
                      !snapshot.verifiedEmail
                      ? "Login or sign up first. Then use the operator's setup token to create the first owner account."
                      : "Use the operator's setup token to create the first owner account."
                    : "Your reviews are recorded against your signed-in account."}
                </p>
                {snapshot.verifiedEmail && (
                  <div>
                    <p role="status">
                      Email verified: {snapshot.verifiedEmail}
                    </p>
                    <button disabled={busy} onClick={() => void send("logout")}>
                      Use another email
                    </button>
                  </div>
                )}
                {snapshot?.identity?.mode === "supabase" &&
                  !snapshot.verifiedEmail && (
                    <p>
                      <Link href="/auth/login">Login</Link> or{" "}
                      <Link href="/auth/sign-up">Sign up</Link> to continue.
                    </p>
                  )}
                {(snapshot?.identity?.mode !== "supabase" ||
                  (snapshot.needsSetup && snapshot.verifiedEmail)) && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void send(snapshot.needsSetup ? "setup" : "login", {
                        name: field(e, "name"),
                        email: field(e, "email"),
                        password: field(e, "password"),
                        setupToken: field(e, "setupToken"),
                      });
                    }}
                  >
                    {snapshot.needsSetup && (
                      <>
                        <label>
                          Your name
                          <input
                            name="name"
                            required
                            maxLength={100}
                            autoComplete="name"
                          />
                        </label>
                        <label>
                          Setup token
                          <input
                            name="setupToken"
                            type="password"
                            required
                            autoComplete="off"
                          />
                        </label>
                      </>
                    )}
                    {snapshot?.identity?.mode !== "supabase" && (
                      <>
                        <label>
                          Email
                          <input
                            name="email"
                            type="email"
                            required
                            autoComplete="username"
                          />
                        </label>
                        <label>
                          Password
                          <input
                            name="password"
                            type="password"
                            required
                            minLength={snapshot.needsSetup ? 12 : undefined}
                            maxLength={200}
                            autoComplete={
                              snapshot.needsSetup
                                ? "new-password"
                                : "current-password"
                            }
                          />
                        </label>
                      </>
                    )}
                    <button className="cw-primary" disabled={busy}>
                      {busy
                        ? "Working…"
                        : snapshot.needsSetup
                          ? "Create owner account"
                          : "Sign in"}
                    </button>
                  </form>
                )}
              </section>
            )}
            {user?.role === "owner" && (
              <section className="cw-team">
                <h3>Team members</h3>
                <p>
                  {snapshot?.identity?.mode === "supabase"
                    ? "Add an allowed team email. That person signs in with their own managed identity."
                    : "Create an individual reviewer account. Deliver the password privately."}
                </p>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const form = e.currentTarget;
                    void send("addUser", {
                      name: field(e, "name"),
                      email: field(e, "email"),
                      password: field(e, "password"),
                    }).then((saved) => {
                      if (saved) form.reset();
                    });
                  }}
                >
                  <label>
                    Name
                    <input name="name" required />
                  </label>
                  <label>
                    Email
                    <input name="email" type="email" required />
                  </label>
                  {snapshot?.identity?.mode !== "supabase" && (
                    <label>
                      Initial password
                      <input
                        name="password"
                        type="password"
                        minLength={12}
                        maxLength={200}
                        required
                        autoComplete="new-password"
                      />
                    </label>
                  )}
                  <button disabled={busy}>Add member</button>
                </form>
              </section>
            )}
          </div>
        </Dialog>
      )}
    </main>
  );
}
