"use client";
import dynamic from "next/dynamic";
import { WorkspaceHeader } from "@/workspace/src/components/WorkspaceHeader";
import "@xyflow/react/dist/style.css";
import "@/workspace/src/styles.css";
const Workspace = dynamic(() => import("@/workspace/src/App"), {
  ssr: false,
  loading: () => (
    <div className="app-shell">
      <WorkspaceHeader active="objectives" />
      <p className="loading-state" role="status">Opening workspace…</p>
    </div>
  ),
});
export default function WorkspacePage({
  hostedPreview,
}: {
  hostedPreview: boolean;
}) {
  return (
    <div className="evidence-workspace">
      <Workspace hostedPreview={hostedPreview} />
    </div>
  );
}
