import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";
import { spawn } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer } from "node:net";
import { createServer as createHttpServer } from "node:http";
import { randomBytes } from "node:crypto";
import { verifyHardwareTeam } from "./verify-hardware-team.mjs";
const dir = await mkdtemp(join(tmpdir(), "forma-http-test-"));
const socket = createServer();
await new Promise((resolve) => socket.listen(0, "127.0.0.1", resolve));
const port = socket.address().port;
await new Promise((resolve) => socket.close(resolve));
const origin = `http://127.0.0.1:${port}`;
const setupToken = randomBytes(32).toString("hex");
const server = spawn(
  process.execPath,
  [
    "scripts/start.mjs",
    "--hostname",
    "127.0.0.1",
    "--port",
    String(port),
  ],
  {
    env: {
      ...process.env,
      VERCEL: "",
      ANTHROPIC_API_KEY:"",
      SUPABASE_URL:"",
      SUPABASE_PUBLISHABLE_KEY:"",
      FORMA_CHANGE_DB: join(dir, "test.sqlite"),
      FORMA_CHANGE_SETUP_TOKEN: setupToken,
      FORMA_CHANGE_ORIGIN: origin,
    },
    stdio: ["ignore", "pipe", "pipe"],
  },
);
let log = "";
for (const stream of [server.stdout, server.stderr])
  stream.on("data", (data) => {
    log = (log + data).slice(-8000);
  });
