"use client";
import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { WorkspaceHeader } from "@/workspace/src/components/WorkspaceHeader";
import { SourceDialog } from "@/workspace/src/components/Sources";
import { importFile } from "@/workspace/src/inputs";
import type { Source } from "@/workspace/src/domain";
import {
  emptyWorkflow,
  type Item,
  type Link as ProductLink,
} from "@/workspace/src/workflow";
import "@xyflow/react/dist/style.css";
import "@/workspace/src/styles.css";
const Graph = dynamic(
  () =>
    import("@/workspace/src/components/AssemblyGraph").then(
      (m) => m.AssemblyGraph,
    ),
  {
    ssr: false,
    loading: () => (
      <p className="graph-page-state" role="status">
        Loading graph…
      </p>
    ),
  },
);
type Product = {
  changeId: string;
  sources: Source[];
  product: string;
  revision: number;
  items: Item[];
  links: ProductLink[];
};
export default function ProductGraphPage() {
  const router = useRouter();
  const [products, setProducts] = useState<Product[]>([]);
  const [selected, setSelected] = useState("");
  const [status, setStatus] = useState<
    "loading" | "ready" | "signed-out" | "error"
  >("loading");
  const [error, setError] = useState("");
  const [source, setSource] = useState<Source>();
  useEffect(() => {
    const controller = new AbortController();
    void fetch("/api/products", {
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (response) => {
        if (response.status === 401) {
          setStatus("signed-out");
          return;
        }
        const data = await response.json();
        if (!response.ok) throw new Error(data.error);
        const requested = new URLSearchParams(location.search).get("product") || "";
        setProducts(data.products);
        setSelected(
          data.products.some((p: Product) => p.product === requested)
            ? requested
            : data.products[0]?.product || "",
        );
        setStatus("ready");
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        setError(
          error instanceof Error
            ? error.message
            : "Could not load product graphs.",
        );
        setStatus("error");
      });
    return () => controller.abort();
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
    <div className="evidence-workspace saved-product-page">
      <WorkspaceHeader active="graph" />
      {status === "ready" && products.length > 1 && (
        <div className="product-picker">
          <label>
            Product
            <select
              value={selected}
              onChange={(e) => {
                setSelected(e.target.value);
                setError("");
              }}
            >
              {products.map((p) => (
                <option key={p.product} value={p.product}>
                  {p.items[0]?.name || p.product}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}
      {status === "ready" && error && (
        <p className="product-notice" role="alert">
          {error}
        </p>
      )}
      <main className="product-graph-content">
        {status === "loading" ? (
          <p className="graph-page-state" role="status">
            Loading graph…
          </p>
        ) : status !== "ready" || !product ? (
          <div className="graph-page-state">
            <h1>
              {status === "ready" ? "No saved product yet" : "Product graph"}
            </h1>
            <p role={status === "error" ? "alert" : undefined}>
              {status === "signed-out"
                ? "Sign in to view your saved products."
                : status === "error"
                  ? error
                  : "Save a reviewed change to create its graph."}
            </p>
            <Link
              className="primary-button"
              href={status === "signed-out" ? "/auth/login" : "/changes"}
            >
              {status === "signed-out" ? "Sign in" : "Open changes"}
            </Link>
          </div>
        ) : (
          <Graph
            key={`${product.product}:${product.revision}`}
            revision={product.revision}
            sources={product.sources}
            onSource={(id) => void openSource(id)}
            workflow={{
              ...emptyWorkflow(),
              items: product.items,
              links: product.links,
            }}
            onPropose={(name) =>
              router.push(
                `/workspace?product=${encodeURIComponent(product.product)}&revision=${product.revision}&artifact=${encodeURIComponent(name)}`,
              )
            }
          />
        )}
      </main>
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
