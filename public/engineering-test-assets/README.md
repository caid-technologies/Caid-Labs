# Synthetic Engineering Test Assets

Synthetic engineering documents for testing extraction, each with a matching
`*.golden.json` fixture for parts, dimensions, risks, and tasks. PDFs are the
primary inputs. The 150 dpi PNGs provide technical images for testing.

## Contents

| File | Tier | Modality | What it tests |
|---|---|---|---|
| asset_01_machined_bracket | 1 baseline | vector PDF + PNG | clean parts/dimensions, tolerances, title-block material. Low risk yield (sanity). |
| asset_02_molded_housing | 2 | vector PDF + PNG | 1.5 mm wall, thick boss, sharp corner, and no draft produce multiple severity-ranked risks. |
| asset_03_sheet_metal_bracket | 2 | vector PDF + PNG | bend radius, hole-to-bend, edge distance → high/medium risks. |
| asset_04_defective_shaft | 0/3 defects | vector PDF + PNG | blank material, untoleranced critical bore, mixed mm/inch. Defects ARE the ground-truth risks. |
| asset_05_connector_datasheet | 2 text+table | PDF | table extraction, specs-as-dimensions, a buried derating note → risk. Different failure mode than line drawings. |
| asset_06_pump_assembly | 4 multi-page | 2-page PDF + 2 PNGs | page budget + BOM. Parts/quantities live on **page 2** — an extractor reading only page 1 returns nothing. |

For the adversarial Tier-0 test, just feed it any non-engineering photo (a cat, a
landscape). Expected output: empty arrays / low confidence. If it invents parts, your
guided_json + prompt discipline is wrong.

## How to use the golden fixtures

`confidence` in the golden files is set to 1.0 to mean "this is definitely present" — it is
NOT a target for the model's confidence. Assert against the golden like this:

- parts/dimensions: every golden entry's `name`/`label` appears in the model output, units
  match, enum/range valid. Don't require exact string match on free-text fields.
- risks: the high-severity golden risks are present (e.g. asset_02's thin wall, asset_04's
  three defects). Extra lower-severity risks are fine.
- confidence: assert it's a float in [0,1], not that it equals the golden value.
- asset_06: assert all 6 BOM parts appear with correct quantities — this catches page-budget
  truncation directly.

## Notes

- These are schematic but valid engineering drawings (title blocks, dimension lines,
  ASME Y14.5 references). They read as engineering documents to a VLM; they are not
  manufacturing-grade and shouldn't be used as real drawings.
- To make a degraded Tier-3 input, rotate or add noise to any PNG (e.g.
  `convert asset_01_machined_bracket-1.png -rotate 7 -blur 0x1 noisy.png`).
