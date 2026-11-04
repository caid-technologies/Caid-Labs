import { afterEach, beforeEach, expect, it, vi } from "vitest";

const sdk = vi.hoisted(() => {
  const send = vi.fn();
  return { send, createClient: vi.fn(() => ({ auth: { signInWithOtp: send } })) };
});
vi.mock("@supabase/supabase-js", () => ({ createClient: sdk.createClient }));
const url = "https://identity.example.test";
const key = "sb_publishable_test";

beforeEach(() => {
  vi.resetModules();
  vi.clearAllMocks();
  sdk.send.mockResolvedValue({ error: null });
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-11-04T20:00:00Z"));
  const values = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (name: string) => values.get(name) ?? null,
    setItem: (name: string, value: string) => values.set(name, value),
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("coalesces the browser client and blocks overlapping or premature mail requests", async () => {
  const auth = await import("./identity-client");
  let finish!: (value: { error: null }) => void;
  sdk.send.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
  const first = auth.requestEmailLink(url, key, "member@example.test", "http://127.0.0.1:5173");
  await expect(auth.requestEmailLink(url, key, "member@example.test", "http://127.0.0.1:5173")).rejects.toThrow("wait");
  await vi.waitFor(() => expect(sdk.send).toHaveBeenCalledTimes(1));
  finish({ error: null });
  await first;
  await auth.identityClient(url, key);
  expect(sdk.createClient).toHaveBeenCalledTimes(1);
  expect(sdk.send).toHaveBeenCalledWith({ email: "member@example.test", options: { emailRedirectTo: "http://127.0.0.1:5173/changes" } });
  vi.advanceTimersByTime(60_000);
  await auth.requestEmailLink(url, key, "member@example.test", "http://127.0.0.1:5173");
  expect(sdk.send).toHaveBeenCalledTimes(2);
  expect(sdk.createClient).toHaveBeenCalledTimes(1);
});

it("retains the resend pause after page reload without storing an email or credential", async () => {
  const firstPage = await import("./identity-client");
  await firstPage.requestEmailLink(url, key, "member@example.test", "http://127.0.0.1:5173");
  expect(localStorage.getItem(`caid.email-link.retry:${url}`)).toMatch(/^\d+$/);
  vi.resetModules();
  const reloaded = await import("./identity-client");
  await expect(reloaded.requestEmailLink(url, key, "other@example.test", "http://127.0.0.1:5173")).rejects.toThrow("wait");
  expect(sdk.send).toHaveBeenCalledTimes(1);
  expect(reloaded.emailLinkRetryAt(url)).toBeGreaterThan(Date.now());
});

it("surfaces the provider email limit without automatically retrying or treating it as a saved change", async () => {
  const auth = await import("./identity-client");
  const limited = Object.assign(new Error("email rate limit exceeded"), { code: "over_email_send_rate_limit" });
  sdk.send.mockResolvedValueOnce({ error: limited });
  await expect(auth.requestEmailLink(url, key, "member@example.test", "http://127.0.0.1:5173")).rejects.toBe(limited);
  expect(auth.emailSignInError(limited)).toContain("Open the newest email");
  expect(auth.emailSignInError(limited)).toContain("longer than the resend pause");
  vi.advanceTimersByTime(3_600_000);
  expect(sdk.send).toHaveBeenCalledTimes(1);
});

it("still prevents repeats when browser storage is unavailable", async () => {
  vi.stubGlobal("localStorage", { getItem() { throw new Error("unavailable"); }, setItem() { throw new Error("unavailable"); } });
  const auth = await import("./identity-client");
  await auth.requestEmailLink(url, key, "member@example.test", "http://127.0.0.1:5173");
  await expect(auth.requestEmailLink(url, key, "member@example.test", "http://127.0.0.1:5173")).rejects.toThrow("wait");
  expect(sdk.send).toHaveBeenCalledTimes(1);
});
