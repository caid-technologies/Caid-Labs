/** Parse CSV into plain strings. Formulas, HTML, and URLs remain inert text. */
export function parseCsv(input: string): string[][] {
  const text = input.replace(/^\uFEFF/, "");
  if (!text.trim()) return [];
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let mode: "plain" | "quoted" | "closed" = "plain";
  let touched = false;
  let line = 1;

  const finishField = () => {
    row.push(field);
    field = "";
    mode = "plain";
  };
  const finishRow = () => {
    if (touched || row.length > 0 || field.length > 0) {
      finishField();
      rows.push(row);
    }
    row = [];
    field = "";
    mode = "plain";
    touched = false;
  };

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (mode === "quoted") {
      if (character === '"') {
        if (text[index + 1] === '"') {
          field += '"';
          index += 1;
        } else {
          mode = "closed";
        }
      } else if (character === "\r" || character === "\n") {
        if (character === "\r" && text[index + 1] === "\n") index += 1;
        field += "\n";
        line += 1;
      } else {
        field += character;
      }
      continue;
    }

    if (character === ",") {
      finishField();
      touched = true;
    } else if (character === "\r" || character === "\n") {
      finishRow();
      if (character === "\r" && text[index + 1] === "\n") index += 1;
      line += 1;
    } else if (mode === "closed") {
      if (character !== " " && character !== "\t") {
        throw new Error(
          `Unexpected text after a quoted value on line ${line}.`,
        );
      }
    } else if (character === '"') {
      if (field)
        throw new Error(
          `A quoted value must start at the beginning of a field on line ${line}.`,
        );
      mode = "quoted";
      touched = true;
    } else {
      field += character;
      touched = true;
    }
  }
  if (mode === "quoted")
    throw new Error(`A quoted value is not closed near line ${line}.`);
  finishRow();
  return rows;
}

export type CsvCell = { row: number; column: string };

/** Row 1 is the first parsed data record after the header, not a physical line. */
export function csvNumber(rows: string[][], { row, column }: CsvCell): number {
  const headers = rows[0]?.map((name) => name.trim()) ?? [];
  const index = headers.indexOf(column);
  if (!column || index < 0 || headers.lastIndexOf(column) !== index)
    throw new Error("Choose a unique, nonempty CSV column heading.");
  if (!Number.isSafeInteger(row) || row < 1 || !rows[row])
    throw new Error("Choose a CSV data row after the header.");
  if (rows[row].length !== headers.length)
    throw new Error("The CSV row does not match the header width.");
  const raw = rows[row][index].trim();
  if (
    !/^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(raw) ||
    !Number.isFinite(Number(raw)) ||
    (Number(raw) === 0 && /[1-9]/.test(raw.split(/[eE]/)[0]))
  )
    throw new Error("This cell must contain a finite decimal number.");
  return Number(raw);
}
