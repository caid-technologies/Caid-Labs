import type { SupabaseClient } from "@supabase/supabase-js";

const clients = new Map<string, Promise<SupabaseClient>>();
const retryTimes = new Map<string, number>();
const EMAIL_LINK_PAUSE_MS = 60_000;

/** One browser client owns sign-in, callback handling, refresh, and sign-out. */
export function identityClient(url: string, publishableKey: string) {
  const key = JSON.stringify([url, publishableKey]);
  let client = clients.get(key);
  if (!client) {
    client = import("@supabase/supabase-js").then(({ createClient }) =>
      createClient(url, publishableKey),
    );
    clients.set(key, client);
    void client.catch(() => clients.delete(key));
  }
  return client;
}

function storageKey(url: string) {
  return `caid.email-link.retry:${url}`;
}

export function emailLinkRetryAt(url: string) {
  let stored = 0;
  try {
    const value = Number(localStorage.getItem(storageKey(url)));
    if (Number.isFinite(value) && value > 0) stored = value;
  } catch {}
  return Math.max(retryTimes.get(url) || 0, stored);
}

/** This pause prevents accidental repeats; Supabase remains the rate-limit authority. */
export async function requestEmailLink(
  url: string,
  publishableKey: string,
  email: string,
  origin: string,
) {
  if (emailLinkRetryAt(url) > Date.now())
    throw new Error("Please wait before requesting another sign-in email.");
  // Reserve before any await so concurrent clicks cannot send duplicate mail.
  const retryAt = Date.now() + EMAIL_LINK_PAUSE_MS;
  retryTimes.set(url, retryAt);
  try {
    localStorage.setItem(storageKey(url), String(retryAt));
  } catch {}
  const client = await identityClient(url, publishableKey);
  const { error } = await client.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: `${origin}/changes` },
  });
  if (error) throw error;
}

export function emailSignInError(error: unknown) {
  const code =
    error && typeof error === "object" && "code" in error ? error.code : "";
  if (code === "over_email_send_rate_limit")
    return "The sign-in email limit has been reached. Open the newest email already in your inbox or spam folder. If its link has expired, wait for the email limit to reset before requesting another. This limit may last longer than the resend pause shown here.";
  if (code === "over_request_rate_limit")
    return "Too many sign-in requests. Wait a few minutes before trying again.";
  if (code === "email_address_not_authorized")
    return "This email address is not allowed by the project's email sender. Ask the workspace operator to configure an email provider.";
  return error instanceof Error ? error.message : "Could not send sign-in link.";
}
