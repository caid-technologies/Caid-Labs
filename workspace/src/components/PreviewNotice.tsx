import Link from "next/link";

export function PreviewNotice({ view }: { view: "changes" | "graph" }) {
  return (
    <main className="graph-page-state">
      <h1>{view === "changes" ? "Team review" : "Saved product graphs"}</h1>
      <p>
        This browser preview stores proposals and files on this device. Shared
        reviews and saved revisions require a connected team workspace.
      </p>
      <Link className="primary-button" href="/workspace">
        Open local proposals
      </Link>
      <p>
        <Link href="/examples/rover">Explore the synthetic rover example</Link>
      </p>
    </main>
  );
}
