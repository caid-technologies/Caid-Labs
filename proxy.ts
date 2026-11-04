import { NextRequest, NextResponse } from "next/server";
import { requireUser, requireOrigin } from "./lib/changes/http";
import { WorkspaceError } from "./lib/changes/store";

// Older adapters share the same identity/origin boundary as the change and
// analysis APIs. Public examples never grant access to provider credentials.
export async function proxy(request: NextRequest) {
  try {
    await requireUser(request);
    if (!["GET", "HEAD"].includes(request.method)) requireOrigin(request);
    return NextResponse.next();
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof WorkspaceError
            ? error.message
            : "Workspace access unavailable.",
      },
      {
        status: error instanceof WorkspaceError ? error.status : 503,
        headers: { "Cache-Control": "no-store" },
      },
    );
  }
}
export const config = {
  matcher: [
    "/api/inference/:path*",
    "/api/generate",
    "/api/agents/:path*",
    "/api/corpus/:path*",
    "/api/opencad/:path*",
    "/api/test-assets/:path*",
    "/api/workflow/:path*",
  ],
};
