/* eslint-disable @typescript-eslint/no-require-imports -- Load the actual TypeScript domain and SQLite store under Node's test runner. */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const crypto = require("node:crypto");
const ts = require("typescript");
require.extensions[".ts"] = (module, filename) =>
  module._compile(
    ts.transpileModule(fs.readFileSync(filename, "utf8"), {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
        esModuleInterop: true,
      },
    }).outputText,
    filename,
  );
const { ChangeStore } = require("../lib/changes/store.ts");
const { parseContent } = require("../lib/changes/model.ts");
function fixture(t, file = ":memory:") {
  const store = new ChangeStore(file);
  t.after(() => store.db.close());
  const author = store.addUser(
    "Author",
    "author@example.test",
    "author-test-password",
    "owner",
  );
  const reviewer = store.addUser(
    "Electrical reviewer",
    "reviewer@example.test",
    "reviewer-test-password",
  );
  const other = store.addUser(
    "Other",
    "other@example.test",
    "other-test-password",
  );
  const content = {
    title: "Increase payload",
    request:
      "Baseline document rover-C, section 2. Support 10.4 kg at 5 degrees for 30 minutes.",
    requirements: [
      {
        id: "payload",
        statement: "Payload capacity",
        operator: ">=",
        target: 10.4,
        unit: "kg",
        conditions: "5 degree slope; 30 minute duty cycle",
      },
    ],
    alternatives: [
      {
        id: "motor",
        title: "Upgrade motor",
        approach: "Larger motor",
        tradeoffs: "More current and weight",
        artifacts: [{ id: "MOTOR", before: "M1", after: "M2" }],
      },
      {
        id: "keep",
        title: "Keep baseline",
        approach: "Reduce slope",
        tradeoffs: "Does not meet original slope target",
        artifacts: [],
      },
    ],
    selectedAlternative: "motor",
    selectionReason: "Accept higher current after electrical review.",
    evidence: [
      {
        id: "calc",
        requirementId: "payload",
        kind: "calculation",
        result: 11,
        source: "calc-123 revision 1 section 2",
        method: "Static torque model at 5 degrees",
        limitations: "Dynamic loads untested; design review only",
      },
    ],
    reviewerIds: [reviewer.id],
  };
  const create = () => store.create(author, "rover", content);
  const submit = (c) => store.mutate(author, c.id, c.version, "submit", {});
  const approve = (c) =>
    store.mutate(reviewer, c.id, c.version, "review", {
      decision: "approve",
      note: "Reviewed model and current budget; physical tests remain required.",
    });
  return { store, author, reviewer, other, content, create, submit, approve };
}
test("authenticated reviews produce a durable immutable revision with artifact manifest and digest", (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "forma-workflow-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const db = path.join(dir, "db.sqlite");
  const f = fixture(t, db);
  const c = f.approve(f.submit(f.create()));
  const saved = f.store.mutate(f.author, c.id, c.version, "save", {});
  assert.equal(saved.revision, 1);
  assert.equal(f.store.head("rover"), 1);
  assert.throws(
    () =>
      f.store.mutate(f.author, saved.id, saved.version, "edit", {
        content: f.content,
      }),
    /immutable/,
  );
  const reopened = new ChangeStore(db);
  try {
    assert.equal(reopened.get(c.id).status, "saved");
    const revision = reopened.revisions()[0];
    assert.deepEqual(revision.artifacts, { MOTOR: "M2" });
    assert.equal(
      revision.digest,
      crypto
        .createHash("sha256")
        .update(
          JSON.stringify({
            snapshot: revision.snapshot,
            artifacts: revision.artifacts,
          }),
        )
        .digest("hex"),
    );
    assert.equal(reopened.events(c.id).length, 4);
  } finally {
    reopened.db.close();
  }
});
test("missing, failing, or reference-only evidence blocks review", (t) => {
  const f = fixture(t);
  for (const evidence of [
    [],
    [{ ...f.content.evidence[0], result: 9 }],
    [{ ...f.content.evidence[0], kind: "reference" }],
  ]) {
    const c = f.store.create(f.author, "rover", { ...f.content, evidence });
    assert.throws(() => f.submit(c), /payload/i);
    assert.equal(f.store.get(c.id).status, "draft");
  }
});
test("unassigned reviewers, self review, and save without approval are rejected", (t) => {
  const f = fixture(t);
  const c = f.submit(f.create());
  for (const user of [f.author, f.other])
    assert.throws(
      () =>
        f.store.mutate(user, c.id, c.version, "review", {
          decision: "approve",
          note: "ok",
        }),
      /assigned independent/,
    );
  assert.throws(
    () => f.store.mutate(f.author, c.id, c.version, "save", {}),
    /reviews must pass/,
  );
  assert.throws(
    () =>
      f.store.mutate(f.reviewer, c.id, c.version, "edit", {
        content: f.content,
      }),
    /Only the author/,
  );
});
test("stale edits and replays cannot overwrite data or repeat revisions", (t) => {
  const f = fixture(t);
  const original = f.create();
  const submitted = f.submit(original);
  assert.throws(
    () =>
      f.store.mutate(f.author, original.id, original.version, "edit", {
        content: f.content,
      }),
    /updated elsewhere/,
  );
  const approved = f.approve(submitted);
  const saved = f.store.mutate(
    f.author,
    approved.id,
    approved.version,
    "save",
    {},
  );
  assert.throws(
    () => f.store.mutate(f.author, approved.id, approved.version, "save", {}),
    /updated elsewhere/,
  );
  assert.equal(f.store.get(saved.id).status, "saved");
  assert.equal(f.store.revisions().length, 1);
});
test("design edits clear evidence and approvals; re-review required", (t) => {
  const f = fixture(t);
  const c = f.approve(f.submit(f.create()));
  const content = structuredClone(c.content);
  content.alternatives[0].artifacts[0].after = "M3";
  const edited = f.store.mutate(f.author, c.id, c.version, "edit", { content });
  assert.equal(edited.status, "draft");
  assert.deepEqual(edited.content.evidence, []);
  assert.deepEqual(edited.reviews, []);
  assert.throws(
    () => f.store.mutate(f.author, edited.id, edited.version, "save", {}),
    /reviews must pass/,
  );
});
test("concurrent changes cannot advance the same baseline; rebase clears proof and checks artifact before values", (t) => {
  const f = fixture(t);
  const a = f.approve(f.submit(f.create()));
  const b = f.approve(f.submit(f.create()));
  f.store.mutate(f.author, a.id, a.version, "save", {});
  assert.throws(
    () => f.store.mutate(f.author, b.id, b.version, "save", {}),
    /baseline changed/,
  );
  const rebased = f.store.mutate(f.author, b.id, b.version, "rebase", {});
  assert.equal(rebased.baseline, 1);
  assert.deepEqual(rebased.content.evidence, []);
  assert.deepEqual(rebased.reviews, []);
  const updated = f.store.mutate(f.author, b.id, rebased.version, "edit", {
    content: f.content,
  });
  assert.throws(() => f.submit(updated), /baseline value must match/);
});
test("requested changes stop saving and editing invalidates all decisions", (t) => {
  const f = fixture(t);
  const c = f.submit(f.create());
  const rejected = f.store.mutate(f.reviewer, c.id, c.version, "review", {
    decision: "request changes",
    note: "Need thermal calculation.",
  });
  assert.equal(rejected.status, "changes requested");
  assert.throws(
    () => f.store.mutate(f.author, c.id, rejected.version, "save", {}),
    /reviews must pass/,
  );
  const edited = f.store.mutate(f.author, c.id, rejected.version, "edit", {
    content: f.content,
  });
  assert.equal(edited.reviews.length, 0);
});
test("all assigned reviewers must approve the same unchanged design", (t) => {
  const f = fixture(t);
  const created = f.store.create(f.author, "rover", {
    ...f.content,
    reviewerIds: [f.reviewer.id, f.other.id],
  });
  const first = f.approve(f.submit(created));
  assert.throws(
    () => f.store.mutate(f.author, first.id, first.version, "save", {}),
    /reviews must pass/,
  );
  const second = f.store.mutate(f.other, first.id, first.version, "review", {
    decision: "approve",
    note: "Mechanical assumptions reviewed.",
  });
  assert.equal(
    f.store.mutate(f.author, second.id, second.version, "save", {}).status,
    "saved",
  );
});
test("passwords and sessions are hashed, expire, and revoke", (t) => {
  const f = fixture(t);
  assert.throws(
    () => f.store.login(f.author.email, "wrong-password"),
    /incorrect/,
  );
  const token = f.store.login(f.author.email, "author-test-password");
  assert.equal(f.store.user(token).id, f.author.id);
  const stored = f.store.db
    .prepare("SELECT password FROM users WHERE id=?")
    .get(f.author.id).password;
  assert.ok(!stored.includes("author-test-password"));
  assert.notEqual(
    f.store.db.prepare("SELECT token FROM sessions").get().token,
    token,
  );
  f.store.logout(token);
  assert.equal(f.store.user(token), undefined);
  const expired = f.store.login(f.author.email, "author-test-password");
  f.store.db.prepare("UPDATE sessions SET expires=0").run();
  assert.equal(f.store.user(expired), undefined);
});
test("malformed evidence, duplicate IDs, non-finite numbers and invalid reviewers are rejected", (t) => {
  const f = fixture(t);
  assert.throws(
    () =>
      parseContent({
        ...f.content,
        requirements: [...f.content.requirements, ...f.content.requirements],
      }),
    /Duplicate/,
  );
  assert.throws(
    () =>
      parseContent({
        ...f.content,
        evidence: [{ ...f.content.evidence[0], requirementId: "unknown" }],
      }),
    /existing requirement/,
  );
  assert.throws(
    () =>
      parseContent({
        ...f.content,
        evidence: [{ ...f.content.evidence[0], result: NaN }],
      }),
    /finite/,
  );
  assert.throws(
    () =>
      f.store.create(f.author, "rover", {
        ...f.content,
        reviewerIds: [f.author.id],
      }),
    /other than the author/,
  );
});

