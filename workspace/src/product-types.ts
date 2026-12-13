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

/** A presentation hint only. Explicit categories always take precedence. */
export function suggestedCategory(name: string): Category {
  if (/\bbom\b|^bom_|bill of materials/i.test(name)) return "bom";
  if (/\bfw\b|^fw_|firmware|software|service/i.test(name)) return "firmware";
  if (/test|validation/i.test(name)) return "tests";
  if (/enclosure|housing|mount|chassis|wheel|\bmech\b/i.test(name)) return "mechanical";
  if (/supplier|vendor/i.test(name)) return "suppliers";
  if (/manufacturing|assembly process|\bmfg\b/i.test(name)) return "manufacturing";
  if (/drawing|specification|document/i.test(name)) return "documents";
  if (/pcb|sensor|board|controller|circuit|motor|connector|battery|cable/i.test(name)) return "pcb";
  return "overview";
}

export const PRODUCT_ID_PATTERN = /^[a-zA-Z0-9_-]{1,80}$/;
export type ProductReference = { id: string; baseline: number; artifactId?: string };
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
  const { artifactId } = reference;
  if (artifactId !== undefined && (typeof artifactId !== "string" || !artifactId.trim() || artifactId.length > 80))
    throw new Error("Invalid baseline artifact.");
  return { id: reference.id, baseline: Number(reference.baseline), ...(artifactId ? {artifactId} : {}) };
}
