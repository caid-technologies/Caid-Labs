import Workspace from "./client";
export default function WorkspacePage() {
  return <Workspace hostedPreview={!!process.env.VERCEL} />;
}