const {importProposal,revisionGraph} = require('../lib/changes/proposal.ts');
const {createBrief} = require('../workspace/src/domain.ts');
const {emptyWorkflow} = require('../workspace/src/workflow.ts');
function proposalFixture() {
  const text='The motor requires a thermal test.';
  const brief=createBrief('Review the motor cooling',[{id:'guide',name:'guide.txt',kind:'text',mime:'text/plain',size:Buffer.byteLength(text),text,note:'Test cooling',status:'ready'}]);
  brief.workflow={...emptyWorkflow(),proposed:'Evaluate a larger motor',items:[{id:'MOTOR',name:'Motor',revision:'A',description:'Baseline motor',sourceIds:['guide']}],links:[]};
  return {brief,files:[{id:'guide',name:'guide.txt',kind:'text',mime:'text/plain',data:Buffer.from(text).toString('base64'),text:'untrusted client text'}]};
}
test('proposal handoff preserves original sources and requires measured evidence before review',async t=>{
  const f=fixture(t);const {brief,files}=proposalFixture();
  const c=await importProposal(f.store,f.author,'motor-product',brief,files);
  assert.equal(c.content.requirements.length,0);assert.equal(c.content.evidence.length,0);assert.equal(c.reviews.length,0);
  assert.equal(c.content.alternatives[0].artifacts[0].after,'Evaluate a larger motor');
  assert.equal(c.proposal.sources[0].text,'');
  assert.throws(()=>f.submit(c),/measurable requirement/);
  const bytes=f.store.db.prepare('SELECT bytes,sha256 FROM sources WHERE change_id=?').get(c.id);
  assert.equal(Buffer.from(bytes.bytes).toString(),'The motor requires a thermal test.');
  assert.equal(c.proposal.sources[0].sha256,bytes.sha256);
  assert.equal(bytes.sha256,crypto.createHash('sha256').update(bytes.bytes).digest('hex'));
  assert.equal((await importProposal(f.store,f.author,'motor-product',brief,files)).id,c.id);
  const prepared=f.store.mutate(f.author,c.id,c.version,'edit',{content:{...f.content,graph:c.content.graph}});
  const saved=f.store.mutate(f.author,c.id,f.approve(f.submit(prepared)).version,'save',{});
  const revision=f.store.revisions().find(r=>r.changeId===saved.id);
  assert.equal(revisionGraph(revision).items.find(i=>i.id==='MOTOR').description,'M2');
  assert.equal(revisionGraph(revision).revision,saved.revision);
  assert.equal(revision.snapshot.proposal.sources[0].name,'guide.txt');
  assert.throws(()=>f.store.mutate(f.author,saved.id,saved.version,'edit',{content:f.content}),/immutable/);
});
test('changing a reviewed graph invalidates evidence and reviewer decisions', t=>{
  const f=fixture(t);let c=f.create();
  c=f.approve(f.submit(c));
  c=f.store.mutate(f.author,c.id,c.version,'edit',{content:{...c.content,graph:{items:[{id:'MOTOR',name:'Motor',revision:'A',description:'Different cooling path'}],links:[]}}});
  assert.deepEqual(c.content.evidence,[]);assert.deepEqual(c.reviews,[]);assert.equal(c.status,'draft');
});
test('proposal import rejects missing or substituted source identities without a partial record',async t=>{
  const f=fixture(t);const {brief,files}=proposalFixture();
  await assert.rejects(importProposal(f.store,f.author,'motor-product',brief,[{...files[0],id:'other'}]),/manifest/);
  assert.equal(f.store.list().length,0);assert.equal(f.store.db.prepare('SELECT COUNT(*) AS n FROM sources').get().n,0);
});

