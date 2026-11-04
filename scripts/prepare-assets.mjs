import { mkdir, copyFile, readFile } from "node:fs/promises";
const root = new URL("../", import.meta.url);
const pdf = JSON.parse(
  await readFile(new URL("node_modules/pdfjs-dist/package.json", root), "utf8"),
);
await mkdir(new URL("public/workers/", root), { recursive: true });
await copyFile(
  new URL("node_modules/pdfjs-dist/build/pdf.worker.min.mjs", root),
  new URL(`public/workers/pdf-${pdf.version}.mjs`, root),
);
await mkdir(new URL("public/examples/", root), { recursive: true });
await copyFile(
  new URL("workspace/public/examples/bench-conditions.pdf", root),
  new URL("public/examples/bench-conditions.pdf", root),
);
console.log(`Prepared PDF worker ${pdf.version} and sample source.`);
const ocr = JSON.parse(
  await readFile(
    new URL("node_modules/tesseract.js/package.json", root),
    "utf8",
  ),
);
await copyFile(
  new URL("node_modules/tesseract.js/dist/worker.min.js", root),
  new URL(`public/workers/tesseract-${ocr.version}.js`, root),
);
