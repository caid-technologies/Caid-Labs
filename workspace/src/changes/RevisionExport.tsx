"use client";

import { useState } from "react";
import type { Revision } from "@/lib/changes/model";

function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function RevisionExport({ revision }: { revision: Revision }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const name = `${revision.product}-revision-${revision.number}`;
  const files = [
    ...(revision.snapshot.proposal?.sources ?? []),
    ...(revision.snapshot.reports ?? []),
  ];
  async function savePackage() {
    setBusy(true);
    setError("");
    try {
      const result = await fetch(
        `/api/changes/export?change=${encodeURIComponent(revision.changeId)}`,
        { cache: "no-store" },
      );
      if (!result.ok)
        throw new Error((await result.json()).error || "Export failed.");
      download(await result.blob(), name + ".zip");
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Could not download the review package.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="cw-export" aria-label="Revision export">
      <p>
        Saved {new Date(revision.at).toLocaleString()} · {files.length} original{" "}
        {files.length === 1 ? "file" : "files"}
      </p>
      <div>
        <button
          className="cw-primary"
          disabled={busy}
          onClick={() => void savePackage()}
        >
          {busy ? "Checking files…" : "Download review package"}
        </button>
        <button
          onClick={() =>
            download(
              new Blob([JSON.stringify(revision, null, 2)], {
                type: "application/json",
              }),
              name + ".json",
            )
          }
        >
          Export revision JSON
        </button>
      </div>
      <p className="cw-caption">
        The ZIP includes the review summary, revision JSON, attached originals
        and checksums. External references stay as citations.
      </p>
      {error && (
        <p className="cw-alert" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
