import { PreviewNotice } from "@/workspace/src/components/PreviewNotice";
import { WorkspaceHeader } from "@/workspace/src/components/WorkspaceHeader";
import "@/workspace/src/styles.css";
import SavedGraph from "./saved-graph";

export default async function ProductGraphPage({
  searchParams,
}: {
  searchParams: Promise<{
    product?: string | string[];
    revision?: string | string[];
  }>;
}) {
  if (process.env.VERCEL)
    return (
      <div className="evidence-workspace saved-product-page">
        <WorkspaceHeader active="graph" />
        <PreviewNotice view="graph" />
      </div>
    );
  const { product, revision } = await searchParams;
  return (
    <SavedGraph
      key={JSON.stringify([product, revision])}
      requested={Array.isArray(product) ? "" : product}
      revision={Array.isArray(revision) ? "" : revision}
    />
  );
}
