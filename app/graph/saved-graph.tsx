"use client";
import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { WorkspaceHeader } from "@/workspace/src/components/WorkspaceHeader";
import { SourceDialog } from "@/workspace/src/components/Sources";
import { importFile } from "@/workspace/src/inputs";
import { graphSignIn } from "@/workspace/src/graph-navigation";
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
  artifactRevisions: Record<string, number>;
  changeId: string;
  sources: Source[];
  product: string;
  revision: number;
  items: Item[];
  links: ProductLink[];
};
export default function SavedGraph({
  requested,
  revision,
}: {
  requested?: string;
  revision?: string;
}) {
  const router = useRouter();
  const [products, setProducts] = useState<Product[]>([]);
  const [history, setHistory] = useState<Product[]>([]);
  const [status, setStatus] = useState<
    "loading" | "ready" | "signed-out" | "error"
  >("loading");
  const [error, setError] = useState("");
  const [source, setSource] = useState<Source>();
  useEffect(() => {
    const controller = new AbortController();
    void fetch(
      `/api/products${requested ? `?product=${encodeURIComponent(requested)}` : ""}`,
      {
        cache: "no-store",
        signal: controller.signal,
      },
    )
      .then(async (response) => {
        if (response.status === 401) {
          setStatus("signed-out");
          return;
        }
        const data = await response.json();
        if (!response.ok) throw new Error(data.error);
        setProducts(data.products);
        setHistory(data.history ?? []);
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
  }, [requested]);
  const head =
    requested === undefined && revision === undefined
      ? products[0]
      : products.find((p) => p.product === requested);
  const product =
    revision === undefined
      ? head
      : history.find(
          (p) => p.product === requested && String(p.revision) === revision,
        );
  const missing =
    !product && (requested !== undefined || revision !== undefined);
  const historical = product?.revision !== head?.revision;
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
      {status === "ready" && products.length > 0 && (
        <div className="product-picker">
          <label>
            Product
            <select
              value={head?.product ?? ""}
              onChange={(e) =>
                router.push(
                  `/graph?product=${encodeURIComponent(e.target.value)}`,
                )
              }
            >
              {!head && (
                <option value="" disabled>
                  Choose a product
                </option>
              )}
              {products.map((p) => (
                <option key={p.product} value={p.product}>
                  {p.product}
                  {p.items[0]?.name && p.items[0].name !== p.product
                    ? ` · ${p.items[0].name}`
                    : ""}
                </option>
              ))}
            </select>
          </label>
          {head && (
            <label>
              Revision
              <select
                value={product?.revision ?? ""}
                onChange={(e) =>
                  router.push(
                    `/graph?product=${encodeURIComponent(head.product)}&revision=${e.target.value}`,
                  )
                }
              >
                {!product && (
                  <option value="" disabled>
                    Choose revision
                  </option>
                )}
                {Array.from(
                  { length: head.revision },
                  (_, i) => head.revision - i,
                ).map((number) => (
                  <option key={number} value={number}>
                    {number}
                    {number === head.revision ? " · Latest" : ""}
                  </option>
                ))}
              </select>
            </label>
          )}
          {product && (
            <Link href={`/changes?id=${encodeURIComponent(product.changeId)}`}>
              View approved change
            </Link>
          )}
          {product && historical && head && (
            <Link href={`/graph?product=${encodeURIComponent(head.product)}`}>
              Historical view · Open latest
            </Link>
          )}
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
              {status === "ready"
                ? missing
                  ? "Graph not found"
                  : "No saved product yet"
                : "Product graph"}
            </h1>
            <p role={status === "error" || missing ? "alert" : undefined}>
              {status === "signed-out"
                ? "Sign in to view your saved products."
                : status === "error"
                  ? error
                  : missing
                    ? "This product or revision is unavailable. Check the link or choose a saved product."
                    : "Save a reviewed change to create its graph."}
            </p>
            <Link
              className="primary-button"
              href={
                status === "signed-out"
                  ? graphSignIn(requested, revision)
                  : "/changes"
              }
            >
              {status === "signed-out" ? "Sign in" : "Open changes"}
            </Link>
          </div>
        ) : (
          <Graph
            key={`${product.product}:${product.revision}`}
            revision={product.revision}
            artifactRevisions={product.artifactRevisions}
            sources={product.sources}
            onSource={(id) => void openSource(id)}
            workflow={{
              ...emptyWorkflow(),
              items: product.items,
              links: product.links,
            }}
            onPropose={
              historical
                ? undefined
                : (name, id) =>
                    router.push(
                      `/workspace?product=${encodeURIComponent(product.product)}&revision=${product.revision}&artifact=${encodeURIComponent(name)}&artifactId=${encodeURIComponent(id)}`,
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
