import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/changes/http";
import { WorkspaceError } from "@/lib/changes/store";
import { productGraphs } from "@/lib/changes/proposal";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(request: NextRequest) {
  try {
    const { store } = await requireUser(request);
    const product = request.nextUrl.searchParams.get("product");
    return NextResponse.json(productGraphs(store.revisions(), product), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof WorkspaceError
            ? error.message
            : "Product records unavailable.",
      },
      { status: error instanceof WorkspaceError ? error.status : 500 },
    );
  }
}
