import { PRODUCT_ID_PATTERN } from "../../workspace/src/product-types";
import { ANALYSIS_LIMITS } from "../../workspace/src/analysis-limits";
import { csvNumber, parseCsv } from "../../workspace/src/csv";
import type { AnalysisSource } from "../../workspace/src/analysis-contract";
import { DatabaseSync } from "node:sqlite";
import {
  createHash,
  randomBytes,
  randomUUID,
  scryptSync,
  timingSafeEqual,
} from "node:crypto";
import { chmodSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { mergeGraph } from "./merge-graph";
import {
  assessEvidence,
  blockers,
  designChanged,
  needsResponse,
  parseContent,
  type Change,
  type Review,
  type Revision,
  type User,
} from "./model";

export class WorkspaceError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}
const hash = (text: string) => createHash("sha256").update(text).digest("hex");
const now = () => new Date().toISOString();
type Account = User & { password: string };

export class ChangeStore {
  db: DatabaseSync;
  constructor(path: string) {
    if (path !== ":memory:")
      mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
    this.db = new DatabaseSync(path);
    if (path !== ":memory:") chmodSync(path, 0o600);
    this.db
      .exec(`PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000; PRAGMA foreign_keys=ON;
      CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE, role TEXT NOT NULL, password TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS identities (subject TEXT PRIMARY KEY, user_id TEXT NOT NULL UNIQUE REFERENCES users(id));
      CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, user_id TEXT NOT NULL, expires INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS attempts (bucket TEXT PRIMARY KEY, start INTEGER NOT NULL, count INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS changes (id TEXT PRIMARY KEY, data TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS heads (product TEXT PRIMARY KEY, revision INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS revisions (product TEXT NOT NULL, number INTEGER NOT NULL, data TEXT NOT NULL, PRIMARY KEY(product, number));
      CREATE TABLE IF NOT EXISTS source_files (sha256 TEXT PRIMARY KEY, bytes BLOB NOT NULL);
      CREATE TABLE IF NOT EXISTS change_sources (change_id TEXT NOT NULL REFERENCES changes(id), source_id TEXT NOT NULL, mime TEXT NOT NULL, sha256 TEXT NOT NULL REFERENCES source_files(sha256), PRIMARY KEY(change_id,source_id));
      CREATE VIEW IF NOT EXISTS sources AS SELECT s.change_id,s.source_id,s.mime,f.bytes,f.sha256 FROM change_sources s JOIN source_files f ON s.sha256=f.sha256;
      CREATE TABLE IF NOT EXISTS imports (user_id TEXT NOT NULL, brief_id TEXT NOT NULL, digest TEXT NOT NULL, change_id TEXT NOT NULL, PRIMARY KEY(user_id,brief_id));
      CREATE TABLE IF NOT EXISTS events (id INTEGER PRIMARY KEY AUTOINCREMENT, change_id TEXT NOT NULL, actor TEXT NOT NULL, action TEXT NOT NULL, at TEXT NOT NULL, version INTEGER NOT NULL);
    `);
  }
  transaction<T>(fn: () => T): T {
    this.db.exec("BEGIN IMMEDIATE");
    try {
      const result = fn();
      this.db.exec("COMMIT");
      return result;
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
  }
  users(): User[] {
    return this.db
      .prepare("SELECT id, name, email, role FROM users ORDER BY name")
      .all() as User[];
  }
  addUser(
    name: string,
    email: string,
    password: string,
    role: User["role"] = "reviewer",
  ): User {
    if (
      !name?.trim() ||
      name.length > 100 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      email.length > 200 ||
      password.length < 12 ||
      password.length > 200
    )
      throw new WorkspaceError(
        "Provide a name, valid email, and a password of 12–200 characters.",
      );
    const salt = randomBytes(16).toString("hex");
    const encoded = `${salt}:${scryptSync(password, salt, 64).toString("hex")}`;
    const user = {
      id: randomUUID(),
      name: name.trim(),
      email: email.toLowerCase().trim(),
      role,
    };
    if (this.db.prepare("SELECT id FROM users WHERE email=?").get(user.email))
      throw new WorkspaceError("This email already has an account.");
    this.db
      .prepare("INSERT INTO users VALUES (?, ?, ?, ?, ?)")
      .run(user.id, user.name, user.email, role, encoded);
    return user;
  }
  identityUser(subject: string, email: string): User | undefined {
    return this.transaction(() => {
      const bound = this.db
        .prepare(
          "SELECT u.id,u.name,u.email,u.role FROM users u JOIN identities i ON u.id=i.user_id WHERE i.subject=?",
        )
        .get(subject) as User | undefined;
      if (bound) return bound;
      const user = this.users().find(
        (u) => u.email === email.trim().toLowerCase(),
      );
      if (!user) return undefined;
      if (
        this.db
          .prepare("SELECT subject FROM identities WHERE user_id=?")
          .get(user.id)
      )
        throw new WorkspaceError(
          "This member is linked to another identity. Ask the workspace owner.",
          403,
        );
      this.db
        .prepare("INSERT INTO identities VALUES (?,?)")
        .run(subject, user.id);
      return user;
    });
  }
  throttle(bucket: string) {
    const at = Date.now();
    this.db.prepare("DELETE FROM attempts WHERE start < ?").run(at - 900000);
    this.db
      .prepare(
        "INSERT INTO attempts VALUES (?, ?, 1) ON CONFLICT(bucket) DO UPDATE SET count=count+1",
      )
      .run(bucket, at);
    const row = this.db
      .prepare("SELECT count FROM attempts WHERE bucket=?")
      .get(bucket) as { count: number };
    if (row.count > 30)
      throw new WorkspaceError(
        "Too many sign-in attempts. Try again in 15 minutes.",
        429,
      );
  }
  login(email: string, password: string) {
    this.throttle("login");
    const account = this.db
      .prepare("SELECT * FROM users WHERE email=?")
      .get(email.trim().toLowerCase()) as Account | undefined;
    const [salt, expected] = account?.password.split(":") ?? [
      "unregistered-account",
      "00".repeat(64),
    ];
    const valid = timingSafeEqual(
      scryptSync(password, salt, 64),
      Buffer.from(expected, "hex"),
    );
    if (!account || !valid)
      throw new WorkspaceError("Email or password is incorrect.", 401);
    // A successful sign-in should not exhaust the team's failed-attempt budget.
    this.db
      .prepare(
        "UPDATE attempts SET count = max(count - 1, 0) WHERE bucket = 'login'",
      )
      .run();
    const token = randomBytes(32).toString("hex");
    this.db.prepare("DELETE FROM sessions WHERE expires < ?").run(Date.now());
    this.db
      .prepare("INSERT INTO sessions VALUES (?, ?, ?)")
      .run(hash(token), account.id, Date.now() + 8 * 3600000);
    return token;
  }
  user(token: string): User | undefined {
    return this.db
      .prepare(
        "SELECT u.id,u.name,u.email,u.role FROM users u JOIN sessions s ON u.id=s.user_id WHERE s.token=? AND s.expires>?",
      )
      .get(hash(token), Date.now()) as User | undefined;
  }
  logout(token: string) {
    this.db.prepare("DELETE FROM sessions WHERE token=?").run(hash(token));
  }
  head(product: string) {
    return (
      (
        this.db
          .prepare("SELECT revision FROM heads WHERE product=?")
          .get(product) as { revision: number } | undefined
      )?.revision ?? 0
    );
  }
  list(): Change[] {
    return (
      this.db.prepare("SELECT data FROM changes ORDER BY rowid DESC").all() as {
        data: string;
      }[]
    ).map((r) => JSON.parse(r.data));
  }
  get(id: string): Change {
    const row = this.db
      .prepare("SELECT data FROM changes WHERE id=?")
      .get(id) as { data: string } | undefined;
    if (!row) throw new WorkspaceError("Change not found.", 404);
    return JSON.parse(row.data);
  }
  revisions(): Revision[] {
    return (
      this.db
        .prepare("SELECT data FROM revisions ORDER BY rowid DESC")
        .all() as { data: string }[]
    ).map((r) => JSON.parse(r.data));
  }
  revision(product: string, number: number): Revision | undefined {
    const row = this.db
      .prepare("SELECT data FROM revisions WHERE product=? AND number=?")
      .get(product, number) as { data: string } | undefined;
    return row ? (JSON.parse(row.data) as Revision) : undefined;
  }
  manifest(product: string): Record<string, string> {
    return this.revision(product, this.head(product))?.artifacts ?? {};
  }
  checkBaseline(c: Change) {
    if (c.baseline !== this.head(c.product))
      throw new WorkspaceError(
        "The product baseline changed. Rebase and verify the evidence again.",
        409,
      );
    const manifest = this.manifest(c.product);
    const selected = c.content.alternatives.find(
      (a) => a.id === c.content.selectedAlternative,
    );
    for (const artifact of selected?.artifacts || []) {
      if (
        Object.hasOwn(manifest, artifact.id) &&
        artifact.before !== manifest[artifact.id]
      )
        throw new WorkspaceError(
          `${artifact.id}: baseline value must match the saved value (${manifest[artifact.id]}).`,
        );
    }
  }
  events(id: string) {
    return this.db
      .prepare(
        "SELECT actor,action,at,version FROM events WHERE change_id=? ORDER BY id",
      )
      .all(id);
  }
  write(change: Change, actor: User, action: string) {
    this.db
      .prepare(
        "INSERT INTO changes VALUES (?, ?) ON CONFLICT(id) DO UPDATE SET data=excluded.data",
      )
      .run(change.id, JSON.stringify(change));
    this.db
      .prepare(
        "INSERT INTO events(change_id,actor,action,at,version) VALUES (?,?,?,?,?)",
      )
      .run(change.id, actor.id, action, now(), change.version);
    return change;
  }
  create(
    actor: User,
    product: string,
    content: unknown,
    proposal?: import("../../workspace/src/domain").Brief,
    sourceFiles: {
      id: string;
      mime: string;
      data: string;
      sha256?: string;
    }[] = [],
    importKey?: { briefId: string; digest: string },
    expectedBaseline?: number,
  ): Change {
    if (!PRODUCT_ID_PATTERN.test(product))
      throw new WorkspaceError(
        "Use a product ID containing letters, numbers, dashes, or underscores.",
      );
    return this.transaction(() => {
      if (importKey) {
        const previous = this.db
          .prepare(
            "SELECT digest,change_id FROM imports WHERE user_id=? AND brief_id=?",
          )
          .get(actor.id, importKey.briefId) as
          | { digest: string; change_id: string }
          | undefined;
        if (previous) {
          if (previous.digest !== importKey.digest)
            throw new WorkspaceError(
              "This draft has already been shared. Continue editing its shared change.",
              409,
            );
          return this.get(previous.change_id);
        }
      }
      if (
        expectedBaseline !== undefined &&
        expectedBaseline !== this.head(product)
      )
        throw new WorkspaceError(
          "The product baseline changed. Open its latest graph before sharing this proposal.",
          409,
        );
      const parsed = parseContent(content);
      const baseline = this.revision(product, this.head(product));
      if (baseline?.snapshot.content.graph)
        parsed.graph ??= baseline.snapshot.content.graph;
      if (!proposal && baseline?.snapshot.proposal)
        proposal = {
          ...baseline.snapshot.proposal,
          generation: `Baseline source context from revision ${baseline.number}. ${baseline.snapshot.proposal.generation || ""}`,
        };
      this.checkReviewers(parsed.reviewerIds, actor.id);
      const at = now();
      const change = this.write(
        {
          id: randomUUID(),
          ...(proposal ? { proposal } : {}),
          product,
          baseline: this.head(product),
          authorId: actor.id,
          authorName: actor.name,
          version: 1,
          status: "draft",
          content: parsed,
          reviews: [],
          createdAt: at,
          updatedAt: at,
        },
        actor,
        "created",
      );
      for (const source of sourceFiles) {
        const bytes = Buffer.from(source.data, "base64");
        const sha256 = createHash("sha256").update(bytes).digest("hex");
        const prior =
          baseline &&
          (this.db
            .prepare(
              "SELECT sha256 FROM change_sources WHERE change_id=? AND source_id=?",
            )
            .get(baseline.changeId, source.id) as
            | { sha256: string }
            | undefined);
        if (prior && prior.sha256 !== sha256)
          throw new WorkspaceError(
            "Source identity changed. Reattach the changed file with a new source ID.",
          );
        this.db
          .prepare("INSERT OR IGNORE INTO source_files VALUES (?,?)")
          .run(sha256, bytes);
        this.db
          .prepare("INSERT INTO change_sources VALUES (?,?,?,?)")
          .run(change.id, source.id, source.mime, sha256);
      }
      // Reports are evidence for one change only. Only design references carry over.
      if (!sourceFiles.length && baseline) {
        const inherit = this.db.prepare(
          "INSERT INTO change_sources SELECT ?,source_id,mime,sha256 FROM change_sources WHERE change_id=? AND source_id=?",
        );
        for (const source of baseline.snapshot.proposal?.sources ?? [])
          inherit.run(change.id, baseline.changeId, source.id);
      }
      this.checkSources(change, parsed);
      if (importKey)
        this.db
          .prepare("INSERT INTO imports VALUES (?,?,?,?)")
          .run(actor.id, importKey.briefId, importKey.digest, change.id);
      return change;
    });
  }
  private checkSources(change: Change, content: Change["content"]) {
    const { graph } = content;
    const ids = new Set(
      (
        this.db
          .prepare("SELECT source_id FROM change_sources WHERE change_id=?")
          .all(change.id) as { source_id: string }[]
      ).map((row) => row.source_id),
    );
    const tables = new Map<string, string[][]>();
    for (const e of content.evidence) {
      if (
        e.sourceId &&
        (!ids.has(e.sourceId) ||
          !(
            change.proposal?.sources.some((s) => s.id === e.sourceId) ||
            change.reports?.some((s) => s.id === e.sourceId)
          ))
      )
        throw new WorkspaceError(
          "Evidence must link to an original file on this change.",
        );
      if (e.csvCell && e.sourceId) {
        let rows = tables.get(e.sourceId);
        if (!rows) {
          const file = [
            ...(change.reports ?? []),
            ...(change.proposal?.sources ?? []),
          ].find((f) => f.id === e.sourceId);
          const record = this.db
            .prepare(
              "SELECT mime,bytes FROM sources WHERE change_id=? AND source_id=?",
            )
            .get(change.id, e.sourceId) as
            | { mime: string; bytes: Uint8Array }
            | undefined;
          if (
            !record ||
            !file ||
            record.mime !== "text/csv" ||
            record.bytes.length > 4 * ANALYSIS_LIMITS.textCharacters ||
            createHash("sha256").update(record.bytes).digest("hex") !==
              file.sha256
          )
            throw new WorkspaceError(
              "Select a verified CSV file on this change.",
            );
          rows = parseCsv(
            new TextDecoder("utf-8", { fatal: true }).decode(record.bytes),
          );
          tables.set(e.sourceId, rows);
        }
        if (csvNumber(rows, e.csvCell) !== e.result)
          throw new WorkspaceError(
            "The entered result does not match the selected CSV cell. Check the row and column.",
          );
      }
    }
    if (!graph) return;
    for (const item of [...graph.items, ...graph.links])
      if (
        item.sourceIds?.some(
          (id) =>
            !ids.has(id) || change.reports?.some((report) => report.id === id),
        )
      )
        throw new WorkspaceError(
          "Product graph refers to missing source evidence.",
        );
  }
  reportDraft(actor: User, id: string, version: number) {
    const change = this.get(id);
    if (actor.id !== change.authorId)
      throw new WorkspaceError("Only the author can attach a report.", 403);
    if (change.version !== version || change.status !== "draft")
      throw new WorkspaceError(
        "Reload the change and save a draft before attaching reports.",
        409,
      );
    return change;
  }
  attachReport(actor: User, id: string, version: number, file: AnalysisSource) {
    return this.transaction(() => {
      const change = this.reportDraft(actor, id, version);
      const bytes = Buffer.from(file.data, "base64");
      const sha256 = createHash("sha256").update(bytes).digest("hex");
      const reports = (change.reports ??= []);
      if (reports.some((r) => r.sha256 === sha256)) return change;
      if (
        !bytes.length ||
        bytes.length > ANALYSIS_LIMITS.fileBytes ||
        reports.length >= ANALYSIS_LIMITS.sources ||
        reports.reduce((n, r) => n + r.size, bytes.length) >
          ANALYSIS_LIMITS.totalBytes
      )
        throw new WorkspaceError(
          "Keep reports to eight files and 24 MB total per change.",
          413,
        );
      const sourceId = randomUUID();
      this.db
        .prepare("INSERT OR IGNORE INTO source_files VALUES (?,?)")
        .run(sha256, bytes);
      this.db
        .prepare("INSERT INTO change_sources VALUES (?,?,?,?)")
        .run(id, sourceId, file.mime, sha256);
      reports.push({
        id: sourceId,
        name: file.name,
        size: bytes.length,
        sha256,
      });
      change.version += 1;
      change.updatedAt = now();
      return this.write(change, actor, "attached report");
    });
  }
  private resetReview(c: Change) {
    if (c.reviews.length) {
      c.previousRounds ??= [];
      c.previousRounds.push({ baseline: c.baseline, reviews: c.reviews });
    }
    c.reviews = [];
    delete c.submittedVersion;
    c.status = "draft";
  }
  private replaceContent(c: Change, content: Change["content"]) {
    // Keep negative test records even if the author replaces the entire design.
    // Only the previous server record can enter this history.
    for (const evidence of c.content.evidence) {
      const requirement = c.content.requirements.find(
        (r) => r.id === evidence.requirementId,
      );
      if (
        !requirement ||
        assessEvidence(requirement, evidence).status !== "failed"
      )
        continue;
      if (content.evidence.some((e) => isDeepStrictEqual(e, evidence)))
        continue;
      (c.supersededFailures ??= []).push({
        baseline: c.baseline,
        version: c.version,
        requirement,
        evidence,
      });
    }
    c.content = content;
    this.resetReview(c);
  }
  private rebase(c: Change) {
    const current = this.revision(c.product, this.head(c.product));
    if (!current || c.baseline === current.number)
      throw new WorkspaceError(
        "This change is already on the latest revision.",
        409,
      );
    const base = this.revision(c.product, c.baseline);
    const sources = (change?: Change) =>
      new Map(change?.proposal?.sources.map((s) => [s.id, s.sha256]) ?? []);
    // Do not switch a draft's underlying documents without the author's review.
    if (
      !isDeepStrictEqual(sources(base?.snapshot), sources(current.snapshot)) &&
      !isDeepStrictEqual(sources(c), sources(current.snapshot))
    )
      throw new WorkspaceError(
        "The baseline source files changed. Start from the latest graph to review the new originals. This draft is unchanged.",
        409,
      );
    try {
      const graph = mergeGraph(
        base?.snapshot.content.graph,
        c.content.graph,
        current.snapshot.content.graph,
      );
      this.replaceContent(
        c,
        parseContent({ ...c.content, graph, evidence: [] }),
      );
    } catch (error) {
      throw new WorkspaceError(
        error instanceof Error ? error.message : "Graph conflict.",
        409,
      );
    }
    this.checkSources(c, c.content);
    c.baseline = current.number;
  }
  checkReviewers(ids: string[], author: string) {
    const users = this.users();
    if (ids.some((id) => id === author || !users.some((u) => u.id === id)))
      throw new WorkspaceError(
        "Assign existing reviewers other than the author.",
      );
  }
  mutate(
    actor: User,
    id: string,
    version: number,
    action: string,
    payload: Record<string, unknown>,
  ): Change {
    return this.transaction(() => {
      const c = this.get(id);
      if (version !== c.version)
        throw new WorkspaceError(
          "This change was updated elsewhere. Refresh to see the latest version.",
          409,
        );
      if (c.status === "saved")
        throw new WorkspaceError(
          "Saved revisions are immutable. Start a new change.",
          409,
        );
      if (action !== "review" && actor.id !== c.authorId)
        throw new WorkspaceError(
          "Only the author can edit, submit, rebase, or save this change.",
          403,
        );
      if (action === "edit") {
        const content = parseContent(payload.content);
        this.checkReviewers(content.reviewerIds, c.authorId);
        this.checkSources(c, content);
        if (designChanged(c.content, content) && c.content.evidence.length) {
          if (
            content.evidence.some(
              (e) =>
                !c.content.evidence.some((old) => isDeepStrictEqual(old, e)),
            )
          )
            throw new WorkspaceError(
              "Save the design first, then add fresh evidence. No changes were saved.",
            );
          content.evidence = [];
        }
        this.replaceContent(c, content);
      } else if (action === "rebase") {
        this.rebase(c);
      } else if (action === "submit") {
        if (c.status !== "draft")
          throw new WorkspaceError(
            c.status === "changes requested"
              ? "Save your changes before responding to the review."
              : "This change is already in review.",
            409,
          );
        const response =
          typeof payload.response === "string" ? payload.response.trim() : "";
        const disposition =
          typeof payload.disposition === "string"
            ? payload.disposition.trim()
            : "";
        if (response.length > 4000 || disposition.length > 4000)
          throw new WorkspaceError(
            "Shorten each response to 4,000 characters.",
          );
        const issues = blockers(c, response, disposition);
        if (issues.length) throw new WorkspaceError(issues.join(" "));
        this.checkSources(c, c.content);
        this.checkBaseline(c);
        if (needsResponse(c)) {
          for (const round of c.previousRounds ?? [])
            if (
              !round.response &&
              round.reviews.some((r) => r.decision === "request changes")
            )
              round.response = {
                note: response,
                version: c.version,
                at: now(),
              };
        }
        for (const failure of c.supersededFailures ?? [])
          failure.disposition ??= {
            note: disposition,
            version: c.version,
            at: now(),
          };
        c.submittedVersion = c.version + 1;
        c.status = "in review";
      } else if (action === "review") {
        if (
          c.status !== "in review" ||
          !c.content.reviewerIds.includes(actor.id) ||
          c.authorId === actor.id
        )
          throw new WorkspaceError(
            "Only an assigned independent reviewer can review a submitted change.",
            403,
          );
        this.checkBaseline(c);
        if (c.reviews.some((r) => r.userId === actor.id))
          throw new WorkspaceError(
            "Your decision was already recorded in this round.",
            409,
          );
        if (
          payload.decision !== "approve" &&
          payload.decision !== "request changes"
        )
          throw new WorkspaceError("Choose a review decision.");
        if (
          typeof payload.note !== "string" ||
          !payload.note.trim() ||
          payload.note.length > 4000
        )
          throw new WorkspaceError(
            "Record your review rationale and accepted limitations.",
          );
        const review: Review = {
          userId: actor.id,
          name: actor.name,
          ...(c.content.reviewScopes?.[actor.id]
            ? { scope: c.content.reviewScopes[actor.id] }
            : {}),
          decision: payload.decision,
          note: payload.note.trim(),
          at: now(),
          version: c.version,
        };
        c.reviews.push(review);
        if (review.decision === "request changes")
          c.status = "changes requested";
      } else if (action === "save") {
        if (
          c.status !== "in review" ||
          blockers(c).length ||
          !c.content.reviewerIds.every((id) =>
            c.reviews.some((r) => r.userId === id && r.decision === "approve"),
          )
        )
          throw new WorkspaceError(
            "All checks and assigned independent reviews must pass before saving.",
          );
        this.checkBaseline(c);
        this.checkSources(c, c.content);
        c.status = "saved";
        c.authorName ??= actor.name;
        c.revision = c.baseline + 1;
      } else throw new WorkspaceError("Unknown action.");
      c.version += 1;
      c.updatedAt = now();
      if (c.status === "saved") {
        const artifacts = {
          ...this.manifest(c.product),
          ...Object.fromEntries(
            c.content.alternatives
              .find((a) => a.id === c.content.selectedAlternative)!
              .artifacts.map((a) => [a.id, a.after]),
          ),
        };
        const revision: Revision = {
          product: c.product,
          number: c.revision!,
          changeId: c.id,
          at: now(),
          savedBy: actor.id,
          digest: hash(JSON.stringify({ snapshot: c, artifacts })),
          artifacts,
          snapshot: c,
        };
        this.db
          .prepare("INSERT INTO revisions VALUES (?, ?, ?)")
          .run(c.product, c.revision!, JSON.stringify(revision));
        this.db
          .prepare(
            "INSERT INTO heads VALUES (?, ?) ON CONFLICT(product) DO UPDATE SET revision=excluded.revision",
          )
          .run(c.product, c.revision!);
      }
      return this.write(c, actor, action);
    });
  }
}

let singleton: ChangeStore | undefined;
export function workspaceStore() {
  if (
    process.env.VERCEL ||
    (process.env.NODE_ENV === "production" && !process.env.FORMA_CHANGE_DB)
  )
    throw new WorkspaceError(
      "Persistent change storage is not configured. Run this workspace on a Node server with FORMA_CHANGE_DB on a durable volume. The existing sample graph remains available.",
      503,
    );
  return (singleton ??= new ChangeStore(
    process.env.FORMA_CHANGE_DB || `${process.cwd()}/.forma/changes.sqlite`,
  ));
}
