import { createHash } from "node:crypto";
import { normalizeInput } from "../../workspace/server/harness.mjs";
import { validateBrief, type Source } from "../../workspace/src/domain";
import { emptyWorkflow } from "../../workspace/src/workflow";
import {
  emptyContent,
  type ChangeContent,
  type User,
  type Revision,
} from "./model";
import { ChangeStore, WorkspaceError } from "./store";

/** Source bytes are re-parsed by the server. Client text and review labels carry no authority. */
export async function importProposal(
  store: ChangeStore,
  actor: User,
  product: string,
  value: unknown,
  files: unknown,
) {
  const brief = validateBrief(value);
  if (brief.product && brief.product.id !== product)
    throw new WorkspaceError(
      "Use the product associated with this proposal or start a new objective.",
    );
  const normalized = await normalizeInput({
    objective: brief.request,
    sources: files,
  });
  if (normalized.sources.length !== brief.sources.length)
    throw new WorkspaceError("Reattach all original sources before sharing.");
  brief.sources = brief.sources.map((source) => {
    const original = normalized.sources.find(
      (s: { id: string }) => s.id === source.id,
    );
    if (!original)
      throw new WorkspaceError(
        "Source manifest does not match original files.",
      );
    return {
      ...source,
      blob: undefined,
      name: original.name,
      kind: original.kind as Source["kind"],
      sha256: original.sha256,
      size: Buffer.from(original.data, "base64").length,
      text: original.text,
      pageTexts: original.pageTexts,
      pageCount: original.pageCount,
      mime: original.mime,
    };
  });
  validateBrief(brief);
  const clean = (text: string) => text.replace(/\s+/g, " ").trim();
  for (const observation of brief.observations) {
    if (!observation.quote) continue;
    const source = brief.sources.find((s) => s.id === observation.sourceId);
    if (source?.kind === "image") {
      observation.text = `Unverified OCR excerpt: ${observation.quote} — ${observation.text}`;
      delete observation.quote;
      continue;
    }
    const text = observation.page
      ? source?.pageTexts?.[observation.page - 1]
      : source?.text;
    if (!text || !clean(text).includes(clean(observation.quote)))
      throw new WorkspaceError(
        "Quoted evidence does not match the original source.",
      );
  }
  // Original bytes and their hashes are the durable source authority. Do not
  // duplicate bounded PDF/text extraction into every change/revision snapshot.
  // Quotes and physical page locators remain in the proposal observations.
  const snapshot = {
    ...brief,
    sources: brief.sources.map((source) => ({
      ...source,
      text: "",
      pageTexts: undefined,
      readNotice:
        "Original preserved on the workspace server. Open the source to read its text.",
    })),
  };
  if (Buffer.byteLength(JSON.stringify(snapshot)) > 500000)
    throw new WorkspaceError(
      "Proposal metadata is too large. Shorten notes and excerpts before sharing.",
    );
  const graph = brief.workflow ?? emptyWorkflow();
  const baseline = store.manifest(product);
  for (const option of brief.alternatives ?? []) {
    if (
      option.affectedIds.some(
        (id) => !graph.items.some((item) => item.id === id),
      )
    )
      throw new WorkspaceError(
        "The proposal structure changed. Regenerate its alternatives before sharing.",
      );
  }

  const alternatives: ChangeContent["alternatives"] = (
    brief.alternatives ?? []
  ).map((option, index) => ({
    id: `option-${index + 1}`,
    title: option.title,
    approach: option.change,
    tradeoffs: option.rationale,
    artifacts: option.affectedIds.map((id) => ({
      id,
      before: baseline[id] ?? "Unknown external baseline",
      after: option.change,
    })),
  }));
  if (!alternatives.length && graph.proposed.trim())
    alternatives.push({
      id: "proposal",
      title: "Proposed approach",
      approach: graph.proposed,
      tradeoffs:
        "Review source applicability and unresolved questions before selecting.",
      artifacts: graph.items.map((item) => ({
        id: item.id,
        before: baseline[item.id] ?? "Unknown external baseline",
        after: graph.proposed,
      })),
    });
  if (alternatives.length === 1)
    alternatives.push({
      id: "retain",
      title: "Retain baseline",
      approach:
        graph.current ||
        "Keep the current design while gathering missing evidence.",
      tradeoffs: "The requested outcome remains unresolved.",
      artifacts: [],
    });
  const content = {
    ...emptyContent(),
    title: brief.title,
    request: brief.request,
    alternatives,
    graph: { items: graph.items, links: graph.links },
  };
  // Imported citations deliberately do not become measured verification results.
  const digest = createHash("sha256")
    .update(
      JSON.stringify({
        product,
        brief,
        files: normalized.sources.map((s) => s.sha256),
      }),
    )
    .digest("hex");
  return store.create(
    actor,
    product,
    content,
    snapshot,
    normalized.sources,
    { briefId: brief.id, digest },
    brief.product?.baseline ?? 0,
  );
}

/** Product views are projections of saved revisions. Drafts never advance the head. */
export function revisionGraph(revision: Revision) {
  const graph = revision.snapshot.content.graph ?? { items: [], links: [] };
  const items = new Map(graph.items.map((item) => [item.id, item]));
  for (const [id, value] of Object.entries(revision.artifacts)) {
    const item = items.get(id);
    items.set(id, {
      ...item,
      id,
      name: item?.name || id,
      revision: String(revision.number),
      description: value,
    });
  }
  return {
    product: revision.product,
    revision: revision.number,
    digest: revision.digest,
    changeId: revision.changeId,
    sources:
      revision.snapshot.proposal?.sources.map(
        ({
          id,
          name,
          kind,
          mime,
          size,
          note,
          status,
          appliesTo,
          locator,
          pageCount,
          sha256,
        }) => ({
          id,
          name,
          kind,
          mime,
          size,
          note,
          status,
          appliesTo,
          locator,
          pageCount,
          sha256,
          text: "",
        }),
      ) ?? [],
    items: [...items.values()],
    links: graph.links,
  };
}