test('managed identities bind only to allowed members and cannot take over an existing binding',t=>{
 const f=fixture(t);
 assert.equal(f.store.identityUser('outsider','outside@example.test'),undefined);
 assert.equal(f.store.identityUser('verified-owner',f.author.email).id,f.author.id);
 assert.equal(f.store.identityUser('verified-owner','changed-email@example.test').id,f.author.id);
 assert.throws(()=>f.store.identityUser('different-subject',f.author.email),/another identity/);
});
test('stale graph-originated proposals cannot silently adopt a newer product baseline',async t=>{
 const f=fixture(t);const {brief,files}=proposalFixture();
 const first=await importProposal(f.store,f.author,'motor-product',brief,files);
 const edited=f.store.mutate(f.author,first.id,first.version,'edit',{content:{...f.content,graph:first.content.graph}});
 const approved=f.approve(f.submit(edited));f.store.mutate(f.author,approved.id,approved.version,'save',{});
 const stale={...brief,id:crypto.randomUUID(),product:{id:'motor-product',baseline:0}};
 await assert.rejects(importProposal(f.store,f.author,'motor-product',stale,files),/baseline changed/);
 assert.equal(f.store.list().length,1);
});

test('source originals are deduplicated and inherited by subsequent product changes',async t=>{
 const f=fixture(t);const {brief,files}=proposalFixture();
 const imported=await importProposal(f.store,f.author,'motor-product',brief,files);
 const edited=f.store.mutate(f.author,imported.id,imported.version,'edit',{content:{...f.content,graph:imported.content.graph}});
 const approved=f.approve(f.submit(edited));f.store.mutate(f.author,approved.id,approved.version,'save',{});
 const next=f.store.create(f.author,'motor-product',f.content);
 assert.equal(next.proposal.sources[0].id,'guide');assert.equal(next.content.graph.items[0].id,'MOTOR');
 assert.equal(f.store.db.prepare('SELECT count(*) as n FROM source_files').get().n,1);
 assert.equal(f.store.db.prepare('SELECT count(*) as n FROM sources').get().n,2);
 assert.throws(()=>f.store.mutate(f.author,next.id,next.version,'edit',{content:{...next.content,graph:{items:[{id:'MOTOR',name:'Motor',revision:'2',description:'Motor',sourceIds:['missing']}],links:[]}}}),/missing source/);
});
test('fabricated source quotations cannot enter the shared record',async t=>{
 const f=fixture(t);const {brief,files}=proposalFixture();
 brief.observations=[{id:'fake',sourceId:'guide',quote:'This hardware passed a physical test.',text:'Unsupported result'}];
 await assert.rejects(importProposal(f.store,f.author,'motor-product',brief,files),/does not match/);
 assert.equal(f.store.list().length,0);
});

