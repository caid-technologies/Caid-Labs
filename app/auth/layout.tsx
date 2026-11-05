import { redirect } from "next/navigation";
import { AuthProvider } from "@/components/auth-provider";
import { identityConfig } from "@/lib/changes/http";
import "./auth.css";

export const dynamic = "force-dynamic";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const identity = identityConfig();
  if (identity.mode !== "supabase") redirect("/changes");
  return (
    <AuthProvider identity={identity}>
      <main className="auth-shell">{children}</main>
    </AuthProvider>
  );
}
