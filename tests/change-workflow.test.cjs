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
