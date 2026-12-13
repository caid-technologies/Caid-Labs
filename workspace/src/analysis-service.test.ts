import { it, expect, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { AnalysisService } from "../../lib/analysis.server";
import { ChangeStore } from "../../lib/changes/store";
import { RunStore } from "../server/harness.mjs";
const input = {
  objective: "Inspect a motor mount",
  sources: [
    {
      id: "s",
      name: "guide.txt",
      kind: "text",
      mime: "text/plain",
      data: Buffer.from("Check mounting torque.").toString("base64"),
      text: "",
    },
  ],
};
const provider = {
  key: "test-only",
  model: "test-provider",
  available: async () => ({ id: "test-provider" }),
  run: async ({ stage }: { stage: string }) => ({
    model: "test-provider",
    usage: { input_tokens: 20, output_tokens: 10 },
    value:
      stage === "Evidence"
        ? {
            evidence: [
              {
                id: "e1",
                sourceId: "s",
                page: null,
                kind: "quote",
                quote: "Check mounting torque.",
                statement: "Check torque.",
              },
            ],
            gaps: ["Measure torque."],
          }
        : stage === "Proposal"
          ? {
              title: "Motor mount",
              current: "Unknown",
              unchanged: "Confirm mounting envelope",
              items: [
                {
                  id: "motor",
                  name: "Motor",
                  category: "mechanical",
                  description: "Inspect mounting",
                  evidenceIds: [],
                },
              ],
              links: [],
              options: [
                {
                  title: "Inspect mount",
                  change: "Inspect fasteners",
                  rationale: "Establish baseline",
                  affectedIds: ["motor"],
                  evidenceIds: ["e1"],
                  checks: ["Measure torque"],
                },
              ],
              questions: ["Confirm revision"],
            }
          : { passed: true, issues: [] },
  }),
};
it("analysis shares the change DB without colliding with its audit and isolates runs by actor", async () => {
  const changes = new ChangeStore(":memory:");
  try {
    const service = new AnalysisService(new RunStore(changes.db), provider);
    const run = await service.create(input, "same-request-key-12345", "alice");
    await vi.waitFor(() =>
      expect(
        service.get(run.id, "alice").status,
        service.get(run.id, "alice").error,
      ).toBe("ready"),
    );
    expect(service.get(run.id, "alice").events.length).toBeGreaterThan(3);
    expect(changes.db.prepare("SELECT count(*) as n FROM events").get().n).toBe(
      0,
    );
    expect(() => service.get(run.id, "bob")).toThrow("not found");
    const duplicate = await service.create(
      input,
      "same-request-key-12345",
      "alice",
    );
    expect(duplicate.id).toBe(run.id);
    const independent = await service.create(
      input,
      "same-request-key-12345",
      "bob",
    );
    await vi.waitFor(() =>
      expect(service.get(independent.id, "bob").status).toBe("ready"),
    );
    expect(independent.id).not.toBe(run.id);
  } finally {
    changes.db.close();
  }
});

it("loads authoritative artifact values and protects baseline identities before paid execution", async () => {
  const changes = new ChangeStore(":memory:");
  try {
    const revision = {
      product: "p",
      number: 1,
      changeId: "c",
      digest: "f".repeat(64),
      artifacts: { motor: "M2" },
      snapshot: {
        content: {
          graph: {
            items: [
              {
                id: "motor",
                name: "Motor",
                description: "Old value",
                revision: "0",
                category: "mechanical",
              },
              {
                id: "mount",
                name: "Mount",
                description: "Unchanged plate",
                revision: "0",
                category: "mechanical",
              },
            ],
            links: [],
          },
        },
      },
    };
    changes.db.prepare("INSERT INTO heads VALUES (?,?)").run("p", 1);
    changes.db
      .prepare("INSERT INTO revisions VALUES (?,?,?)")
      .run("p", 1, JSON.stringify(revision));
    const service = new AnalysisService(new RunStore(changes.db), provider);
    await expect(
      service.create(
        { ...input, product: { id: "p", baseline: 0 } },
        "stale-request-key-1234",
        "alice",
      ),
    ).rejects.toThrow("baseline changed");
    await expect(
      service.create(
        { ...input, product: { id: "p", baseline: 1, artifactId: "unknown" } },
        "unknown-target-key-1234",
        "alice",
      ),
    ).rejects.toThrow("target part is missing");
    const run = await service.create(
      {
        ...input,
        product: { id: "p", baseline: 1, artifactId: "motor" },
        baseline: { items: [{ id: "forged" }] },
      },
      "valid-request-key-1234",
      "alice",
    );
    await vi.waitFor(() =>
      expect(
        service.get(run.id, "alice").status,
        service.get(run.id, "alice").error,
      ).toBe("ready"),
    );
    const result = service.publicRun(service.get(run.id, "alice"));
    expect(
      result.baseline.items.find((item) => item.id === "motor").description,
    ).toBe("M2");
    const { briefFromRun } = await import("./analysis-client");
    const { validateBrief } = await import("./domain");
    const draft = {
      request: input.objective,
      sources: [
        {
          id: "s",
          name: "guide.txt",
          kind: "text",
          mime: "text/plain",
          size: 22,
          text: "Check mounting torque.",
          note: "",
          status: "ready",
        },
      ],
    };
    const brief = validateBrief(briefFromRun(draft, result));
    expect(brief.product).toEqual({ id: "p", baseline: 1, artifactId: "motor" });
    await expect(service.create(
      { ...input, product: { id: "p", baseline: 1, artifactId: "mount" } },
      "valid-request-key-1234", "alice",
    )).rejects.toThrow("different inputs");
    expect(brief.workflow.items.map((item) => item.id).sort()).toEqual([
      "motor",
      "mount",
    ]);
    const { verifyProposal } = await import("./analysis-contract");
    expect(() =>
      verifyProposal(
        {
          ...result.output.proposal,
          items: result.output.proposal.items.map((item) => ({
            ...item,
            id: "different-id",
          })),
        },
        result.output.evidence,
        result.baseline,
      ),
    ).toThrow("identities");
  } finally {
    changes.db.close();
  }
});

it("cancelling queued work frees admission capacity and retains frozen inputs", async () => {
  const changes = new ChangeStore(":memory:");
  const waiting = {
    ...provider,
    run: ({ signal }: { signal: AbortSignal }) =>
      new Promise((_resolve, reject) =>
        signal.addEventListener("abort", () => reject(new Error("Cancelled")), {
          once: true,
        }),
      ),
  };
  const service = new AnalysisService(new RunStore(changes.db), waiting);
  try {
    const runs = [];
    for (let i = 0; i < 4; i++)
      runs.push(
        await service.create(input, `queued-request-key-${i}`, "alice"),
      );
    await expect(
      service.create(input, "queue-full-request-key", "alice"),
    ).rejects.toThrow("queue is full");
    service.cancel(runs[1].id, "alice");
    const replacement = await service.create(
      input,
      "replacement-request-key",
      "alice",
    );
    expect(service.get(runs[1].id, "alice").status).toBe("cancelled");
    expect(service.get(runs[1].id, "alice").input.objective).toBe(
      input.objective,
    );
    for (const run of [...runs.slice(2), replacement, runs[0]])
      service.cancel(run.id, "alice");
    await vi.waitFor(() => expect(service.active.size).toBe(0));
  } finally {
    changes.db.close();
  }
});

it("replays the accepted frozen run after its product head advances and the provider is disconnected", async () => {
  const changes = new ChangeStore(":memory:");
  try {
    const revision = {
      product: "p",
      number: 1,
      changeId: "c",
      digest: "a".repeat(64),
      artifacts: { motor: "M2" },
      snapshot: {
        content: {
          graph: {
            items: [
              {
                id: "motor",
                name: "Motor",
                description: "M2",
                revision: "1",
                category: "mechanical",
              },
            ],
            links: [],
          },
        },
      },
    };
    changes.db.prepare("INSERT INTO heads VALUES (?,?)").run("p", 1);
    changes.db
      .prepare("INSERT INTO revisions VALUES (?,?,?)")
      .run("p", 1, JSON.stringify(revision));
    const counted = { ...provider, run: vi.fn(provider.run) };
    const service = new AnalysisService(new RunStore(changes.db), counted);
    const request = { ...input, product: { id: "p", baseline: 1 } };
    const first = await service.create(
      request,
      "frozen-baseline-replay-key",
      "alice",
    );
    await vi.waitFor(() =>
      expect(service.get(first.id, "alice").status).toBe("ready"),
    );
    const calls = counted.run.mock.calls.length;
    changes.db.prepare("UPDATE heads SET revision=2 WHERE product=?").run("p");
    counted.key = "";
    const replay = await service.create(
      request,
      "frozen-baseline-replay-key",
      "alice",
    );
    expect(replay.id).toBe(first.id);
    expect(replay.inputHash).toBe(first.inputHash);
    expect(replay.input.baseline.revision).toBe(1);
    expect(counted.run).toHaveBeenCalledTimes(calls);
    await expect(
      service.create(
        { ...request, product: { id: "p", baseline: 2 } },
        "frozen-baseline-replay-key",
        "alice",
      ),
    ).rejects.toThrow("different inputs");
    await expect(
      service.create(
        { ...request, objective: "Different objective" },
        "frozen-baseline-replay-key",
        "alice",
      ),
    ).rejects.toThrow("different inputs");
    await expect(
      service.create(input, "disconnected-new-request", "alice"),
    ).rejects.toThrow("not connected");
  } finally {
    changes.db.close();
  }
});
