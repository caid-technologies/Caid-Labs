"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { requestedGraph } from "../graph-navigation";
import { originalPlanContext } from "../team-workflows/plan";
import { ANALYSIS_LIMITS } from "@/workspace/src/analysis-limits";
import { Dialog } from "@/workspace/src/components/Dialog";
import { PartsEditor } from "@/workspace/src/components/WorkflowEditor";
import { emptyWorkflow } from "@/workspace/src/workflow";
import {
  identityClient,
  shareIdentitySession,
} from "@/workspace/src/identity-client";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { importFile } from "../inputs";
import { serializeSources } from "../analysis-client";
import { PRODUCT_ID_PATTERN } from "../product-types";
import {
  blockers,
  emptyContent,
  designChanged,
  openRequests,
  parseContent,
  type Change,
  type ChangeContent,
  type Revision,
  type User,
} from "@/lib/changes/model";
import "./workspace.css";
import { RevisionExport } from "./RevisionExport";
import { Input, Section } from "./ui";
import {
  RequirementFields,
  AlternativeFields,
  EvidenceFields,
  sourceUrl,
} from "./design-fields";
import {
  awaitingReview,
  AssignReviewers,
  initialChange,
  nextAction,
  sameReviewRound,
  ReviewEvidence,
  ReviewHistory,
} from "./review";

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
  const [viewRound, setViewRound] = useState<number>();
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [newChange, setNewChange] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [tab, setTab] = useState("proposal");
  const [reviewNote, setReviewNote] = useState("");
  const [response, setResponse] = useState("");
  const [disposition, setDisposition] = useState("");
  const [assignedOnly, setAssignedOnly] = useState(false);
  const [search, setSearch] = useState("");
  const pending = dirty || !!reviewNote || !!response || !!disposition;
  const mainRef = useRef<HTMLDivElement>(null);
  const loadSequence = useRef(0);
  const editorLocation = useRef<{ url: string; state: unknown } | null>(null);
  useEffect(() => {
    editorLocation.current = pending
      ? { url: location.href, state: history.state }
      : null;
    onDirtyChange?.(pending);
    return () => onDirtyChange?.(false);
  }, [pending, onDirtyChange]);
  const change = snapshot?.changes?.find((c) => c.id === selected);
  const user = snapshot?.user;
  const router = useRouter();
  const graph = requestedGraph(useSearchParams());
  const graphTarget = graph?.href;
  const loginHref =
    graph?.login ??
    (selected
      ? `/auth/login?change=${encodeURIComponent(selected)}`
      : "/auth/login");
  useEffect(() => {
    if (user && graphTarget) router.replace(graphTarget);
  }, [user, graphTarget, router]);
  const editable =
    newChange ||
    (!!change && user?.id === change.authorId && change.status !== "saved");
  const selectedRequests = change ? openRequests(change) : [];
  const resetPending =
    !!change?.content.evidence.length && designChanged(change.content, draft);
  const staleEditor = !!change && change.version !== viewVersion;
  const assigned =
    snapshot?.changes?.filter((c) => user && awaitingReview(c, user.id)) ?? [];
  const visibleChanges = (
    assignedOnly ? assigned : (snapshot?.changes ?? [])
  ).filter((c) =>
    `${c.product} ${c.content.title}`
      .toLowerCase()
      .includes(search.trim().toLowerCase()),
  );
  const show = useCallback((c?: Change, newRequest = false) => {
    setViewVersion(c?.version || 0);
    setViewRound(c?.submittedVersion);
    setSelected(c?.id || "");
    setDraft(c?.content || emptyContent());
    setProduct(c?.product || "");
    setNewChange(newRequest);
    setTab(c && c.status !== "draft" ? "review" : "proposal");
    setReviewNote("");
    setResponse("");
    setDisposition("");
    setDirty(false);
    setNotice("");
    mainRef.current?.scrollTo(0, 0);
  }, []);

  const reload = useCallback(async (id = "") => {
    const sequence = ++loadSequence.current;
    const res = await fetch(
      `/api/changes${id ? `?id=${encodeURIComponent(id)}` : ""}`,
      { cache: "no-store" },
    );
    const data = (await res.json()) as Snapshot & { error?: string };
    if (!res.ok) throw new Error(data.error || "Workspace request failed.");
    if (sequence === loadSequence.current) setSnapshot(data);
    return data as Snapshot;
  }, []);
  useEffect(() => {
    let active = true;
    async function load() {
      if (location.pathname !== "/changes") return;
      const id = new URLSearchParams(location.search).get("id") || "";
      try {
        const request = reload(id);
        const sequence = loadSequence.current;
        const data = await request;
        if (!active || sequence !== loadSequence.current) return;
        const found = initialChange(
          data.changes ?? [],
          id,
          data.user?.id ?? "",
        );
        show(found);
        if (!found && id) setSelected(id);
        setError(
          !found && id && data.user ? "This change could not be found." : "",
        );
        if (found && !id) await reload(found.id);
      } catch (e) {
        if (active) setError((e as Error).message);
      }
    }
    // Decide whether to leave *before* starting any request for the prior URL.
    // Two independent popstate listeners could apply a late response after Cancel.
    const navigate = (event: PopStateEvent) => {
      const previous = editorLocation.current;
      if (
        previous &&
        !window.confirm("Discard unsaved edits and leave this change?")
      ) {
        event.stopImmediatePropagation();
        ++loadSequence.current;
        history.pushState(previous.state, "", previous.url);
        return;
      }
      void load();
    };
    void load();
    window.addEventListener("popstate", navigate, true);
    return () => {
      active = false;
      window.removeEventListener("popstate", navigate, true);
    };
  }, [reload, show]);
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
                    const found = initialChange(
                      data.changes ?? [],
                      selected,
                      data.user.id,
                    );
                    if (found) show(found);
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
  }, [identityUrl, identityKey, signedInUserId, selected, show]);
  useEffect(() => {
    if (!pending) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => {
      window.removeEventListener("beforeunload", warn);
    };
  }, [pending]);

  function choose(c?: Change) {
    if (pending && !window.confirm("Discard unsaved edits?")) return;
    show(c, !c);
    setError("");
    history.pushState(null, "", c ? `/changes?id=${c.id}` : "/changes");
    if (c) void reload(c.id).catch((e) => setError(e.message));
  }
  async function refreshEditor() {
    setBusy(true);
    try {
      const data = await reload(selected);
      const found = initialChange(
        data.changes ?? [],
        selected,
        data.user?.id ?? "",
      );
      if (selected && !found)
        throw new Error("This change could not be found.");
      const keepNote =
        reviewNote &&
        found &&
        sameReviewRound(found, data.user?.id ?? "", viewRound);
      if (
        pending &&
        !keepNote &&
        !window.confirm("Replace unsaved edits with the latest saved change?")
      )
        return;
      show(found);
      if (keepNote) {
        setReviewNote(reviewNote);
        setNotice(
          "Your note was preserved. Check the latest decisions and select your decision again.",
        );
      }
      setError("");
    } catch (error) {
      setError((error as Error).message);
    } finally {
      setBusy(false);
    }
  }
  function edit(next: ChangeContent) {
    setDraft(next);
    setDirty(true);
    setError("");
    setNotice("");
  }
  async function saveDraft() {
    try {
      if (newChange && !PRODUCT_ID_PATTERN.test(product)) {
        setTab("proposal");
        throw new Error(
          "Enter a product ID of up to 80 letters, numbers, dashes or underscores.",
        );
      }
      if (!draft.title.trim() || !draft.request.trim()) {
        setTab("proposal");
        throw new Error("Enter a change title and the requested outcome.");
      }
      if (
        draft.requirements.some(
          (r) =>
            !r.statement.trim() ||
            !Number.isFinite(r.target) ||
            !r.unit.trim() ||
            !r.conditions.trim(),
        )
      ) {
        setTab("design");
        throw new Error(
          "Complete the requirement, target, unit and operating conditions for each requirement.",
        );
      }
      if (
        draft.alternatives.some(
          (a) =>
            !a.title.trim() ||
            !a.approach.trim() ||
            !a.tradeoffs.trim() ||
            a.artifacts.some(
              (item) =>
                !item.id.trim() || !item.before.trim() || !item.after.trim(),
            ),
        )
      ) {
        setTab("design");
        throw new Error(
          "Complete each alternative and all artifact fields before saving.",
        );
      }
      if (
        resetPending &&
        !window.confirm(
          "Saving this design clears active results, including unsaved evidence edits, and resets review. Saved failures and original files remain in history. Continue?",
        )
      )
        return;
      const content = resetPending ? { ...draft, evidence: [] } : draft;
      if (
        content.evidence.some(
          (e) =>
            !e.method.trim() ||
            !e.source.trim() ||
            !e.limitations.trim() ||
            (e.kind !== "reference" && !Number.isFinite(e.result)),
        )
      ) {
        setTab("evidence");
        throw new Error(
          "Complete the source, method and limitations. Enter a numeric result for each calculation, simulation or test.",
        );
      }
      await send(newChange ? "create" : "edit", {
        product,
        content: parseContent(content),
        baseline: snapshot?.heads?.[product] ?? 0,
      });
    } catch (e) {
      setError((e as Error).message);
    }
  }
  async function attachReport(file: File) {
    setBusy(true);
    setError("");
    try {
      const source = await importFile(file);
      if (source.status === "error")
        throw new Error(source.error || "Unreadable report.");
      const [upload] = await serializeSources([source]);
      await send("report", { file: upload });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function send(action: string, payload: Record<string, unknown> = {}) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const res = await fetch(
        action === "report" ? "/api/changes/reports" : "/api/changes",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action,
            id: change?.id,
            version: viewVersion,
            ...payload,
          }),
        },
      );
      const data = (await res.json()) as { error?: string; change?: Change };
      if (!res.ok) {
        if (res.status === 409 && selected) await reload(selected);
        throw new Error(data.error || "Workspace request failed.");
      }
      const c = data.change as Change | undefined;
      if (c) {
        setViewVersion(c.version);
        setViewRound(c.submittedVersion);
        setSelected(c.id);
        setDraft(c.content);
        setProduct(c.product);
        setDirty(false);
        setNewChange(false);
        if (action === "review") setReviewNote("");
        if (action === "submit") {
          setResponse("");
          setDisposition("");
        }
        history.replaceState(null, "", `/changes?id=${c.id}`);
      }
      if (action === "logout") {
        if (identityUrl && identityKey) {
          const client = await identityClient(identityUrl, identityKey);
          await client.auth.signOut({
            scope: "local",
          });
        }
        show();
        setSearch("");
        setAssignedOnly(false);
        history.replaceState(null, "", "/changes");
        setSettingsOpen(false);
      }
      const refreshed = await reload(c?.id || selected);
      if (
        (action === "login" || action === "setup") &&
        refreshed.user &&
        !graphTarget
      ) {
        const found = initialChange(
          refreshed.changes ?? [],
          selected,
          refreshed.user.id,
        );
        show(found);
        if (!found && selected) setError("This change could not be found.");
        if (found && !selected) await reload(found.id);
      }
      if ((action === "setup" || action === "login") && refreshed.user)
        setSettingsOpen(false);
      setNotice(
        action === "save"
          ? "Revision saved."
          : action === "edit"
            ? resetPending
              ? "Design saved. Add fresh evidence for this version."
              : "Draft saved."
            : action === "report"
              ? "Report preserved. Link it to a result under Linked original."
              : action === "setup"
                ? refreshed.user
                  ? "Workspace initialized."
                  : "Workspace initialized. Sign in with your new account."
                : action === "login" || action === "logout"
                  ? ""
                  : action === "addUser"
                    ? `${payload.name} added to the team.`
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
  const reviewDraft = resetPending ? { ...draft, evidence: [] } : draft;
  const issues = change
    ? blockers({ ...change, content: reviewDraft }, response, disposition)
    : [];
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

  if (user && graphTarget)
    return (
      <main className="cw">
        <p role="status">Opening the requested graph…</p>
      </main>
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
              <button disabled={busy} onClick={() => choose()}>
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
              onClick={() =>
                void (user
                  ? refreshEditor()
                  : reload(selected)
                      .then(() => setError(""))
                      .catch((e) => setError(e.message)))
              }
            >
              {user ? "Reload change" : "Check sign-in status"}
            </button>
            {!user && <Link href={loginHref}>Login</Link>}
            {user && selected && pending && (
              <span>Your unsaved text is still in the editor.</span>
            )}
          </div>
        )}
        {notice && !settingsOpen && (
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
                : snapshot.needsSetup
                  ? "Set up your workspace"
                  : graphTarget
                    ? "Open the requested product graph"
                    : "Review your changes"}
            </h2>
            <p>
              {snapshot.verifiedEmail
                ? `Signed in as ${snapshot.verifiedEmail}. Finish setup in workspace settings.`
                : snapshot.needsSetup
                  ? "Create the first owner account with the setup token, then add your team."
                  : graphTarget
                    ? "Sign in to return to the product and revision you opened."
                    : "Sign in to review proposals and save product revisions."}
            </p>
            {snapshot?.identity?.mode === "supabase" &&
            !snapshot.verifiedEmail ? (
              <>
                <Link className="cw-primary cw-action" href={loginHref}>
                  Sign in
                </Link>
                <Link href="/auth/sign-up">Create an account</Link>
              </>
            ) : (
              <button
                className="cw-primary"
                onClick={() => setSettingsOpen(true)}
              >
                {snapshot.verifiedEmail
                  ? "Open settings"
                  : snapshot.needsSetup
                    ? "Set up workspace"
                    : "Sign in"}
              </button>
            )}
          </section>
        )}
        {user && (
          <div className="cw-layout">
            <aside className="cw-sidebar">
              <div className="cw-queue">
                <h2>Changes</h2>
                <input
                  type="search"
                  aria-label="Search changes by title or product"
                  placeholder="Search changes"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
                <button
                  aria-pressed={assignedOnly}
                  onClick={() => setAssignedOnly(!assignedOnly)}
                >
                  Awaiting me ({assigned.length})
                </button>
              </div>
              {!snapshot?.changes?.length && (
                <p>Shared proposals appear here.</p>
              )}
              {!!snapshot?.changes?.length && !visibleChanges.length && (
                <p role="status">No matching changes.</p>
              )}
              {visibleChanges.map((c) => (
                <button
                  className={selected === c.id ? "cw-selected" : ""}
                  aria-current={selected === c.id ? "true" : undefined}
                  key={c.id}
                  onClick={() => choose(c)}
                  disabled={busy}
                >
                  <strong>{c.content.title}</strong>
                  <span>
                    {c.product} · {c.status}
                  </span>
                  <small
                    className={
                      awaitingReview(c, user.id) ? "cw-due" : undefined
                    }
                  >
                    {c.status !== "saved" &&
                    c.baseline !== snapshot?.heads?.[c.product]
                      ? "New baseline available"
                      : nextAction(c, user.id, snapshot?.users ?? [])}
                  </small>
                </button>
              ))}
            </aside>
            <div className="cw-main" ref={mainRef}>
              {!change && !newChange ? (
                <section className="cw-empty">
                  <h2>
                    {snapshot?.changes?.length
                      ? "Select a change"
                      : "No changes yet"}
                  </h2>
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
                    {change?.proposal?.teamPlan && (
                      <span>
                        {change.proposal.teamPlan.example && "Example · "}
                        {change.proposal.teamPlan.sector} /{" "}
                        {change.proposal.teamPlan.subcategory}
                      </span>
                    )}
                    <span>
                      {product || "New product"} ·{" "}
                      {revision
                        ? `Revision ${revision.number}`
                        : `Baseline ${change?.baseline ?? snapshot?.heads?.[product] ?? 0}`}
                    </span>
                    {change && (
                      <>
                        <span>
                          By{" "}
                          {
                            snapshot?.users?.find(
                              (u) => u.id === change.authorId,
                            )?.name
                          }
                        </span>
                        <span>
                          {nextAction(change, user.id, snapshot?.users ?? [])}
                        </span>
                        <button
                          disabled={busy}
                          onClick={() => void refreshEditor()}
                        >
                          Refresh
                        </button>
                      </>
                    )}
                    {revision && (
                      <Link
                        href={`/graph?product=${encodeURIComponent(product)}&revision=${revision.number}`}
                      >
                        View saved graph
                      </Link>
                    )}
                  </div>
                  {staleEditor && !error && (
                    <p className="cw-alert" role="alert">
                      This record changed elsewhere. Reload the selected change
                      before taking another action. Unsaved edits have been
                      preserved.{" "}
                      <button
                        onClick={() => void refreshEditor()}
                        disabled={busy}
                      >
                        Reload change
                      </button>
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
                        onClick={() => {
                          setTab(id);
                          mainRef.current?.scrollTo(0, 0);
                        }}
                      >
                        {label}
                      </button>
                    ))}
                  </nav>
                  {stale && (
                    <div className="cw-alert">
                      A newer revision exists. Compare the{" "}
                      <Link
                        href={`/graph?product=${encodeURIComponent(product)}`}
                        target="_blank"
                      >
                        latest graph
                      </Link>{" "}
                      and verify the change again.
                      {editable && (
                        <button
                          disabled={busy || pending || staleEditor}
                          onClick={() => {
                            if (
                              window.confirm(
                                "Rebase on the latest graph and clear current verification and approvals?",
                              )
                            )
                              void send("rebase");
                          }}
                        >
                          Rebase and clear evidence / reviews
                        </button>
                      )}
                    </div>
                  )}
                  {resetPending && (
                    <p className="cw-alert" role="status">
                      The design changed. Saving clears current results and
                      approvals. Save the design first, then add new evidence.
                    </p>
                  )}
                  {change?.proposal && (
                    <details className="cw-section" hidden={tab !== "proposal"} open={!!change.proposal.teamPlan}>
                      <summary>Sources and original proposal</summary>
                      <p>{change.proposal.generation}</p>
                      {originalPlanContext(change.proposal).map((line) => <p key={line}>{line}</p>)}
                      <ul>
                        {change.proposal.sources.map((source) => (
                          <li key={source.id}>
                            <a
                              href={`/api/sources?change=${change.id}&source=${encodeURIComponent(source.id)}`}
                              download={source.name}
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
                          {o.sourceId && (
                            <p>
                              <a
                                href={sourceUrl(change, o.sourceId)}
                                download={
                                  change.proposal?.sources.find(
                                    (s) => s.id === o.sourceId,
                                  )?.name
                                }
                              >
                                {
                                  change.proposal?.sources.find(
                                    (s) => s.id === o.sourceId,
                                  )?.name
                                }
                              </a>
                            </p>
                          )}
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
                            maxLength={80}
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
                              sharedChange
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
                      <EvidenceFields
                        draft={draft}
                        edit={edit}
                        change={change}
                        resetPending={resetPending}
                        onUpload={editable ? attachReport : undefined}
                        canAttach={
                          change?.status === "draft" &&
                          !busy &&
                          !pending &&
                          !stale &&
                          !staleEditor
                        }
                      />
                    </fieldset>
                    <fieldset
                      disabled={!editable || busy}
                      hidden={tab !== "review"}
                    >
                      {editable && (
                        <AssignReviewers
                          draft={draft}
                          tasks={
                            change?.proposal?.teamPlan
                              ? change.proposal.nextSteps.map((s) => s.text)
                              : undefined
                          }
                          edit={edit}
                          users={snapshot?.users ?? []}
                          authorId={change?.authorId ?? user.id}
                          requested={selectedRequests.map((r) => r.userId)}
                        />
                      )}
                    </fieldset>
                  </div>
                  {editable && (
                    <div className="cw-savebar">
                      <span>
                        {newChange
                          ? "New request"
                          : dirty
                            ? "Unsaved edits"
                            : "Draft saved"}
                      </span>
                      <button
                        className="cw-primary"
                        disabled={busy || staleEditor || (!newChange && !dirty)}
                        onClick={() => void saveDraft()}
                      >
                        {newChange ? "Save request" : "Save draft"}
                      </button>
                    </div>
                  )}
                  {change && (
                    <div hidden={tab !== "review"}>
                      <Section
                        number="6"
                        title={
                          revision
                            ? `Saved revision ${revision.number}`
                            : "Verification and review"
                        }
                      >
                        {awaitingReview(change, user.id) &&
                          draft.reviewScopes?.[user.id] && (
                            <p className="cw-focus">
                              <strong>Your review focus</strong>
                              <br />
                              {draft.reviewScopes[user.id]}
                            </p>
                          )}
                        <ReviewHistory
                          change={change}
                          editable={editable && !busy}
                          response={response}
                          onResponse={setResponse}
                          disposition={disposition}
                          onDisposition={setDisposition}
                        />
                        <ReviewEvidence change={change} draft={reviewDraft} />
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
                        {!!issues.length && change.status !== "saved" && (
                          <div className="cw-blockers">
                            <h3>Before review</h3>
                            <ul>
                              {issues.map((issue, i) => (
                                <li key={i}>{issue}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                        {editable && change.status === "draft" && (
                          <button
                            className="cw-primary"
                            disabled={
                              busy ||
                              dirty ||
                              !!issues.length ||
                              stale ||
                              staleEditor
                            }
                            onClick={() =>
                              void send("submit", { response, disposition })
                            }
                          >
                            Submit for review
                          </button>
                        )}
                        <h3>
                          Review decisions ·{" "}
                          {
                            change.reviews.filter(
                              (r) => r.decision === "approve",
                            ).length
                          }{" "}
                          of {draft.reviewerIds.length} approved
                        </h3>
                        {draft.reviewerIds.map((id) => {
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
                                ·{" "}
                                {review?.decision ||
                                  (change.status === "draft"
                                    ? "Assigned"
                                    : "Pending")}
                              </strong>
                              {draft.reviewScopes?.[id] && (
                                <p className="cw-caption">
                                  {draft.reviewScopes[id]}
                                </p>
                              )}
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
                        {reviewNote && !awaitingReview(change, user.id) && (
                          <label className="cw-field">
                            The review round has ended. Copy your unsent note
                            before reloading.
                            <textarea readOnly value={reviewNote} />
                          </label>
                        )}
                        {awaitingReview(change, user.id) && (
                          <form
                            key={`${change.id}:${viewVersion}`}
                            className="cw-review-form"
                            onSubmit={(e) => {
                              e.preventDefault();
                              void send("review", {
                                decision: field(e, "decision"),
                                note: reviewNote,
                              });
                            }}
                          >
                            <label>
                              Decision
                              <select
                                name="decision"
                                defaultValue=""
                                required
                                disabled={busy || staleEditor}
                              >
                                <option value="" disabled>
                                  Choose a decision
                                </option>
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
                                disabled={busy}
                                value={reviewNote}
                                onChange={(e) => setReviewNote(e.target.value)}
                                maxLength={4000}
                              />
                            </label>
                            <button
                              className="cw-primary"
                              disabled={
                                busy ||
                                stale ||
                                staleEditor ||
                                !reviewNote.trim()
                              }
                            >
                              Record my review
                            </button>
                          </form>
                        )}
                        {editable && change.status === "in review" && (
                          <button
                            className="cw-primary"
                            disabled={
                              busy || pending || staleEditor || !canSave
                            }
                            onClick={() => void send("save")}
                          >
                            Save reviewed revision
                          </button>
                        )}
                        {revision && (
                          <RevisionExport
                            key={revision.changeId}
                            revision={revision}
                          />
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
                  disabled={busy || pending}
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
                      <Link href={loginHref}>Login</Link> or{" "}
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
                <h3>Team members ({snapshot?.users?.length ?? 0})</h3>
                {notice.endsWith("added to the team.") && (
                  <p role="status">{notice}</p>
                )}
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
