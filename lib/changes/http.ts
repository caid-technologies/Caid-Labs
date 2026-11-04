import { createIdentityVerifier } from "../../workspace/server/identity.mjs";
import type { NextRequest } from "next/server";
import { workspaceStore, WorkspaceError } from "./store";

export const SESSION_COOKIE = "caid_workspace_session";
export const IDENTITY_COOKIE = "caid_identity_session";
export function identityConfig() {
  const url = process.env.SUPABASE_URL;
  const publishableKey = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!!url !== !!publishableKey)
    throw new WorkspaceError(
      "Configure both Supabase URL and publishable key.",
      503,
    );
  if (publishableKey) {
    let legacyRole: string | undefined;
    try {
      legacyRole = JSON.parse(
        Buffer.from(publishableKey.split(".")[1] || "", "base64url").toString(),
      ).role;
    } catch {}
    if (!publishableKey.startsWith("sb_publishable_") && legacyRole !== "anon")
      throw new WorkspaceError(
        "Use a Supabase publishable or legacy anon key. Secret keys must not be used here.",
        503,
      );
  }
  return url && publishableKey
    ? { mode: "supabase" as const, url, publishableKey }
    : { mode: "local" as const };
}
export async function verifiedIdentity(token: string) {
  const config = identityConfig();
  if (config.mode !== "supabase")
    throw new WorkspaceError("Managed sign-in is not configured.", 503);
  try {
    return await createIdentityVerifier(config)(`Bearer ${token}`);
  } catch {
    throw new WorkspaceError(
      "Your sign-in has expired or could not be verified. Sign in again.",
      401,
    );
  }
}
export async function requestAccess(
  request: NextRequest,
  store = workspaceStore(),
) {
  if (identityConfig().mode === "local")
    return {
      user: store.user(request.cookies.get(SESSION_COOKIE)?.value || ""),
      identity: undefined,
    };
  const token = request.cookies.get(IDENTITY_COOKIE)?.value;
  if (!token) return { user: undefined, identity: undefined };
  const identity = await verifiedIdentity(token);
  const user = store.identityUser(identity.userId, identity.email);
  if (!user && store.users().length)
    throw new WorkspaceError(
      "Ask the workspace owner to add your email as a member.",
      403,
    );
  return { user, identity };
}
export async function requestUser(
  request: NextRequest,
  store = workspaceStore(),
) {
  return (await requestAccess(request, store)).user;
}
export async function requireUser(request: NextRequest) {
  const store = workspaceStore();
  const user = await requestUser(request, store);
  if (!user) throw new WorkspaceError("Sign in to access this workspace.", 401);
  return { store, user };
}
export function requireOrigin(request: NextRequest) {
  if (
    request.headers.get("origin") !==
    (process.env.FORMA_CHANGE_ORIGIN || request.nextUrl.origin)
  )
    throw new WorkspaceError(
      "Request origin does not match the workspace.",
      403,
    );
}
export async function readJson(
  request: NextRequest,
  limit = 128000,
): Promise<Record<string, unknown>> {
  if (!request.headers.get("content-type")?.startsWith("application/json"))
    throw new WorkspaceError("Send JSON.", 415);
  const reader = request.body?.getReader();
  if (!reader) throw new WorkspaceError("Missing request.");
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > limit) {
      await reader.cancel();
      throw new WorkspaceError("Request is too large.", 413);
    }
    chunks.push(value);
  }
  try {
    const value = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    if (!value || typeof value !== "object" || Array.isArray(value))
      throw new Error();
    return value;
  } catch {
    throw new WorkspaceError("Invalid JSON request.");
  }
}
