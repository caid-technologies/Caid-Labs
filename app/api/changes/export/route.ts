import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/changes/http";
import { WorkspaceError } from "@/lib/changes/store";
import { revisionPackage } from "@/lib/changes/export";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const { store } = await requireUser(request);
    const result = revisionPackage(
      store,
      request.nextUrl.searchParams.get("change") ?? "",
    );
    return new NextResponse(result.bytes, {
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="${result.name}"`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    const known = error instanceof WorkspaceError;
    return NextResponse.json(
      {
        error: known
          ? error.message
          : "The revision package could not be prepared.",
      },
      {
        status: known ? error.status : 500,
        headers: { "Cache-Control": "no-store" },
      },
    );
  }
}
