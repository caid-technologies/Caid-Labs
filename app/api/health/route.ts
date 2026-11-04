import { getCorpusHealth } from "@/lib/corpus";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET() {
  try {
    return Response.json(
      {
        ...(await getCorpusHealth()),
        application: "caid-labs",
        runtime: "unified-next",
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return Response.json(
      {
        application: "caid-labs",
        runtime: "unified-next",
        status: "degraded",
        error: "The reference corpus is unavailable.",
      },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