test('large permitted sources share without duplicating extraction in revision snapshots',async t=>{
 const f=fixture(t);
 const text='Review mounting loads. '.repeat(5000);
 const sources=Array.from({length:6},(_,i)=>({id:`source-${i}`,name:`guide-${i}.txt`,kind:'text',mime:'text/plain',size:Buffer.byteLength(text),text,note:'Reference guidance',status:'ready'}));
 const brief=createBrief('Review the mount with the supplied references',sources);
 const files=sources.map(source=>({id:source.id,name:source.name,kind:source.kind,mime:source.mime,text:'untrusted client text',data:Buffer.from(text).toString('base64')}));
 const change=await importProposal(f.store,f.author,'mount',brief,files);
 assert.equal(change.proposal.sources.length,6);
 assert.ok(JSON.stringify(change.proposal).length<10000);
 assert.ok(change.proposal.sources.every(source=>source.text==='' && source.pageTexts===undefined && /^[a-f0-9]{64}$/.test(source.sha256)));
 assert.equal(f.store.db.prepare('SELECT count(*) AS n FROM source_files').get().n,1);
 for(const source of sources) {
  const stored=f.store.db.prepare('SELECT bytes,sha256 FROM sources WHERE change_id=? AND source_id=?').get(change.id,source.id);
  assert.equal(Buffer.from(stored.bytes).toString(),text);
  assert.equal(stored.sha256,change.proposal.sources.find(s=>s.id===source.id).sha256);
 }
});
test("verification is numeric, method-specific, unit-aware and tied to a tested build", (t) => {
  const f = fixture(t);
  const requirement = { ...f.content.requirements[0], verification: "physical test" };
  const result = { ...f.content.evidence[0], kind: "physical test", unit: "kg", configuration: "DVT-7, build B" };
  const create = (...evidence) => f.store.create(f.author, "pilot", {
    ...f.content, requirements: [requirement], evidence,
  });
  assert.throws(() => create({ ...result, result: null }), /finite/);
  assert.throws(() => create({ ...result, sourceId: "unrelated" }), /original file/);
  assert.throws(() => f.submit(create({ ...result, unit: "g" })), /in kg/);
  assert.throws(() => f.submit(create({ ...result, configuration: " " })), /tested build/);
  assert.throws(() => f.submit(create({ ...result, kind: "calculation" })), /physical test/);
  const unplanned = f.store.create(f.author, "pilot", {
    ...f.content, requirements: [{...requirement, verification: "unselected"}], evidence: [result],
  });
  assert.throws(() => f.submit(unplanned), /Choose a verification method/);
  assert.throws(() => f.submit(create({ ...result, kind: "reference", result: null })), /physical test/);
  assert.throws(() => f.submit(create(result, { ...result, id: "failed", result: 10 })), /Fails/);
  assert.equal(f.submit(create(result, { ...result, id: "also", kind: "calculation" })).status, "in review");
  assert.throws(() => parseContent({ ...f.content, requirements: [{ ...requirement, verification: "inspection" }] }), /verification method/);
});

test("an objection survives edits, needs a response, and returns to its reviewer", (t) => {
  const f = fixture(t);
  const submitted = f.submit(f.create());
  const rejected = f.store.mutate(f.reviewer, submitted.id, submitted.version, "review", {
    decision: "request changes", note: "Confirm the fixture number.",
  });
  assert.throws(() => f.submit(rejected), /Save your changes/);
  const edit = (c, content) => f.store.mutate(f.author, c.id, c.version, "edit", { content });
  const edited = edit(rejected, { ...f.content, reviewerIds: [f.other.id] });
  const reply = (c) => f.store.mutate(f.author, c.id, c.version, "submit", {
    response: "Added test fixture F2 to the report.",
  });
  assert.throws(() => reply(edited), /Keep Electrical reviewer/);
  const restored = edit(edited, { ...f.content, evidence: [{ ...f.content.evidence[0], configuration: "F2" }] });
  assert.throws(() => f.submit(restored), /Explain/);
  const resubmitted = reply(restored);
  assert.throws(() => f.submit(resubmitted), /already in review/);
  assert.deepEqual(resubmitted.reviews, []);
  const approved = f.approve(resubmitted);
  f.store.mutate(f.author, approved.id, approved.version, "save", {});
  const snapshot = f.store.revisions()[0].snapshot;
  assert.equal(snapshot.previousRounds.length, 1);
  assert.equal(snapshot.previousRounds[0].reviews[0].note, "Confirm the fixture number.");
  assert.equal(snapshot.previousRounds[0].response.note, "Added test fixture F2 to the report.");
  assert.equal(snapshot.reviews[0].decision, "approve");
});

