import Link from "next/link";
import type { ReactNode } from "react";

export function WorkspaceHeader({
  active,
  onHome,
  children,
}: {
  active: "objectives" | "changes" | "graph";
  onHome?: () => void;
  children?: ReactNode;
}) {
  return (
    <header className="workspace-header">
      {onHome ? (
        <button
          className="workspace-brand"
          onClick={onHome}
          aria-label="Caid Labs home"
        >
          caid<span>.</span>
        </button>
      ) : (
        <Link
          className="workspace-brand"
          href="/workspace"
          aria-label="Caid Labs home"
        >
          caid<span>.</span>
        </Link>
      )}
      <nav aria-label="Workspace">
        {[
          ["objectives", "/workspace", "Objectives"],
          ["changes", "/changes", "Changes"],
          ["graph", "/graph", "Graph"],
        ].map(([id, href, label]) => (
          <Link
            key={id}
            href={href}
            aria-current={active === id ? "page" : undefined}
            onClick={id === "objectives" && onHome ? (event) => {
              event.preventDefault();
              onHome();
            } : undefined}
          >
            {label}
          </Link>
        ))}
      </nav>
      {children && <div className="workspace-header-actions">{children}</div>}
    </header>
  );
}
