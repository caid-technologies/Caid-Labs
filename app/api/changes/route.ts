import { NextRequest, NextResponse } from "next/server";
import {
  SESSION_COOKIE,
  IDENTITY_COOKIE,
  identityConfig,
  requestAccess,
  requestUser,
  verifiedIdentity,
  requireOrigin,
  readJson,
} from "@/lib/changes/http";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { workspaceStore, WorkspaceError } from "@/lib/changes/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const cookieName = SESSION_COOKIE;
const response = (value: unknown, status = 200) =>
  NextResponse.json(value, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
function failure(error: unknown) {
  if (error instanceof WorkspaceError)
    return response({ error: error.message }, error.status);
  console.error("Change workspace request failed:", error);
  return response(
    {
      error:
        "The workspace could not complete this request. No partial revision was saved.",
    },
    500,
  );
}
export async function GET(request: NextRequest) {
  try {
    const store = workspaceStore();
    const { user, identity } = await requestAccess(request, store);
    if (!user)
      return response({
        user: null,
        needsSetup: store.users().length === 0,
        identity: identityConfig(),
        verifiedEmail: identity?.email,
      });
    const id = request.nextUrl.searchParams.get("id");
    const changes = store.list();
    return response({
      user,
      identity: identityConfig(),
      users: store.users(),
      changes,
      heads: Object.fromEntries(
        changes.map((c) => [c.product, store.head(c.product)]),
      ),
      revisions: store.revisions(),
      ...(id ? { events: store.events(id) } : {}),
    });
  } catch (error) {
    return failure(error);
  }
}
export async function POST(request: NextRequest) {
  try {
    requireOrigin(request);
    const expectedOrigin =
      process.env.FORMA_CHANGE_ORIGIN || request.nextUrl.origin;
    const data = await readJson(request);
    const store = workspaceStore();
    const token = request.cookies.get(cookieName)?.value || "";
    const text = (name: string, max = 4000) => {
      const value = data[name];
      if (typeof value !== "string" || value.length > max)
        throw new WorkspaceError(`Invalid ${name}.`);
      return value;
    };
    if (data.action === "supabaseSession") {
      const accessToken = text("accessToken", 3800);
      const identity = await verifiedIdentity(accessToken);
      if (
        store.users().length &&
        !store.identityUser(identity.userId, identity.email)
      )
        throw new WorkspaceError(
          "Ask the workspace owner to add your email as a member.",
          403,
        );
      const result = response({ ok: true });
      result.cookies.set(IDENTITY_COOKIE, accessToken, {
        httpOnly: true,
        sameSite: "strict",
        secure: new URL(expectedOrigin).protocol === "https:",
        path: "/",
        maxAge: 3600,
      });
      return result;
    }
    if (data.action === "logout") {
      store.logout(token);
      const result = response({ ok: true });
      for (const name of [cookieName, IDENTITY_COOKIE])
        result.cookies.set(name, "", { path: "/", maxAge: 0 });
      return result;
    }
    if (data.action === "setup") {
      store.throttle("setup");
      const configured = process.env.FORMA_CHANGE_SETUP_TOKEN;
      const digest = (value: string) =>
        createHash("sha256").update(value).digest();
      if (
        !configured ||
        configured.length < 32 ||
        !timingSafeEqual(digest(text("setupToken")), digest(configured))
      )
        throw new WorkspaceError(
          "Workspace setup needs the setup token configured by the operator.",
          403,
        );
      const identity =
        identityConfig().mode === "supabase"
          ? await verifiedIdentity(
              request.cookies.get(IDENTITY_COOKIE)?.value || "",
            )
          : undefined;
      const name = text("name", 100),
        email = identity?.email || text("email", 200),
        password = identity
          ? randomBytes(32).toString("hex")
          : text("password", 200);
      store.transaction(() => {
        if (store.users().length)
          throw new WorkspaceError(
            "This workspace is already initialized.",
            409,
          );
        store.addUser(name, email, password, "owner");
      });
      return response({ ok: true });
    }
    if (data.action === "login") {
      if (identityConfig().mode !== "local")
        throw new WorkspaceError("Use managed email sign-in.", 403);
      const session = store.login(text("email", 200), text("password", 200));
      const result = response({ ok: true });
      result.cookies.set(cookieName, session, {
        httpOnly: true,
        sameSite: "strict",
        secure: new URL(expectedOrigin).protocol === "https:",
        path: "/",
        maxAge: 8 * 3600,
      });
      return result;
    }
    const user = await requestUser(request, store);
    if (!user)
      throw new WorkspaceError("Sign in to access the change workspace.", 401);
    if (data.action === "addUser") {
      if (user.role !== "owner")
        throw new WorkspaceError(
          "Only the workspace owner can add reviewers.",
          403,
        );
      return response(
        {
          user: store.addUser(
            text("name", 100),
            text("email", 200),
            identityConfig().mode === "supabase"
              ? randomBytes(32).toString("hex")
              : text("password", 200),
          ),
        },
        201,
      );
    }
    try {
      if (data.action === "create") {
        if (
          data.baseline !== undefined &&
          (!Number.isSafeInteger(data.baseline) || Number(data.baseline) < 0)
        )
          throw new WorkspaceError("Choose a valid product baseline.");
        return response(
          {
            change: store.create(
              user,
              text("product", 80),
              data.content,
              undefined,
              [],
              undefined,
              data.baseline as number | undefined,
            ),
          },
          201,
        );
      }
      if (!Number.isSafeInteger(data.version) || Number(data.version) < 1)
        throw new WorkspaceError("A valid record version is required.");
      return response({
        change: store.mutate(
          user,
          text("id", 80),
          Number(data.version),
          text("action", 30),
          data,
        ),
      });
    } catch (error) {
      if (error instanceof WorkspaceError) throw error;
      if (error instanceof Error && !("code" in error))
        throw new WorkspaceError(error.message);
      throw error;
    }
  } catch (error) {
    return failure(error);
  }
}