async function call(data, cookie = "", customOrigin = origin, targetOrigin = origin) {
  const res = await fetch(`${targetOrigin}${data.action === "importProposal" ? "/api/changes/proposals" : "/api/changes"}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: customOrigin,
      Cookie: cookie,
    },
    body: JSON.stringify(data),
  });
  return {
    status: res.status,
    data: await res.json(),
    cookie: res.headers.get("set-cookie")?.split(";")[0],
  };
}
async function verifyManagedIdentity() {
  const identities=new Map([
    ['owner-token',{id:'11111111-1111-4111-8111-111111111111',email:'managed-owner@example.test',email_confirmed_at:'2026-11-04'}],
    ['member-token',{id:'22222222-2222-4222-8222-222222222222',email:'managed-member@example.test',email_confirmed_at:'2026-11-04'}],
    ['outsider-token',{id:'33333333-3333-4333-8333-333333333333',email:'outsider@example.test',email_confirmed_at:'2026-11-04',user_metadata:{role:'owner'}}],
  ]);
  const issuer=createHttpServer(async (request,response)=>{
    if (request.url?.startsWith('/auth/v1/token') && request.method==='POST') {
      let body='';
      for await (const chunk of request) body+=chunk;
      const credentials=JSON.parse(body);
      const valid=credentials.email==='managed-owner@example.test' && credentials.password==='test-only-password';
      response.writeHead(valid?200:400,{'Content-Type':'application/json'});
      response.end(JSON.stringify(valid?{
        access_token:'owner-token',refresh_token:'test-only-refresh',expires_in:3600,token_type:'bearer',user:identities.get('owner-token'),
      }:{code:'invalid_credentials',message:'Invalid login credentials'}));
      return;
    }
    const token=request.headers.authorization?.replace('Bearer ','');
    const identity=identities.get(token);
    response.writeHead(identity?200:401,{'Content-Type':'application/json'});
    response.end(JSON.stringify(identity || {message:'Invalid session'}));
  });
  await new Promise(resolve=>issuer.listen(0,'127.0.0.1',resolve));
  const temporary=createServer();
  await new Promise(resolve=>temporary.listen(0,'127.0.0.1',resolve));
  const managedPort=temporary.address().port;
  await new Promise(resolve=>temporary.close(resolve));
  const managedOrigin=`http://127.0.0.1:${managedPort}`;
  const managed=spawn(process.execPath,['scripts/start.mjs','--hostname','127.0.0.1','--port',String(managedPort)],{
    env:{...process.env,VERCEL:'',ANTHROPIC_API_KEY:'',FORMA_CHANGE_DB:join(dir,'managed.sqlite'),FORMA_CHANGE_ORIGIN:managedOrigin,FORMA_CHANGE_SETUP_TOKEN:setupToken,SUPABASE_URL:`http://127.0.0.1:${issuer.address().port}`,SUPABASE_PUBLISHABLE_KEY:'sb_publishable_test-only'},stdio:['ignore','pipe','pipe'],
  });
  let output='';
  managed.stdout.on('data',data=>{output=(output+data).slice(-4000);});managed.stderr.on('data',data=>{output=(output+data).slice(-4000);});
  const send=(data,cookie='')=>call(data,cookie,managedOrigin,managedOrigin);
  try {
    let ready=false;
    for(let i=0;i<80;i++){
      try {ready=(await fetch(`${managedOrigin}/api/changes`)).ok;}catch{}
      if(ready)break;
      if(managed.exitCode!==null)throw new Error(output);
      await new Promise(resolve=>setTimeout(resolve,100));
    }
    assert.ok(ready,output);
    const unsigned=await (await fetch(`${managedOrigin}/api/changes`)).json();
    assert.equal(unsigned.needsSetup,true);
    assert.equal(unsigned.verifiedEmail,undefined);
    for (const [path, expected] of [
      ['/auth/login', ['type="email"','type="password"','/auth/sign-up','/auth/forgot-password']],
      ['/auth/sign-up', ['id="repeat-password"','/auth/login']],
      ['/auth/forgot-password', ['Send reset email','type="email"']],
      ['/auth/update-password', ['New password','Save new password']],
      ['/auth/sign-up-success', ['Check your email to confirm']],
    ]) {
      const page=await fetch(`${managedOrigin}${path}`);
      assert.equal(page.status,200,path);
      const html=await page.text();
      for(const text of expected)assert.ok(html.includes(text),`${path}: ${text}`);
      assert.ok(!html.includes(setupToken),`${path}: private bootstrap token`);
    }
    const authClient=createClient(`http://127.0.0.1:${issuer.address().port}`,'sb_publishable_test-only',{
      auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},
    });
    const rejected=await authClient.auth.signInWithPassword({email:'managed-owner@example.test',password:'wrong'});
    assert.ok(rejected.error);
    const login=await authClient.auth.signInWithPassword({email:'managed-owner@example.test',password:'test-only-password'});
    assert.equal(login.error,null);
    assert.equal(login.data.user.email,'managed-owner@example.test');

    assert.equal((await send({action:'setup',setupToken,name:'Unverified owner'})).status,401);
    assert.equal((await send({action:'supabaseSession',accessToken:'forged'})).status,401);
    const session=await send({action:'supabaseSession',accessToken:login.data.session.access_token});
    assert.equal(session.status,200,JSON.stringify(session.data));
    const verified=await (await fetch(`${managedOrigin}/api/changes`,{headers:{Cookie:session.cookie}})).json();
    assert.equal(verified.needsSetup,true);
    assert.equal(verified.user,null);
    assert.equal(verified.verifiedEmail,'managed-owner@example.test');
    assert.ok(!JSON.stringify(verified).includes('owner-token'));
    assert.equal((await send({action:'setup',setupToken,name:'Managed owner'},session.cookie)).status,200);
    const initialized=await (await fetch(`${managedOrigin}/api/changes`,{headers:{Cookie:session.cookie}})).json();
    assert.equal(initialized.user.email,'managed-owner@example.test');
    assert.equal(initialized.user.role,'owner');
    assert.equal((await send({action:'login',email:'managed-owner@example.test',password:'irrelevant'})).status,403);
    assert.equal((await send({action:'supabaseSession',accessToken:'outsider-token'})).status,403);
    assert.equal((await send({action:'supabaseSession',accessToken:'member-token'})).status,403);
    assert.equal((await send({action:'addUser',name:'Managed member',email:'managed-member@example.test'},session.cookie)).status,201);
    const member=await send({action:'supabaseSession',accessToken:'member-token'});assert.equal(member.status,200);
    const status=await fetch(`${managedOrigin}/api/analysis/status`,{headers:{Cookie:member.cookie}});assert.equal(status.status,200);
    assert.equal((await send({action:'addUser',name:'Escalation',email:'escalation@example.test'},member.cookie)).status,403);
    identities.delete('member-token');
    assert.equal((await fetch(`${managedOrigin}/api/analysis/status`,{headers:{Cookie:member.cookie}})).status,401);
    console.log('Managed identity HTTP checks passed: upstream auth pages, SDK password sign-in, remote verification, allowed membership, metadata isolation, shared API identity, revoked token, and local-password bypass rejection. Test issuer only; no emails or real Supabase calls.');
  } finally {
    if(managed.exitCode===null){managed.kill('SIGTERM');await new Promise(resolve=>managed.once('close',resolve));}
    await new Promise(resolve=>issuer.close(resolve));
  }
}
try {
  let ready = false;
  for (let i = 0; i < 60; i++) {
    try {
      ready = (await fetch(`${origin}/api/changes`)).ok;
    } catch {
      /* wait for server */
    }
    if (ready) break;
    if (server.exitCode !== null) throw new Error(log);
    await new Promise((resolve) => setTimeout(resolve, 150));
  }
  assert.ok(ready, `Server failed to start. Build the app first. ${log}`);
  const managedOnly=await fetch(`${origin}/auth/login`,{redirect:'manual'});
  assert.equal(managedOnly.status,307);
  assert.equal(new URL(managedOnly.headers.get('location'),origin).pathname,'/changes');

  const health=await (await fetch(`${origin}/api/health`)).json();
  assert.equal(health.runtime,'unified-next');assert.ok(Number.isFinite(health.artifacts));
  assert.equal((await call({ action: "create" })).status, 401);
  assert.equal(
    (
      await call(
        { action: "login", email: "test@example.test", password: "wrong" },
        "",
        "https://untrusted.example",
      )
    ).status,
    403,
  );
  assert.equal(
    (
      await call({
        action: "setup",
        setupToken: "wrong",
        name: "Test author",
        email: "author@example.test",
        password: "author-test-password",
      })
    ).status,
    403,
  );
  assert.equal(
    (
      await call({
        action: "setup",
        setupToken,
        name: "Test author",
        email: "author@example.test",
        password: "author-test-password",
      })
    ).status,
    200,
  );
  const login = await call({
    action: "login",
    email: "author@example.test",
    password: "author-test-password",
  });
  assert.equal(login.status, 200);
  const reviewer = await call(
    {
      action: "addUser",
      name: "Test electrical reviewer",
      email: "reviewer@example.test",
      password: "reviewer-test-password",
    },
    login.cookie,
  );
  assert.equal(reviewer.status, 201);
  const content = {
    title: "Verification only — payload upgrade",
    request:
      "Test fixture, not engineering evidence. Rover C drawing C-01: target 10.4 kg payload at a 5 degree slope for 30 minutes.",
    requirements: [
      {
        id: "payload",
        statement: "Payload capacity",
        target: 10.4,
        operator: ">=",
        unit: "kg",
        conditions: "5 degree slope; 30 minute duty cycle",
      },
    ],
    alternatives: [
      {
        id: "motor",
        title: "Upgrade motor",
        approach: "Increase motor capacity",
        tradeoffs: "Higher current; 120 g added mass; dynamic loads untested",
        artifacts: [{ id: "MOTOR", before: "M1", after: "M2" }],
      },
      {
        id: "keep",
        title: "Keep baseline",
        approach: "Reduce slope",
        tradeoffs: "Cannot meet requested operating condition",
        artifacts: [],
      },
    ],
    selectedAlternative: "motor",
    selectionReason:
      "Accept current and mass increase for capacity; physical verification still needed.",
    evidence: [
      {
        id: "calc",
        requirementId: "payload",
        kind: "calculation",
        result: 11,
        source: "TEST-FIXTURE calculation C1, revision 1, section 2",
        method: "Synthetic static torque calculation for UI testing",
        limitations: "Synthetic result. Not an actual engineering calculation.",
      },
    ],
    reviewerIds: [reviewer.data.user.id],
  };
  const c = await call(
    { action: "create", product: "verification-rover", content },
    login.cookie,
  );
  assert.equal(c.status, 201);
  assert.equal(
    (
      await call(
        { action: "save", id: c.data.change.id, version: 1 },
        login.cookie,
      )
    ).status,
    400,
  );
  const s = await call(
    { action: "submit", id: c.data.change.id, version: 1 },
    login.cookie,
  );
  assert.equal(s.status, 200);
  assert.equal(
    (
      await call(
        { action: "edit", id: c.data.change.id, version: 1, content },
        login.cookie,
      )
    ).status,
    409,
  );
  assert.equal(
    (
      await call(
        {
          action: "review",
          id: c.data.change.id,
          version: 2,
          decision: "approve",
          note: "Self approval",
        },
        login.cookie,
      )
    ).status,
    403,
  );
  const reviewerLogin = await call({
    action: "login",
    email: "reviewer@example.test",
    password: "reviewer-test-password",
  });
  assert.equal(reviewerLogin.status, 200);
  assert.equal(
    (
      await call(
        {
          action: "addUser",
          name: "Escalation",
          email: "escalation@example.test",
          password: "not-allowed-password",
        },
        reviewerLogin.cookie,
      )
    ).status,
    403,
  );
  const approved = await call(
    {
      action: "review",
      id: c.data.change.id,
      version: 2,
      decision: "approve",
      note: "Synthetic HTTP verification only.",
    },
    reviewerLogin.cookie,
  );
  assert.equal(approved.status, 200);
  const saved = await call(
    {
      action: "save",
      id: c.data.change.id,
      version: approved.data.change.version,
    },
    login.cookie,
  );
  assert.equal(saved.status, 200);
  assert.equal(saved.data.change.status, "saved");
  assert.equal(
    (
      await call(
        {
          action: "save",
          id: c.data.change.id,
          version: approved.data.change.version,
        },
        login.cookie,
      )
    ).status,
    409,
  );
  const snapshot = await (
    await fetch(`${origin}/api/changes?id=${c.data.change.id}`, {
      headers: { Cookie: login.cookie },
    })
  ).json();
  assert.equal(snapshot.revisions.length, 1);
  assert.equal(snapshot.revisions[0].artifacts.MOTOR, "M2");
  assert.equal(snapshot.events.length, 4);
  assert.equal(
    (
      await call(
        {
          action: "edit",
          id: c.data.change.id,
          version: saved.data.change.version,
          content,
        },
        login.cookie,
      )
    ).status,
    409,
  );
  assert.equal(
    (
      await call(
        { action: "create", padding: "x".repeat(130000) },
        login.cookie,
      )
    ).status,
    413,
  );
  const api = async (path,cookie='',options={}) => fetch(`${origin}${path}`,{...options,headers:{Origin:origin,Cookie:cookie,'Content-Type':'application/json',...options.headers}});
  for (const path of ['/api/products','/api/sources?change=unknown&source=unknown','/api/analysis/status','/api/inference/status']) assert.equal((await api(path)).status,401,path);
  assert.equal((await api('/api/analysis/status',login.cookie)).status,200);
  assert.equal((await api('/api/analysis/runs/unknown',reviewerLogin.cookie)).status,404);
  assert.equal((await api('/api/analysis/runs',login.cookie,{method:'POST',headers:{'idempotency-key':'test-request-123456789'},body:'{}'})).status,400);
  assert.equal((await api('/api/analysis/runs',login.cookie,{method:'POST',headers:{'idempotency-key':'test-request-123456789'},body:JSON.stringify({objective:'Inspect the motor mount',sources:[]})})).status,503);
  const products=await (await api('/api/products',reviewerLogin.cookie)).json();
  assert.equal(products.products[0].revision,saved.data.change.revision);
  assert.equal(products.products[0].items.find(i=>i.id==='MOTOR').description,'M2');
  const now=new Date().toISOString();
  const text='The motor should be tested under load.';
  const brief={id:randomBytes(16).toString('hex'),title:'Cooling proposal',request:'Review motor cooling',createdAt:now,updatedAt:now,sources:[{id:'guide',name:'guide.txt',kind:'text',mime:'text/plain',size:text.length,text:'forged text',note:'Check cooling',status:'ready'}],observations:[],nextSteps:[]};
  const imported=await call({action:'importProposal',product:'cooling',brief,sources:[{id:'guide',name:'guide.txt',kind:'text',mime:'text/plain',data:Buffer.from(text).toString('base64'),text:'forged'}]},login.cookie);
  assert.equal(imported.status,201,JSON.stringify(imported.data));
  assert.equal(imported.data.change.content.evidence.length,0);
  const original=await api(`/api/sources?change=${imported.data.change.id}&source=guide`,reviewerLogin.cookie);
  assert.equal(original.status,200);assert.equal(await original.text(),text);
  assert.equal((await call({action:'submit',id:imported.data.change.id,version:1},login.cookie)).status,400);
  const localPage=await fetch(`${origin}/workspace`);assert.equal(localPage.status,200);assert.ok((await localPage.text()).includes('Objectives'));
  const exercise = await verifyHardwareTeam({ api, call, author: login.cookie });
  if (process.argv.includes("--browser")) {
    const { verifyReviewBrowser } = await import("./verify-review-browser.mjs");
    await verifyReviewBrowser({ origin, call, author: login.cookie, ...exercise });
  }
  const logout = await call({ action: "logout" }, login.cookie);
  assert.equal(logout.status, 200);
  assert.equal(
    (await call({ action: "create", product: "rover", content }, login.cookie))
      .status,
    401,
  );
  await verifyManagedIdentity();
  console.log(
    "HTTP verification passed: initialization, CSRF, sessions, permissions, stale writes, review, immutable save, size limit, shared analysis identity, source handoff, canonical graph, and logout.",
  );
} finally {
  if (server.exitCode === null) {
    server.kill("SIGTERM");
    await new Promise((resolve) => server.once("close", resolve));
  }
  await rm(dir, { recursive: true, force: true });
}
