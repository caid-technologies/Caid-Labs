import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { unzipSync, strFromU8 } from "fflate";
import * as fixture from "../tests/hardware-team/case.mjs";

const digest = (bytes) => createHash("sha256").update(bytes).digest("hex");
const file = (name) =>
  readFile(new URL(`../tests/hardware-team/${name}`, import.meta.url));

// Invoked by verify-change-http against its disposable, loopback-only workspace.
// All roles and readings below are fixtures for the software.
export async function verifyHardwareTeam({ api, call, author }) {
  const product = "AM-02";
  const people = new Map();
  for (const [role, name] of Object.entries(fixture.reviewers)) {
    const account = { email: role + "@example.test", password: randomUUID() };
    const member = await call({ action: "addUser", name, ...account }, author);
    assert.equal(member.status, 201);
    const login = await call({ action: "login", ...account });
    assert.equal(login.status, 200);
    people.set(role, { id: member.data.user.id, session: login.cookie });
  }
  const quality = people.get("quality").session;
  const now = new Date().toISOString();
  const original = await file("monitor-interface.txt");
  const source = {
    id: "interface",
    name: "monitor-interface.txt",
    mime: "text/plain",
    kind: "text",
  };
  const brief = {
    id: randomUUID(),
    title: fixture.title,
    request: fixture.request,
    createdAt: now,
    updatedAt: now,
    sources: [
      {
        ...source,
        size: original.length,
        status: "ready",
        text: original.toString(),
        note: "AM-02 integration note A",
      },
    ],
    observations: [],
    nextSteps: [],
  };
  const imported = await call(
    {
      action: "importProposal",
      product,
      brief,
      sources: [{ ...source, data: original.toString("base64") }],
    },
    author,
  );
  assert.equal(imported.status, 201, imported.data.error);
  let change = imported.data.change;
  assert.equal(change.proposal.sources[0].sha256, digest(original));
  assert.equal(change.content.evidence.length, 0);
  const packet = `/api/changes/export?change=${change.id}`;
  assert.equal((await api(packet)).status, 401);
  assert.equal((await api(packet, quality)).status, 409);

  async function act(action, payload = {}, actor = author, expected = 200) {
    const reply = await call(
      { action, id: change.id, version: change.version, ...payload },
      actor,
    );
    assert.equal(
      reply.status,
      expected,
      action + " " + (reply.data.error ?? reply.status),
    );
    if (expected === 200) change = reply.data.change;
    else assert.ok(reply.data.error);
    return reply.data;
  }
  const design = {
    ...change.content,
    requirements: fixture.requirements,
    alternatives: fixture.alternatives,
    selectedAlternative: "mux",
    selectionReason: fixture.selectionReason,
    reviewerIds: [...people.values()].map((p) => p.id),
    reviewScopes: Object.fromEntries(
      [...people].map(([role, member]) => [
        member.id,
        fixture.assignments[role],
      ]),
    ),
  };
  await act("edit", { content: design });
  const report = await file("channel-readout.csv");
  const upload = (cookie, version = change.version, data = report) =>
    api("/api/changes/reports", cookie, {
      method: "POST",
      body: JSON.stringify({
        id: change.id,
        version,
        file: {
          id: "raw",
          name: "channel-readout.csv",
          kind: "csv",
          mime: "text/csv",
          data: data.toString("base64"),
        },
      }),
    });
  assert.equal((await upload("")).status, 401);
  assert.equal((await upload(quality)).status, 403);
  assert.equal((await upload(author, 1)).status, 409);
  assert.equal(
    (await upload(author, change.version, Buffer.alloc(0))).status,
    400,
  );
  const uploaded = await upload(author);
  assert.equal(uploaded.status, 200);
  change = (await uploaded.json()).change;
  assert.equal(change.reports.length, 1);
  assert.deepEqual((await (await upload(author)).json()).change, change);
  const [{ id: reportId, sha256 }] = change.reports;
  assert.equal(sha256, digest(report));
  const download = (id, sourceId) =>
    api(`/api/sources?change=${id}&source=${sourceId}`, quality);
  const bytes = await download(change.id, reportId);
  assert.equal(bytes.headers.get("content-type"), "text/csv");
  assert.deepEqual(Buffer.from(await bytes.arrayBuffer()), report);

  const [run, width] = fixture.evidence;
  const result = (patch) => ({
    ...design,
    evidence: [
      {
        ...run,
        sourceId: reportId,
        csvCell: { row: 2, column: "channel_errors" },
        ...patch,
      },
      { ...width, sourceId: source.id },
    ],
  });
  await act(
    "edit",
    { content: result({ sourceId: "unrelated" }) },
    author,
    400,
  );
  const firstRow = { row: 1, column: "channel_errors" };
  const mismatch = await act(
    "edit",
    { content: result({ csvCell: firstRow }) },
    author,
    400,
  );
  assert.match(mismatch.error, /does not match the selected CSV cell/);
  await act(
    "edit",
    { content: result({ csvCell: { row: 4, column: "channel_errors" } }) },
    author,
    400,
  );
  await act("edit", { content: result({ sourceId: source.id }) }, author, 400);
  await act("edit", { content: result({ kind: "calculation" }) });
  assert.match((await act("submit", {}, author, 400)).error, /physical test/);
  await act("edit", {
    content: result({
      result: 3,
      csvCell: firstRow,
      configuration: "DEMO-01 · FW 2.0",
      source: "Synthetic CSV, first run",
    }),
  });
  assert.match(
    (await act("submit", {}, author, 400)).error,
    /Fails entered target/,
  );
  await act("edit", { content: result({}) });
  assert.equal(change.supersededFailures[0].evidence.result, 3);
  assert.match((await act("submit", {}, author, 400)).error, /failed results/);
  await act("submit", { disposition: fixture.disposition });
  assert.equal((await upload(author)).status, 409);

  const approval = (role) => ({
    decision: "approve",
    note: fixture.reviewNotes[role],
  });
  await act("review", approval("electrical"), people.get("electrical").session);
  await act(
    "review",
    { decision: "request changes", note: fixture.objection },
    quality,
  );
  await act("submit", { response: fixture.response }, author, 409);
  await act("edit", {
    content: result({
      method:
        "Compare both synthetic CSV rows for DEMO-01 after the firmware change.",
    }),
  });
  assert.equal(change.reviews.length, 0);
  assert.match(
    (await act("submit", {}, author, 400)).error,
    /requested changes/,
  );
  await act("submit", { response: fixture.response });
  const version = change.version;
  for (const [role, member] of people) {
    if (role === "mechanical")
      await act("review", { ...approval(role), version }, member.session, 409);
    await act("review", approval(role), member.session);
    if (change.reviews.length < people.size) await act("save", {}, author, 400);
  }
  await act("save");
  assert.equal(change.revision, 1);
  assert.equal((await upload(author)).status, 409);
  const records = await (
    await api(`/api/changes?id=${change.id}`, quality)
  ).json();
  const revision = records.revisions.find((r) => r.changeId === change.id);
  const { snapshot, artifacts } = revision;
  assert.equal(
    revision.digest,
    digest(JSON.stringify({ snapshot, artifacts })),
  );
  assert.equal(snapshot.reviews.length, 7);
  for (const [role, member] of people)
    assert.equal(
      snapshot.reviews.find((r) => r.userId === member.id).scope,
      fixture.assignments[role],
    );
  assert.equal(
    snapshot.previousRounds[0].reviews[1].scope,
    fixture.assignments.quality,
  );
  assert.equal(snapshot.previousRounds[0].reviews[1].note, fixture.objection);
  assert.equal(snapshot.previousRounds[0].response.note, fixture.response);
  assert.equal(
    snapshot.supersededFailures[0].disposition.note,
    fixture.disposition,
  );
  assert.equal(snapshot.supersededFailures[0].evidence.sourceId, reportId);
  assert.deepEqual(snapshot.supersededFailures[0].evidence.csvCell, firstRow);
  assert.deepEqual(snapshot.content.evidence[0].csvCell, {
    row: 2,
    column: "channel_errors",
  });
  assert.equal(snapshot.reports[0].sha256, sha256);
  assert.equal(records.events.length, change.version);
  const archive = await api(packet, quality);
  assert.equal(archive.status, 200);
  assert.equal(archive.headers.get("content-type"), "application/zip");
  assert.equal(archive.headers.get("cache-control"), "no-store");
  const entries = unzipSync(new Uint8Array(await archive.arrayBuffer()));
  assert.deepEqual(JSON.parse(strFromU8(entries["revision.json"])), revision);
  const summary = strFromU8(entries["review.txt"]);
  for (const passage of [
    "CSV data row 1 · channel_errors",
    "CSV data row 2 · channel_errors",
    "channel-readout.csv",
    fixture.evidence[1].method,
    fixture.alternatives[0].tradeoffs,
    fixture.disposition,
    fixture.objection,
    fixture.response,
    ...Object.values(fixture.assignments),
  ])
    assert.ok(summary.includes(passage));
  const originals = JSON.parse(strFromU8(entries["originals.json"]));
  assert.equal(originals.length, 2);
  for (const [id, bytes] of [
    [reportId, report],
    [source.id, original],
  ]) {
    const meta = originals.find((entry) => entry.id === id);
    assert.equal(meta.sha256, digest(bytes));
    assert.deepEqual(Buffer.from(entries[meta.path]), bytes);
  }
  for (const line of strFromU8(entries.SHA256SUMS).trim().split("\n")) {
    const [hash, path] = line.split("  ");
    assert.equal(hash, digest(entries[path]));
  }
  const followUp = {
    action: "create",
    product,
    content: { ...design, title: "Follow-up" },
  };
  assert.equal((await call({ ...followUp, baseline: 0 }, author)).status, 409);
  const next = await call({ ...followUp, baseline: 1 }, author);
  assert.equal(next.status, 201);
  assert.equal((await download(next.data.change.id, reportId)).status, 404);
  assert.deepEqual(
    Buffer.from(
      await (await download(next.data.change.id, source.id)).arrayBuffer(),
    ),
    original,
  );
  const graphs = await (
    await api("/api/products?product=AM-02", quality)
  ).json();
  assert.deepEqual(
    graphs.history.map((g) => g.revision),
    [1],
  );
  assert.equal(
    graphs.history[0].items.find((i) => i.id === "FW-READ").description,
    artifacts["FW-READ"],
  );
  console.log(
    "Hardware team HTTP exercise passed. Seven independent test sessions, failed run and retest, returned review, concurrent decisions, original bytes, revision digest and source inheritance. Synthetic data only.",
  );
  return { people, revision };
}
