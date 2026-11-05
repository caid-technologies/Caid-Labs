import Workspace from "@/app/workspace/client";

export default function ChangesPage() {
  return (
    <Workspace hostedPreview={!!process.env.VERCEL} initialView="changes" />
  );
}
