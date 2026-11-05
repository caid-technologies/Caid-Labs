import { Children, createElement, isValidElement, type ReactNode } from "react";
import { renderToStaticMarkup, renderToString } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { WorkspaceHeader } from "./WorkspaceHeader";
import App from "../App";

const route = vi.hoisted(() => ({ pathname: "/workspace" }));
vi.mock("next/navigation", () => ({ usePathname: () => route.pathname }));

type ElementProps = {
  children?: ReactNode;
  href?: string;
  onClick?: (event: { preventDefault: () => void }) => void;
};
function linkProps(node: ReactNode, href: string): ElementProps | undefined {
  for (const child of Children.toArray(node)) {
    if (!isValidElement<ElementProps>(child)) continue;
    if (child.props.href === href) return child.props;
    const found = linkProps(child.props.children, href);
    if (found) return found;
  }
}

it("keeps navigation in place when the selected review has unsaved edits", () => {
  const home = vi.fn();
  const header = WorkspaceHeader({
    active: "changes",
    onHome: home,
    canNavigate: () => false,
  });
  for (const href of ["/workspace", "/changes", "/graph"]) {
    const event = { preventDefault: vi.fn() };
    linkProps(header, href)?.onClick?.(event);
    expect(event.preventDefault).toHaveBeenCalledOnce();
  }
  expect(home).not.toHaveBeenCalled();
});

it("returns to the existing objective view after leaving a clean review", () => {
  const home = vi.fn();
  const header = WorkspaceHeader({
    active: "changes",
    onHome: home,
    canNavigate: () => true,
  });
  const event = { preventDefault: vi.fn() };
  linkProps(header, "/workspace")?.onClick?.(event);
  expect(home).toHaveBeenCalledOnce();
  expect(event.preventDefault).toHaveBeenCalledOnce();
  const graphEvent = { preventDefault: vi.fn() };
  linkProps(header, "/graph")?.onClick?.(graphEvent);
  expect(graphEvent.preventDefault).not.toHaveBeenCalled();
});

it("uses the same header for a directly opened change review", () => {
  route.pathname = "/changes";
  const html = renderToString(
    createElement(App, { initialView: "objectives" }),
  );
  expect(html).toContain('aria-current="page" href="/changes"');
  expect(html).not.toContain("Your workspace</h1>");
  expect((html.match(/<header class="workspace-header">/g) || []).length).toBe(
    1,
  );
  route.pathname = "/workspace";
  const header = renderToStaticMarkup(
    createElement(WorkspaceHeader, { active: "objectives" }),
  );
  expect(header).toContain('aria-current="page" href="/workspace"');
});
