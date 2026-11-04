"use client";
import dynamic from "next/dynamic";
import "@xyflow/react/dist/style.css";
import "@/workspace/src/styles.css";
const Workspace = dynamic(() => import("@/workspace/src/App"), {
  ssr: false,
  loading: () => <p>Opening workspace…</p>,
});
export default function WorkspacePage({
  hostedPreview,
}: {
  hostedPreview: boolean;
}) {
  return (
    <div className="evidence-workspace">
      <nav aria-label="Engineering workspace">
        <a href="/workspace">Objectives</a> ·{" "}
        <a href="/changes">Shared changes and sign-in</a> ·{" "}
        <a href="/graph">Product revisions</a>
      </nav>
      <Workspace hostedPreview={hostedPreview} />
    </div>
  );
}
