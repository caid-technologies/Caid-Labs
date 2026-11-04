"use client";
import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { SourceDialog } from "@/workspace/src/components/Sources";
import { importFile } from "@/workspace/src/inputs";
import type { Source } from "@/workspace/src/domain";
import { emptyWorkflow, type Item, type Link } from "@/workspace/src/workflow";
import "@xyflow/react/dist/style.css";
import "@/workspace/src/styles.css";
const Graph = dynamic(
  () =>
    import("@/workspace/src/components/AssemblyGraph").then(
      (m) => m.AssemblyGraph,
    ),
  { ssr: false },
);
type Product = {
  changeId: string;
  sources: Source[];
  product: string;
  revision: number;
  digest: string;
  items: Item[];
  links: Link[];
};
export default function ProductGraphPage() {
  const router = useRouter();
  const [products, setProducts] = useState<Product[]>([]);
  const [selected, setSelected] = useState("");
  const [error, setError] = useState("");
  const [source, setSource] = useState<Source>();
  useEffect(() => {
    void fetch("/api/products", { cache: "no-store" })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error);
        setProducts(data.products);
        setSelected(
          new URLSearchParams(location.search).get("product") ||
            data.products[0]?.product ||
            "",
        );
      })
      .catch((e) => setError(e.message));
  }, []);
  const product = products.find((p) => p.product === selected);
  async function openSource(id: string) {
    const metadata = product?.sources.find((s) => s.id === id);
    if (!metadata || !product) return;
    try {
      const response = await fetch(
        `/api/sources?change=${product.changeId}&source=${encodeURIComponent(id)}`,
      );
      if (!response.ok)
        throw new Error("The original source could not be opened.");
      const imported = await importFile(
        new File([await response.blob()], metadata.name, {
          type: metadata.mime,
        }),
      );
      setSource({
        ...imported,
        ...metadata,
        blob: imported.blob,
        text: imported.text,
        pageTexts: imported.pageTexts,
      });
    } catch (error) {
      setError(error instanceof Error ? error.message : "Source unavailable.");
    }
  }
  return (
    <div className="evidence-workspace">
      <nav>
        <a href="/workspace">Objectives</a> ·{" "}
        <a href="/changes">Shared changes and sign-in</a> ·{" "}
        <a href="/examples/rover">Rover reference example</a>
      </nav>
      <h1>Product revisions</h1>
      {error && <p role="alert">{error}</p>}
      <label>
        Product{" "}
        <select value={selected} onChange={(e) => setSelected(e.target.value)}>
          {products.map((p) => (
            <option key={p.product}>{p.product}</option>
          ))}
        </select>
      </label>
      {product ? (
        <>
          <p>
            Saved revision {product.revision} · Snapshot{" "}
            {product.digest.slice(0, 12)}
          </p>
          <Graph
            key={`${product.product}:${product.revision}`}
            sample={false}
            sources={product.sources}
            onSource={(id) => void openSource(id)}
            workflow={{
              ...emptyWorkflow(),
              items: product.items,
              links: product.links,
            }}
            onBack={() => router.push("/changes")}
            onPropose={(name) =>
              router.push(
                `/workspace?product=${encodeURIComponent(product.product)}&revision=${product.revision}&artifact=${encodeURIComponent(name)}`,
              )
            }
          />
        </>
      ) : (
        !error && (
          <p>
            No saved revisions yet. Complete a shared change review to create
            the first product graph.
          </p>
        )
      )}
      {source && (
        <SourceDialog
          readOnly
          source={source}
          onClose={() => setSource(undefined)}
        />
      )}
    </div>
  );
}