test("a mixed design and evidence edit is rejected without losing the original draft", (t) => {
  const f = fixture(t);
  const change = f.create();
  const content = { ...f.content, request: "Changed duty cycle", evidence: [{ ...f.content.evidence[0], result: 22 }] };
  assert.throws(() => f.store.mutate(f.author, change.id, change.version, "edit", { content }), /Save the design first/);
  assert.deepEqual(f.store.get(change.id), change);
  assert.equal(f.store.events(change.id).length, 1);
});

test("a rebase preserves separate graph edits, stops on conflicts, and keeps the BOM revision", (t) => {
  const f = fixture(t);
  const part = (id, name = id) => ({ id, name, revision: "A", description: name });
  const create = (items, links = []) => f.store.create(f.author, "monitor", {
    ...f.content, graph: { items, links },
  });
  const save = (c) => {
    const approved = f.approve(f.submit(c));
    return f.store.mutate(f.author, c.id, approved.version, "save", {});
  };
  const stale = create([part("base"), part("fw")]);
  const conflict = create([part("base", "another version")]);
  const link = { id: "l1", from: "base", to: "connector", relation: "plugs into" };
  save(create([part("base"), part("connector")], [link]));
  const rebase = (c) => f.store.mutate(f.author, c.id, c.version, "rebase", {});
  assert.throws(() => rebase(conflict), /Both revisions changed base/);
  assert.deepEqual(f.store.get(conflict.id), conflict);
  const updated = rebase(stale);
  assert.deepEqual(updated.content.graph.items.map((i) => i.id), ["base", "connector", "fw"]);
  assert.deepEqual(updated.content.graph.links, [link]);
  assert.deepEqual(updated.content.evidence, []);
  const alternatives = structuredClone(updated.content.alternatives);
  alternatives[0].artifacts = [{ id: "FW", before: "1", after: "2" }];
  save(f.store.mutate(f.author, updated.id, updated.version, "edit", {
    content: { ...updated.content, evidence: f.content.evidence, alternatives },
  }));
  const { productGraphs } = require("../lib/changes/proposal.ts");
  const { products, history } = productGraphs(f.store.revisions(), "monitor");
  assert.deepEqual(history.map((g) => g.revision), [2, 1]);
  assert.equal(products[0].items.find((i) => i.id === "MOTOR").revision, "1");
  assert.equal(products[0].items.find((i) => i.id === "FW").revision, "2");
  assert.deepEqual(history[1].artifactRevisions, { MOTOR: 1 });
  assert.deepEqual(history[0].artifactRevisions, { MOTOR: 1, FW: 2 });
});

test("an unsupported local proposal is a source gap, never an artifact change", async (t) => {
  const f = fixture(t);
  const { brief, files } = proposalFixture();
  const { NO_SUPPORTED_DESIGN } = require("../workspace/src/workflow.ts");
  brief.workflow.proposed = NO_SUPPORTED_DESIGN;
  const c = await importProposal(f.store, f.author, "monitor", brief, files);
  assert.deepEqual(c.content.alternatives, []);
  assert.throws(() => f.submit(c), /Compare at least two/);
  const legacy = structuredClone(f.content);
  legacy.alternatives[0].artifacts[0].after = NO_SUPPORTED_DESIGN;
  assert.throws(() => f.submit(f.store.create(f.author, "old", legacy)), /Replace the source gap/);
  legacy.alternatives[0].artifacts[0].after = "M2";
  legacy.alternatives[0].approach = NO_SUPPORTED_DESIGN;
  assert.throws(() => f.submit(f.store.create(f.author, "old", legacy)), /Replace the source gap/);
  const changed = f.store.mutate(f.author, c.id, c.version, "edit", {
    content: { ...f.content, evidence: [{ ...f.content.evidence[0], sourceId: "guide" }] },
  });
  assert.equal(changed.content.evidence[0].sourceId, "guide");
});

