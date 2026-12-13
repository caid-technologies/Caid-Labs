import { isDeepStrictEqual } from "node:util";
import type { ProductGraph } from "./model";

// Compare stable identities, including deletions. A conflict must interrupt the
// transaction before the draft, evidence, or its old baseline can be changed.
function mergeRows<T extends { id: string }>(
  original: T[],
  proposed: T[],
  current: T[],
): T[] {
  const index = (rows: T[]) => new Map(rows.map((row) => [row.id, row]));
  const base = index(original);
  const local = index(proposed);
  const head = index(current);
  const result: T[] = [];
  for (const id of new Set([...head.keys(), ...local.keys()])) {
    const before = base.get(id);
    const draft = local.get(id);
    const latest = head.get(id);
    const useLatest = isDeepStrictEqual(before, draft);
    if (
      !useLatest &&
      !isDeepStrictEqual(before, latest) &&
      !isDeepStrictEqual(draft, latest)
    )
      throw new Error(
        `Both revisions changed ${id}. Compare the latest graph and resolve this conflict before rebasing.`,
      );
    const row = useLatest ? latest : draft;
    if (row) result.push(row);
  }
  return result;
}

export function mergeGraph(
  base: ProductGraph | undefined,
  draft: ProductGraph | undefined,
  current: ProductGraph | undefined,
): ProductGraph | undefined {
  if (isDeepStrictEqual(base, current)) return draft;
  const items = mergeRows(
    base?.items ?? [],
    draft?.items ?? [],
    current?.items ?? [],
  );
  const links = mergeRows(
    base?.links ?? [],
    draft?.links ?? [],
    current?.links ?? [],
  );
  const ids = new Set(items.map((item) => item.id));
  if (links.some((link) => !ids.has(link.from) || !ids.has(link.to)))
    throw new Error(
      "A connection refers to a removed part. Compare the latest graph and resolve the conflict before rebasing.",
    );
  return { items, links };
}
