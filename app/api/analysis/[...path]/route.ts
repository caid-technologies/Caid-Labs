import { NextRequest, NextResponse } from "next/server";
import { requireUser, requireOrigin, readJson } from "@/lib/changes/http";
import { WorkspaceError } from "@/lib/changes/store";
import { analysisService } from "@/lib/analysis.server";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
async function handle(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> },
) {
  const send = (value: unknown, status = 200) =>
    NextResponse.json(value, {
      status,
      headers: { "Cache-Control": "no-store" },
    });
  try {
    const { user } = await requireUser(request);
    if (request.method !== "GET") requireOrigin(request);
    const path = (await context.params).path;
    const service = analysisService();
    if (path.join("/") === "status" && request.method === "GET")
      return send({
        configured: !!service.provider.key,
        model: service.provider.model,
        harnessVersion: "evidence-review-v2",
        scope: "authenticated-workspace",
      });
    if (path.join("/") === "runs" && request.method === "POST")
      return send(
        service.publicRun(
          await service.create(
            await readJson(request, 36 * 1024 * 1024),
            request.headers.get("idempotency-key"),
            user.id,
          ),
        ),
        202,
      );
    if (path[0] === "runs" && path.length >= 2 && path.length <= 3) {
      const run = service.get(path[1], user.id);
      if (path.length === 2 && request.method === "GET")
        return send(service.publicRun(run));
      if (path[2] === "cancel" && request.method === "POST")
        return send(service.publicRun(service.cancel(path[1], user.id)));
      if (path[2] === "feedback" && request.method === "POST") {
        const b = await readJson(request);
        if (
          !["useful", "needs-work"].includes(String(b.verdict)) ||
          typeof b.note !== "string" ||
          !b.note.trim() ||
          b.note.length > 4000
        )
          throw new WorkspaceError("Add a feedback note and valid verdict.");
        service.store.feedback(run.id, b.note, b.verdict);
        return send({ saved: true });
      }
    }
    throw new WorkspaceError("Not found.", 404);
  } catch (error) {
    if (error instanceof WorkspaceError)
      return send({ error: error.message }, error.status);
    return send(
      {
        error:
          error instanceof Error ? error.message : "Analysis request failed.",
      },
      400,
    );
  }
}
export const GET = handle;
export const POST = handle;