test("deleting a failure, changing a target, or rebasing cannot erase a saved negative result", (t) => {
  const f = fixture(t);
  const failure = { ...f.content.evidence[0], result: 9 };
  const failed = () => f.store.create(f.author, "rover", { ...f.content, evidence: [failure] });
  const change = failed();
  const stale = failed();
  const target = failed();
  const edit = (c, content) => f.store.mutate(f.author, c.id, c.version, "edit", { content });
  const gone = edit(change, { ...change.content, evidence: [] });
  assert.equal(gone.supersededFailures[0].evidence.result, 9);
  const repaired = edit(gone, { ...f.content, supersededFailures: [] });
  assert.throws(() => f.submit(repaired), /failed results/);
  const altered = edit(target, {
    ...target.content,
    requirements: [{ ...f.content.requirements[0], target: 8 }],
  });
  assert.equal(altered.supersededFailures[0].requirement.target, 10.4);
  assert.deepEqual(altered.content.evidence, []);
  const submitted = f.store.mutate(f.author, repaired.id, repaired.version, "submit", {
    disposition: "Corrected the calculation after the fixture was replaced.",
  });
  const approved = f.approve(submitted);
  assert.throws(() => f.approve(approved), /already recorded/);
  f.store.mutate(f.author, approved.id, approved.version, "save", {});
  const [record] = f.store.revisions()[0].snapshot.supersededFailures;
  assert.deepEqual(record.evidence, failure);
  assert.equal(record.baseline, 0);
  assert.match(record.disposition.note, /fixture/);
  const rebased = f.store.mutate(f.author, stale.id, stale.version, "rebase", {});
  assert.equal(rebased.baseline, 1);
  assert.equal(rebased.supersededFailures[0].baseline, 0);
  assert.deepEqual(rebased.supersededFailures[0].evidence, failure);
});

test("rebase across a replacement source set leaves the earlier draft and its files intact", async (t) => {
  const f = fixture(t);
  const stale = f.store.create(f.author, "monitor", f.content);
  const { brief, files } = proposalFixture();
  const draft = await importProposal(f.store, f.author, "monitor", brief, files);
  const prepared = f.store.mutate(f.author, draft.id, draft.version, "edit", {
    content: { ...f.content, graph: draft.content.graph },
  });
  const approved = f.approve(f.submit(prepared));
  f.store.mutate(f.author, approved.id, approved.version, "save", {});
  assert.throws(() => f.store.mutate(f.author, stale.id, stale.version, "rebase", {}), /source files changed/);
  assert.deepEqual(f.store.get(stale.id), stale);
  assert.equal(f.store.events(stale.id).length, 1);
  assert.equal(f.store.db.prepare("SELECT COUNT(*) AS n FROM sources").get().n, 1);
});

test("a graph handoff scopes a general proposal to the selected artifact and rejects unknown IDs", async (t) => {
  const f = fixture(t);
  const approved = f.approve(f.submit(f.create()));
  f.store.mutate(f.author, approved.id, approved.version, "save", {});
  const { brief, files } = proposalFixture();
  brief.workflow.items.push({ id: "mount", name: "Mount", revision: "A", description: "Housing" });
  brief.workflow.target = "Motor";
  brief.product = { id: "rover", baseline: 1, artifactId: "mount" };
  await assert.rejects(importProposal(f.store, f.author, "rover", brief, files), /target artifact/);
  brief.product.artifactId = "MOTOR";
  const c = await importProposal(f.store, f.author, "rover", brief, files);
  assert.deepEqual(c.content.alternatives[0].artifacts, [{
    id: "MOTOR", before: "M2", after: brief.workflow.proposed,
  }]);
});

test("successful local sign-ins do not use the shared failed-attempt allowance", (t) => {
  const f = fixture(t);
  for (let i = 0; i < 29; ++i) f.store.throttle("login");
  f.store.login(f.author.email, "author-test-password");
  f.store.login(f.reviewer.email, "reviewer-test-password");
  assert.throws(() => f.store.login(f.author.email, "wrong-password"), /incorrect/);
  assert.throws(() => f.store.login(f.author.email, "wrong-password"), /Too many/);
});

test("review focus is assigned by the author, frozen with the vote, and reset when changed", (t) => {
  const f = fixture(t);
  const focus = "Check connector fit with the harness installed.";
  const scoped = { ...f.content, reviewScopes: { [f.reviewer.id]: focus } };
  assert.throws(() => parseContent({ ...scoped, reviewScopes: { [f.other.id]: focus } }), /assigned reviewers/);
  assert.throws(() => parseContent({ ...scoped, reviewScopes: { [f.reviewer.id]: "a".repeat(501) } }), /too long/);
  const sent = f.submit(f.store.create(f.author, "fixture", scoped));
  const approved = f.store.mutate(f.reviewer, sent.id, sent.version, "review", {
    decision: "approve", note: "Only nominal clearance confirmed.", scope: "Overwritten",
  });
  assert.equal(approved.reviews[0].scope, focus);
  const edited = f.store.mutate(f.author, sent.id, approved.version, "edit", {
    content: { ...scoped, reviewScopes: { [f.reviewer.id]: "Recheck fit with both cables." } },
  });
  assert.equal(edited.status, "draft");
  assert.equal(edited.reviews.length, 0);
  assert.equal(edited.previousRounds[0].reviews[0].scope, focus);
  assert.equal(edited.content.evidence.length, 1);
});

