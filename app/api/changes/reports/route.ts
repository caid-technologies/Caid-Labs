import { NextRequest, NextResponse } from "next/server";
import { requireOrigin, requireUser, readJson } from "@/lib/changes/http";
import { WorkspaceError } from "@/lib/changes/store";
import { normalizeInput } from "@/workspace/server/harness.mjs";
import { ANALYSIS_LIMITS } from "@/workspace/src/analysis-limits";

export const runtime = "nodejs";

const mediaTypes: Record<string, string> = {
  csv: "text/csv",
  pdf: "application/pdf",
  text: "text/plain",
};

export async function POST(request: NextRequest) {
  try {
    requireOrigin(request);
    const { store, user } = await requireUser(request);
    const data = await readJson(
      request,
      Math.ceil((ANALYSIS_LIMITS.fileBytes * 4) / 3) + 4096,
    );
    if (typeof data.id !== "string" || !Number.isSafeInteger(data.version))
      throw new WorkspaceError("Choose a saved draft and its current version.");
    const version = Number(data.version);
    store.reportDraft(user, data.id, version);
    const {
      sources: [file],
    } = await normalizeInput({
      objective: "Preserve verification report",
      sources: [data.file],
    }).catch(() => {
      throw new WorkspaceError(
        "Check the report format, size and readable content.",
      );
    });
    if (!file.name.trim() || !file.data)
      throw new WorkspaceError("Provide a named, nonempty report.");
    // Only image types with a checked signature retain the client's MIME type.
    if (file.kind !== "image") file.mime = mediaTypes[file.kind];
    const change = store.attachReport(user, data.id, version, file);
    return NextResponse.json(
      { change },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    const known = error instanceof WorkspaceError;
    return NextResponse.json(
      { error: known ? error.message : "The report could not be attached." },
      { status: known ? error.status : 500 },
    );
  }
}
