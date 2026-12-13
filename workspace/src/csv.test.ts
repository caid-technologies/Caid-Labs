import { describe, expect, it } from "vitest";
import { csvNumber, parseCsv } from "./csv";

describe("direct CSV measurements", () => {
  it("counts parsed records after the header, preserves zero and reads scientific notation", () => {
    const rows = parseCsv(
      '\uFEFFstation, value\r\n"one, two",0\n\n"multi\nline",-1.23E+2',
    );
    expect(csvNumber(rows, { row: 1, column: "value" })).toBe(0);
    expect(csvNumber(rows, { row: 2, column: "value" })).toBe(-123);
  });
  it("rejects ambiguous columns, incomplete rows and invalid indexes", () => {
    const reference = { row: 1, column: "val" };
    for (const input of [
      "val,val\n1,2",
      "val, other\n1",
      "value\n1",
      "val\n1,2",
    ])
      expect(() => csvNumber(parseCsv(input), reference)).toThrow();
    for (const row of [0, -1, 0.1, 2])
      expect(() =>
        csvNumber(parseCsv("val\n1"), { ...reference, row }),
      ).toThrow();
  });
  it("never coerces empty values, formulas, mixed units or numerical underflow into a passing zero", () => {
    for (const value of [
      '""',
      " ",
      "0x00",
      "=3-3",
      "0 kg",
      "NaN",
      "Infinity",
      "1e400",
      "1e-500",
    ])
      expect(() =>
        csvNumber(parseCsv("value\n" + value), { row: 1, column: "value" }),
      ).toThrow();
  });
});

describe("CSV source parsing", () => {
  it("reads quoted commas and escaped quotation marks", () => {
    expect(
      parseCsv('part,note\nJ12,"Cable, 4-pin"\nJ13,"Label says ""OUT"""'),
    ).toEqual([
      ["part", "note"],
      ["J12", "Cable, 4-pin"],
      ["J13", 'Label says "OUT"'],
    ]);
  });

  it("keeps embedded newlines within the same quoted cell", () => {
    expect(parseCsv('part,notes\nJ12,"Top connector\nRated 2 A"')).toEqual([
      ["part", "notes"],
      ["J12", "Top connector\nRated 2 A"],
    ]);
  });

  it("handles CRLF, Unicode, and a UTF-8 BOM", () => {
    expect(parseCsv('\uFEFF部品,仕様\r\n電源,"±5 V\r\nΔT ≤ 10°C"\r\n')).toEqual(
      [
        ["部品", "仕様"],
        ["電源", "±5 V\nΔT ≤ 10°C"],
      ],
    );
  });

  it("preserves trailing fields and variable row widths", () => {
    expect(parseCsv("part,qty,\nJ12,2,,extra\nJ13,")).toEqual([
      ["part", "qty", ""],
      ["J12", "2", "", "extra"],
      ["J13", ""],
    ]);
  });

  it("skips blank lines while preserving explicitly empty cells", () => {
    expect(parseCsv('\n\r\npart,qty\n\n,\n""\n')).toEqual([
      ["part", "qty"],
      ["", ""],
      [""],
    ]);
    expect(parseCsv("")).toEqual([]);
    expect(parseCsv(" \n\r\n\t")).toEqual([]);
  });

  it("preserves formulas and HTML as strings", () => {
    expect(parseCsv("value\n=1+1\n<script>alert(1)</script>")).toEqual([
      ["value"],
      ["=1+1"],
      ["<script>alert(1)</script>"],
    ]);
  });

  it("permits whitespace after a closing quote without changing the cell", () => {
    expect(parseCsv('"Part" ,"qty"\n"J12"\t,2')).toEqual([
      ["Part", "qty"],
      ["J12", "2"],
    ]);
  });

  it("reports malformed quoting instead of silently misaligning data", () => {
    expect(() => parseCsv('part,note\nJ12,"never closed')).toThrow(
      /not closed/,
    );
    expect(() => parseCsv('part\n"J12"oops')).toThrow(/Unexpected text/);
    expect(() => parseCsv('part\nJ"12')).toThrow(/beginning of a field/);
  });
});
