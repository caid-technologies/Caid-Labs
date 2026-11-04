import { NextRequest, NextResponse } from "next/server";
import { requireUser, requireOrigin, readJson } from "@/lib/changes/http";
import { WorkspaceError } from "@/lib/changes/store";
import { importProposal } from "@/lib/changes/proposal";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function POST(request: NextRequest) {
  try {
    requireOrigin(request);
    const { store, user } = await requireUser(request);
    const data = await readJson(request, 36 * 1024 * 1024);
    if (typeof data.product !== "string")
      throw new WorkspaceError("Choose a product ID.");
    const change = await importProposal(
      store,
      user,
      data.product,
      data.brief,
      data.sources,
    );
    return NextResponse.json(
      { change },
      { status: 201, headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Proposal could not be shared.",
      },
      {
        status: error instanceof WorkspaceError ? error.status : 400,
        headers: { "Cache-Control": "no-store" },
      },
    );
  }
}
