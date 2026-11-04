import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/changes/http";
import { WorkspaceError } from "@/lib/changes/store";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(request: NextRequest) {
  try {
    const { store } = await requireUser(request);
    const id = request.nextUrl.searchParams.get("change") || "";
    store.get(id);
    const source = store.db
      .prepare(
        "SELECT bytes,mime FROM sources WHERE change_id=? AND source_id=?",
      )
      .get(id, request.nextUrl.searchParams.get("source")) as
      | { bytes: Uint8Array; mime: string }
      | undefined;
    if (!source) throw new WorkspaceError("Source not found.", 404);
    return new NextResponse(new Uint8Array(source.bytes), {
      headers: {
        "Content-Type": source.mime,
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
        "Content-Disposition": "attachment",
      },
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof WorkspaceError
            ? error.message
            : "Source unavailable.",
      },
      { status: error instanceof WorkspaceError ? error.status : 500 },
    );
  }
}
