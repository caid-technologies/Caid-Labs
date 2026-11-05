import type { Session, SupabaseClient } from "@supabase/supabase-js";

const clients = new Map<string, Promise<SupabaseClient>>();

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

/** The application verifies this token before issuing its member-session cookie. */
export async function shareIdentitySession(
  session: Pick<Session, "access_token"> | null,
) {
  if (!session?.access_token) throw new Error("Sign in before continuing.");
  const response = await fetch("/api/changes", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      action: "supabaseSession",
      accessToken: session.access_token,
    }),
  });
  const result = await response.json();
  if (!response.ok)
    throw new Error(result.error || "Could not verify your sign-in.");
}
