import { afterEach, beforeEach, expect, it, vi } from "vitest";

const sdk = vi.hoisted(() => ({ createClient: vi.fn(() => ({ auth: {} })) }));
vi.mock("@supabase/supabase-js", () => ({ createClient: sdk.createClient }));
const url = "https://identity.example.test";
const key = "sb_publishable_test";

beforeEach(() => {
  vi.resetModules();
  vi.clearAllMocks();
});
afterEach(() => vi.unstubAllGlobals());

it("uses one SDK session across the template forms and workspace", async () => {
  const { identityClient } = await import("./identity-client");
  const [login, workspace] = await Promise.all([
    identityClient(url, key),
    identityClient(url, key),
  ]);
  expect(login).toBe(workspace);
  expect(sdk.createClient).toHaveBeenCalledTimes(1);
  expect(sdk.createClient).toHaveBeenCalledWith(url, key);
});

it("waits for application verification before accepting a provider session", async () => {
  let finish!: (response: Response) => void;
  const send = vi.fn(
    () =>
      new Promise<Response>((resolve) => {
        finish = resolve;
      }),
  );
  vi.stubGlobal("fetch", send);
  const { shareIdentitySession } = await import("./identity-client");
  let accepted = false;
  const pending = shareIdentitySession({ access_token: "test-session" }).then(
    () => {
      accepted = true;
    },
  );
  expect(accepted).toBe(false);
  expect(send).toHaveBeenCalledWith("/api/changes", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      action: "supabaseSession",
      accessToken: "test-session",
    }),
  });
  finish(Response.json({ ok: true }));
  await pending;
  expect(accepted).toBe(true);
});

it("preserves membership and revoked-session failures for the template form", async () => {
  const send = vi
    .fn()
    .mockResolvedValueOnce(
      Response.json(
        { error: "Ask the workspace owner to add your email as a member." },
        { status: 403 },
      ),
    )
    .mockResolvedValueOnce(
      Response.json({ error: "Your sign-in has expired." }, { status: 401 }),
    );
  vi.stubGlobal("fetch", send);
  const { shareIdentitySession } = await import("./identity-client");
  await expect(
    shareIdentitySession({ access_token: "outsider" }),
  ).rejects.toThrow("workspace owner");
  await expect(
    shareIdentitySession({ access_token: "revoked" }),
  ).rejects.toThrow("expired");
  expect(send).toHaveBeenCalledTimes(2);
});

it("does not exchange an absent session for workspace access", async () => {
  const send = vi.fn();
  vi.stubGlobal("fetch", send);
  const { shareIdentitySession } = await import("./identity-client");
  await expect(shareIdentitySession(null)).rejects.toThrow("Sign in");
  expect(send).not.toHaveBeenCalled();
});