test("the recorded SHT4x host run stays separate from physical evidence and its file is checked again at save", (t) => {
  const f = fixture(t);
  const { csvNumber, parseCsv } = require("../workspace/src/csv.ts");
  const name = "driver-replay.csv";
  const bytes = fs.readFileSync(path.join(__dirname, "hardware-team", name));
  const rows = parseCsv(bytes.toString());
  const unit = "errors";
  const requirement = {
    id: "tag", statement: "Incorrect event type tags", operator: "<=", target: 0,
    unit, conditions: "Check one temperature event and one humidity event in the host harness.",
    verification: "simulation",
  };
  const content = {
    ...f.content, title: "Replay the event correction", request: "Check event construction only.",
    requirements: [requirement], evidence: [],
    alternatives: [
      { id: "fix", title: "Corrected helper", approach: "Use humidity type.", tradeoffs: "Needs integration testing.",
        artifacts: [{ id: "FW-EVENT", before: rows[1][1], after: rows[2][1] }] },
      { id: "old", title: "Earlier helper", approach: "Keep the old label.", tradeoffs: "Incorrect dispatch.", artifacts: [] },
    ],
    selectedAlternative: "fix", selectionReason: "Both event types must match.",
  };
  let c = f.store.create(f.author, "SHT4X-EVENT", content);
  c = f.store.attachReport(f.author, c.id, c.version, { name, mime: "text/csv", data: bytes.toString("base64") });
  const withRow = (row, verification) => {
    const csvCell = { row, column: "event_type_errors" };
    const evidence = [{
      id: "events", requirementId: requirement.id, unit, kind: "simulation", csvCell,
      result: csvNumber(rows, csvCell), configuration: rows[row][1], sourceId: c.reports[0].id,
      source: name, method: "Compare two type tags.", limitations: "Host only.",
    }];
    return f.store.mutate(f.author, c.id, c.version, "edit", {
      content: { ...content, requirements: [{ ...requirement, verification }], evidence },
    });
  };
  c = withRow(2, "physical test");
  assert.throws(() => f.submit(c), /physical test/);
  c = f.store.mutate(f.author, c.id, c.version, "edit", { content });
  c = withRow(1, "simulation");
  assert.throws(() => f.submit(c), /Fails entered target/);
  c = withRow(2, "simulation");
  assert.equal(c.supersededFailures[0].evidence.result, 1);
  c = f.store.mutate(f.author, c.id, c.version, "submit", { disposition: "Corrected humidity event type." });
  c = f.approve(c);
  const file = f.store.db.prepare("UPDATE source_files SET bytes=? WHERE sha256=?");
  file.run(Buffer.from(bytes.toString().replace("host_simulation", "different_host")), c.reports[0].sha256);
  const save = () => f.store.mutate(f.author, c.id, c.version, "save", {});
  assert.throws(save, /verified CSV/);
  assert.equal(f.store.head(c.product), 0);
  file.run(bytes, c.reports[0].sha256);
  assert.equal(save().revision, 1);
});

test("a package checks the saved snapshot and original bytes, including similarly named files", (t) => {
  const f = fixture(t);
  const { revisionPackage } = require("../lib/changes/export.ts");
  const { unzipSync } = require("fflate");
  let c = f.create();
  assert.throws(() => revisionPackage(f.store, c.id), /Save an approved revision/);
  for (const value of ["part,width\na,1", "part,width\nb,2"]) {
    c = f.store.attachReport(f.author, c.id, c.version, {
      name: "../width.csv", mime: "text/csv", data: Buffer.from(value).toString("base64"),
    });
  }
  const approved = f.approve(f.submit(c));
  f.store.mutate(f.author, c.id, approved.version, "save", {});
  const files = unzipSync(revisionPackage(f.store, c.id).bytes);
  const paths = Object.keys(files).filter((name) => name.startsWith("reports/"));
  assert.equal(paths.length, 2);
  assert.ok(paths.every((name) => /^reports\/\d+-[\w-]+\.csv$/.test(name)));
  const rev = f.store.revisions()[0];
  assert.equal(rev.snapshot.authorName, f.author.name);
  const setRecord = f.store.db.prepare("UPDATE revisions SET data=? WHERE product=?");
  setRecord.run(JSON.stringify({ ...rev, artifacts: { MOTOR: "different" } }), c.product);
  assert.throws(() => revisionPackage(f.store, c.id), /could not be verified/);
  setRecord.run(JSON.stringify(rev), c.product);
  f.store.db.prepare("UPDATE source_files SET bytes=? WHERE sha256=?").run(Buffer.from("part,width\na,8"), c.reports[0].sha256);
  assert.throws(() => revisionPackage(f.store, c.id), /missing or changed/);
  f.store.db.prepare("DELETE FROM change_sources WHERE change_id=?").run(c.id);
  assert.throws(() => revisionPackage(f.store, c.id), /missing or changed/);
});

const {
  prepareTeamBrief,
} = require("../workspace/src/team-workflows/prepare.ts");
const { exampleProduct } = require("../workspace/src/team-workflows/plan.ts");
const { featured } = require("../workspace/src/team-workflows/featured.ts");
const { additional } = require("../workspace/src/team-workflows/local.ts");

