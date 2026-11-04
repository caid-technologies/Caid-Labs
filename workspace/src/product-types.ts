export const ARTIFACT_CATEGORIES = [
  "overview",
  "mechanical",
  "pcb",
  "firmware",
  "bom",
  "manufacturing",
  "suppliers",
  "tests",
  "agents",
  "documents",
] as const;
export type Category = (typeof ARTIFACT_CATEGORIES)[number];

export const PRODUCT_ID_PATTERN = /^[a-zA-Z0-9_-]{1,80}$/;
export type ProductReference = { id: string; baseline: number };
export function parseProductReference(value: unknown): ProductReference {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new Error("Invalid product baseline.");
  const reference = value as Record<string, unknown>;
  if (
    typeof reference.id !== "string" ||
    !PRODUCT_ID_PATTERN.test(reference.id) ||
    !Number.isSafeInteger(reference.baseline) ||
    Number(reference.baseline) < 0
  )
    throw new Error("Invalid product baseline.");
  return { id: reference.id, baseline: Number(reference.baseline) };
}
