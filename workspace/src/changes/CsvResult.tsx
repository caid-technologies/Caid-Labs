"use client";

import { useState } from "react";
import type { Change, Evidence } from "@/lib/changes/model";
import { csvNumber, parseCsv } from "../csv";

async function originalCsv(url: string, digest?: string) {
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok || !res.headers.get("content-type")?.startsWith("text/csv"))
    throw new Error(
      "Could not open the original CSV. Check your sign-in and file type.",
    );
  const bytes = await res.arrayBuffer();
  if (digest) {
    if (!crypto.subtle)
      throw new Error("Use HTTPS or localhost to check the original CSV.");
    const actual = Array.from(
      new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
      (byte) => byte.toString(16).padStart(2, "0"),
    ).join("");
    if (actual !== digest)
      throw new Error(
        "The original CSV does not match the stored checksum. Check the report before reviewing.",
      );
  }
  const data = parseCsv(
    new TextDecoder("utf-8", { fatal: true }).decode(bytes),
  );
  if (data.length < 2)
    throw new Error("Choose a CSV with a header and at least one data row.");
  return data;
}

// Show the record surrounding the result, including the sample and build if
// present. The author's free-text configuration is a separate assertion.
export function CsvInspection({
  change,
  evidence,
  url,
}: {
  change: Change;
  evidence: Evidence;
  url: string;
}) {
  const file = [
    ...(change.reports ?? []),
    ...(change.proposal?.sources ?? []),
  ].find((f) => f.id === evidence.sourceId);
  const cell = evidence.csvCell;
  if (!file?.sha256 || !cell || evidence.result === null) return null;
  return (
    <CsvRecord
      key={JSON.stringify([url, file.sha256, cell, evidence.result])}
      url={url}
      digest={file.sha256}
      cell={cell}
      result={evidence.result}
    />
  );
}

function CsvRecord({
  url,
  digest,
  cell,
  result,
}: {
  url: string;
  digest: string;
  cell: NonNullable<Evidence["csvCell"]>;
  result: number;
}) {
  const [rows, setRows] = useState<string[][]>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function inspect() {
    if (rows) return setRows(undefined);
    setBusy(true);
    setError("");
    try {
      const table = await originalCsv(url, digest);
      if (csvNumber(table, cell) !== result)
        throw new Error(
          "The selected cell differs from the result. Check the original before reviewing.",
        );
      setRows([table[0], table[cell.row]]);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Could not check the original.",
      );
    } finally {
      setBusy(false);
    }
  }
  const selected = rows?.[0].findIndex((name) => name.trim() === cell.column);
  return (
    <div className="cw-csv-inspect">
      <button
        type="button"
        aria-expanded={!!rows}
        disabled={busy}
        onClick={() => void inspect()}
      >
        {busy
          ? "Checking file…"
          : `${rows ? "Hide" : "Inspect"} CSV row ${cell.row}`}
      </button>
      {error && <p role="alert">{error}</p>}
      {rows && (
        <div role="group" aria-label={`Original CSV row ${cell.row}`}>
          <small>
            File checksum and result match. Check the sample and conditions.
          </small>
          <dl>
            {rows[0].map((heading, index) => {
              if (index >= 24 && index !== selected) return null;
              const raw = rows[1][index];
              const short = (value: string) =>
                value.length > 160 ? value.slice(0, 160) + "…" : value;
              return (
                <div key={index}>
                  <dt>
                    {short(heading.trim()) || `Column ${index + 1}`}
                    {index === selected && " · result"}
                  </dt>
                  <dd>{short(raw) || "—"}</dd>
                </div>
              );
            })}
          </dl>
          {(rows[0].length > 24 ||
            rows.some((row) => row.some((v) => v.length > 160))) && (
            <small>
              Preview shortened. Download the original for the full record.
            </small>
          )}
        </div>
      )}
    </div>
  );
}

export function CsvResult({
  url,
  evidence,
  update,
  editable,
}: {
  url: string;
  evidence: Evidence;
  update: (patch: Partial<Evidence>) => void;
  editable: boolean;
}) {
  const [rows, setRows] = useState<string[][]>();
  const [column, setColumn] = useState(evidence.csvCell?.column ?? "");
  const [row, setRow] = useState(String(evidence.csvCell?.row ?? 1));
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  async function open() {
    setBusy(true);
    setMessage("");
    try {
      setRows(await originalCsv(url));
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Could not read that CSV.",
      );
    } finally {
      setBusy(false);
    }
  }
  const cell = { row: Number(row), column };
  let value: number | undefined;
  let error = "";
  if (rows && column) {
    try {
      value = csvNumber(rows, cell);
    } catch (cause) {
      error = (cause as Error).message;
    }
  }
  return (
    <div className="cw-csv">
      <p className="cw-caption">
        {evidence.csvCell
          ? `CSV data row ${evidence.csvCell.row} · ${evidence.csvCell.column} · ${evidence.result}`
          : "Manual result. To take a number directly from the original, select its CSV cell."}
      </p>
      {editable &&
        (rows ? (
          <>
            <div className="cw-row">
              <label>
                CSV column
                <select
                  value={column}
                  onChange={(event) => setColumn(event.target.value)}
                >
                  <option value="">Choose a column</option>
                  {rows[0].map((header, i) => (
                    <option
                      key={i}
                      value={header.trim()}
                      disabled={!header.trim() || header.trim().length > 200}
                    >
                      {header}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                CSV data row
                <input
                  type="number"
                  min={1}
                  max={rows.length - 1}
                  step={1}
                  value={row}
                  onChange={(event) => setRow(event.target.value)}
                />
              </label>
            </div>
            <p className="cw-caption">
              Row 1 is the first record after the header. Blank lines are
              skipped. {rows.length - 1} data rows.
            </p>
            {rows[cell.row] && cell.row > 0 && (
              <p className="cw-caption">
                Preview only ·{" "}
                {rows[cell.row]
                  .slice(0, 8)
                  .map(
                    (text, i) =>
                      `${rows[0][i] ?? i + 1} = ${text.slice(0, 80)}`,
                  )
                  .join(" · ")}
                {rows[cell.row].length > 8 && " …"}
              </p>
            )}
            {error && <p role="alert">{error}</p>}
            <button
              type="button"
              disabled={value === undefined}
              onClick={() => {
                if (value === undefined) return;
                update({ result: value, csvCell: cell });
                setRows(undefined);
              }}
            >
              Use CSV value{value !== undefined ? ` · ${value}` : ""}
            </button>
            <button
              type="button"
              onClick={() => {
                setRow(String(evidence.csvCell?.row ?? 1));
                setColumn(evidence.csvCell?.column ?? "");
                setRows(undefined);
              }}
            >
              Cancel
            </button>
          </>
        ) : (
          <>
            <button type="button" disabled={busy} onClick={() => void open()}>
              {busy
                ? "Opening CSV…"
                : evidence.csvCell
                  ? "Change CSV cell"
                  : "Choose CSV value"}
            </button>
            {evidence.csvCell && (
              <button
                type="button"
                onClick={() => update({ result: null, csvCell: undefined })}
              >
                Enter manually
              </button>
            )}
            {message && <p role="alert">{message}</p>}
          </>
        ))}
    </div>
  );
}
