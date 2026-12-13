// Carry the graph's identity through both account modes. Never accept a URL
// from the query string. Invalid or repeated identifiers must stay invalid.
export function graphSignIn(product?: string, revision?: string) {
  const query = new URLSearchParams({ view: "graph" });
  if (product !== undefined) query.set("product", product);
  if (revision !== undefined) query.set("revision", revision);
  return `/changes?${query}`;
}

export function requestedGraph(query: Pick<URLSearchParams, "get" | "getAll">) {
  if (query.get("view") !== "graph") return;
  const target = new URLSearchParams();
  for (const key of ["product", "revision"]) {
    const values = query.getAll(key);
    if (values.length) target.set(key, values.length === 1 ? values[0] : "");
  }
  return {
    href: target.size ? `/graph?${target}` : "/graph",
    login: target.size
      ? `/auth/login?view=graph&${target}`
      : "/auth/login?view=graph",
  };
}
