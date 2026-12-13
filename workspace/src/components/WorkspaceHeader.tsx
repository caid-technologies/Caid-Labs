"use client";

import Link from "next/link";
import type { ReactNode } from "react";

export function WorkspaceHeader({
  active,
  onHome,
  canNavigate,
  children,
}: {
  active?: "objectives" | "changes" | "graph";
  onHome?: () => void;
  canNavigate?: () => boolean;
  children?: ReactNode;
}) {
  return (
    <header className="workspace-header">
      {onHome ? (
        <button
          className="workspace-brand"
          onClick={() => {
            if (canNavigate?.() !== false) onHome();
          }}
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
            onClick={(event) => {
              if (canNavigate?.() === false) {
                event.preventDefault();
                return;
              }
              if (id === "objectives" && onHome) {
                event.preventDefault();
                onHome();
              }
            }}
          >
            {label}
          </Link>
        ))}
      </nav>
      {children && <div className="workspace-header-actions">{children}</div>}
    </header>
  );
}
