// Adapted from Vercel next.js/examples/with-supabase at fa8a15d91106.
// MIT license and changes: docs/auth-template.md.

import { SignUpForm } from "@/components/sign-up-form";

export default function Page() {
  return (
    <div className="flex min-h-svh w-full items-center justify-center p-6 md:p-10">
      <div className="w-full max-w-sm">
        <SignUpForm />
      </div>
    </div>
  );
}
