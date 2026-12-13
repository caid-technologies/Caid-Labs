import "server-only";
import { parseProductReference } from "@/workspace/src/product-types";
import type { AnalysisBaseline } from "@/workspace/src/analysis-contract";
import type { Revision } from "./changes/model";
import { revisionGraph, trackArtifactRevisions } from "./changes/proposal";
import {
  RunStore,
  AnthropicProvider,
  normalizeInput,
  executeRun,
} from "@/workspace/server/harness.mjs";
import { WorkspaceError, workspaceStore } from "./changes/store";

// One process owns dispatch. Durable records and ownership share the change DB.
// Models produce advisory drafts and cannot call the revision service.
export class AnalysisService {
  store: RunStore;
  provider: AnthropicProvider;
  queue: string[] = [];
  active = new Map<string, AbortController>();
  constructor(
    store = new RunStore(workspaceStore().db),
    provider = new AnthropicProvider(),
  ) {
    this.store = store;
    this.provider = provider;
    this.store.db.exec(
      "CREATE TABLE IF NOT EXISTS run_owners (run_id TEXT PRIMARY KEY, user_id TEXT NOT NULL)",
    );
    this.store.recover();
  }
  get(id: string, userId: string) {
    if (
      !this.store.db
        .prepare("SELECT run_id FROM run_owners WHERE run_id=? AND user_id=?")
        .get(id, userId)
    )
      throw new WorkspaceError("Run not found.", 404);
    return this.store.get(id);
  }
  publicRun(run: ReturnType<RunStore["get"]>) {
    if (!run) throw new WorkspaceError("Run not found.", 404);
    const {
      id,
      status,
      stage,
      model,
      harnessVersion,
      inputHash,
      error,
      output,
      events,
      usage,
    } = run;
    return {
      id,
      status,
      stage,
      model,
      harnessVersion,
      inputHash,
      error,
      output,
      events,
      usage,
      baseline: run.input.baseline,
    };
  }
  async create(body: unknown, key: string | null, userId: string) {
    if (!key || !/^[-\w]{16,100}$/.test(key))
      throw new WorkspaceError("A valid request identity is required.");
    const input: Awaited<ReturnType<typeof normalizeInput>> & {
      baseline?: AnalysisBaseline;
    } = await normalizeInput(body);
    const referenceValue = (body as { product?: unknown }).product;
    const reference =
      referenceValue === undefined
        ? undefined
        : parseProductReference(referenceValue);
    const requestKey = `${userId}:${key}`;
    const existing = this.store.db
      .prepare("SELECT id FROM analysis_runs WHERE requestKey=?")
      .get(requestKey) as { id: string } | undefined;
    if (existing) {
      const previous = this.get(existing.id, userId);
      const originalReference = previous.input.baseline
        ? {
            id: previous.input.baseline.product,
            baseline: previous.input.baseline.revision,
            artifactId: previous.input.baseline.artifactId,
          }
        : undefined;
      if (JSON.stringify(reference) !== JSON.stringify(originalReference))
        throw new WorkspaceError(
          "Request key already belongs to different inputs.",
          409,
        );
      // A replay uses its original frozen baseline even after the product head or
      // provider configuration changes. It never starts another model execution.
      if (previous.input.baseline) input.baseline = previous.input.baseline;
      return this.store.create(input, requestKey, previous.model);
    }
    if (!this.provider.key)
      throw new WorkspaceError(
        "Anthropic is not connected. Your inputs are retained. No sample result was substituted.",
        503,
      );
    if (reference) {
      const head = this.store.db
        .prepare("SELECT revision FROM heads WHERE product=?")
        .get(reference.id);
      if (!head || head.revision !== reference.baseline)
        throw new WorkspaceError(
          "The product baseline changed. Open its latest graph before analysis.",
          409,
        );
      const row = this.store.db
        .prepare("SELECT data FROM revisions WHERE product=? AND number=?")
        .get(reference.id, reference.baseline) as { data: string } | undefined;
      if (!row) throw new WorkspaceError("Product baseline not found.", 404);
      const revision = JSON.parse(row.data) as Revision;
      const versions = Object.create(null);
      let previous: Revision["artifacts"] | undefined;
      const history = this.store.db.prepare(
        "SELECT number, json_extract(data, '$.artifacts') AS manifest FROM revisions WHERE product = ? AND number <= ? ORDER BY number"
      ).all(reference.id, reference.baseline) as {number: number; manifest: string}[];
      for (const {number, manifest} of history) {
        const artifacts = JSON.parse(manifest);
        trackArtifactRevisions(versions, previous, {number, artifacts});
        previous = artifacts;
      }
      const graph = revisionGraph(revision, versions);
      if (reference.artifactId && !graph.items.some((item) => item.id === reference.artifactId))
        throw new WorkspaceError("The target part is missing from this product revision.", 409);
      const sourceIds = new Set(input.sources.map((source) => source.id));
      input.baseline = {
        product: reference.id,
        revision: reference.baseline,
        ...(reference.artifactId ? { artifactId: reference.artifactId } : {}),
        items: graph.items.map((item) => ({
          ...item,
          sourceIds: item.sourceIds?.filter((id) => sourceIds.has(id)),
        })),
        links: graph.links.map((link) => ({
          ...link,
          sourceIds: link.sourceIds?.filter((id) => sourceIds.has(id)),
        })),
      };
      for (const source of input.sources) {
        const original = this.store.db
          .prepare(
            "SELECT sha256 FROM sources WHERE change_id=? AND source_id=?",
          )
          .get(revision.changeId, source.id);
        if (original && original.sha256 !== source.sha256)
          throw new WorkspaceError(
            "A baseline source changed. Reattach it with a new source identity.",
          );
      }
    }
    // Check queue admission only for genuinely new submissions.
    if (this.queue.length >= 3)
      throw new WorkspaceError("Analysis queue is full. Retry later.", 429);
    this.store.db.exec("BEGIN IMMEDIATE");
    let run;
    try {
      run = this.store.create(input, requestKey, this.provider.model);
      this.store.db
        .prepare("INSERT INTO run_owners VALUES (?,?)")
        .run(run.id, userId);
      this.store.db.exec("COMMIT");
    } catch (error) {
      this.store.db.exec("ROLLBACK");
      throw error;
    }
    this.queue.push(run.id);
    void this.pump();
    return run;
  }
  async pump() {
    if (this.active.size) return;
    const id = this.queue.shift();
    if (!id) return;
    const controller = new AbortController();
    this.active.set(id, controller);
    try {
      await executeRun(this.store, id, this.provider, controller.signal);
    } finally {
      this.active.delete(id);
      void this.pump();
    }
  }
  cancel(id: string, userId: string) {
    const run = this.get(id, userId);
    this.queue = this.queue.filter((queued) => queued !== id);
    this.active.get(id)?.abort(new Error("Cancelled by user."));
    if (run.status === "queued")
      this.store.state(id, "cancelled", "Cancelled", "Cancelled by user.");
    return this.store.get(id);
  }
}
declare global {
  var caidAnalysis: AnalysisService | undefined;
}
export const analysisService = () =>
  (globalThis.caidAnalysis ??= new AnalysisService());