test("all 24 team examples import as separate drafts, with no decisions, evidence or assigned users", async (t) => {
  const f = fixture(t);
  const { revisionPackage } = require("../lib/changes/export.ts");
  const { unzipSync, strFromU8 } = require("fflate");
  const library = [...featured, ...additional];
  assert.equal(library.length, 24);
  const products = new Set();
  for (const w of library) {
    const b = prepareTeamBrief(w, true);
    const files = b.sources.map(({ id, name, kind, mime, text }) => ({
      id,
      name,
      kind,
      mime,
      data: Buffer.from(text).toString("base64"),
    }));
    const draft = JSON.parse(
      JSON.stringify(b, (key, val) => (key === "blob" ? undefined : val)),
    );
    const product = exampleProduct(b);
    products.add(product);
    await assert.rejects(
      importProposal(f.store, f.author, "real-project", draft, files),
      /separate/,
    );
    let c = await importProposal(f.store, f.author, product, draft, files);
    assert.equal(c.status, "draft");
    assert.deepEqual(c.content.requirements, [{ ...w.check, id: "check-1" }]);
    assert.equal(c.content.selectedAlternative, "");
    assert.deepEqual(
      c.content.alternatives.map((a) => a.artifacts[0]),
      [w.proposal, w.other].map((after) => ({
        id: w.part,
        before: w.baseline,
        after,
      })),
    );
    assert.deepEqual(c.content.reviewerIds, []);
    assert.deepEqual(c.content.evidence, []);
    assert.deepEqual(c.reviews, []);
    assert.deepEqual(
      c.proposal.nextSteps.map((s) => s.text),
      w.team,
    );
    assert.throws(() => f.submit(c), /add a passing/);
    if (w.priority !== 1) continue;

    // These numbers exercise the software boundary only. They are never part
    // of the examples, and no physical measurements are being represented.
    const r = c.content.requirements[0];
    const failed = r.target + (r.operator === "<=" ? 1 : -1);
    const name = "synthetic-" + w.part + ".csv";
    const csv =
      "build,mm\nfixture-A," + failed + "\nfixture-B," + r.target + "\n";
    c = f.store.attachReport(f.author, c.id, c.version, {
      name,
      mime: "text/csv",
      data: Buffer.from(csv).toString("base64"),
    });
    const scope = w.team[2];
    const edit = (patch) =>
      f.store.mutate(f.author, c.id, c.version, "edit", {
        content: { ...c.content, ...patch },
      });
    c = edit({
      selectedAlternative: "primary",
      selectionReason: w.tradeoff,
      reviewerIds: [f.reviewer.id],
      reviewScopes: { [f.reviewer.id]: scope },
    });
    const report = (row) =>
      edit({
        evidence: [
          {
            id: "test",
            requirementId: r.id,
            unit: "mm",
            kind: r.verification,
            csvCell: { row, column: "mm" },
            result: row === 1 ? failed : r.target,
            configuration: row === 1 ? "fixture-A" : "fixture-B",
            sourceId: c.reports[0].id,
            source: name,
            method: r.conditions,
            limitations: "Synthetic software test only.",
          },
        ],
      });
    c = report(1);
    assert.throws(() => f.submit(c), /Fails entered target/);
    c = report(2);
    assert.throws(() => f.submit(c), /failed results/);
    c = f.store.mutate(f.author, c.id, c.version, "submit", {
      disposition: "The second synthetic build is at the example limit.",
    });
    c = f.store.mutate(f.reviewer, c.id, c.version, "review", {
      decision: "approve",
      note: "Reviewed both synthetic builds for software testing only.",
    });
    assert.equal(c.reviews[0].scope, scope);
    c = f.store.mutate(f.author, c.id, c.version, "save", {});
    const archive = unzipSync(revisionPackage(f.store, c.id).bytes);
    const review = strFromU8(archive["review.txt"]);
    for (const item of ["EXAMPLE", w.subcategory, w.document, w.fixed, scope])
      assert.ok(review.includes(item), item);
    assert.equal(c.revision, 1);
  }
  assert.equal(products.size, 24);
  assert.equal(f.store.revisions().length, 4);
});

test("a project starts empty and uses the author's actual design and target, including zero", async (t) => {
  const f = fixture(t);
  const b = prepareTeamBrief(featured[0], false);
  const start = () => importProposal(f.store, f.author, "tooling", b, []);
  await assert.rejects(start(), /objective/);
  b.request = "Locate the fixture using existing dowels";
  Object.assign(b.workflow, {
    target: "FIX-7",
    baseline: "B",
    current: "Slots",
    proposed: "Two dowels",
    unchanged: "Existing plate",
  });
  Object.assign(b.teamPlan, {
    tradeoff: "Drill new holes",
    other: "Two dowels",
    otherTradeoff: "More parts",
  });
  await assert.rejects(start(), /distinct options/);
  b.teamPlan.other = "Locate with bushings";
  await assert.rejects(start(), /numeric target/);
  Object.assign(b.teamPlan.check, {
    statement: "Misloads",
    unit: "events",
    conditions: "Count failures over twenty reloads.",
    target: 0,
  });
  const c = await start();
  assert.equal(c.content.requirements[0].target, 0);
  assert.equal(c.content.alternatives[0].artifacts[0].after, "Two dowels");
  assert.equal(c.content.alternatives[1].approach, "Locate with bushings");
  assert.deepEqual(c.proposal.sources, []);
  assert.deepEqual(c.content.evidence, []);
});
