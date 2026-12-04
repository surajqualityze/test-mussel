// Table of contents from a compiled article: walks the element tree an MDX component returns
// and collects its `##` headings. No file reads, so pages stay fully static.

import { isValidElement, type ReactNode } from "react";
import { headingId } from "./meta";

/** Plain text of a heading's children (string, nested emphasis, arrays). */
export function textOf(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join("");
  if (isValidElement<{ children?: ReactNode }>(node)) return textOf(node.props.children);
  return "";
}

/**
 * `h2` elements in document order. `h2Type` is the component MDX renders `##` with (from
 * mdx-components); plain "h2" elements also count. Does not descend into other components.
 */
export function collectHeadings(tree: ReactNode, h2Type: unknown): { id: string; text: string }[] {
  const out: { id: string; text: string }[] = [];
  const visit = (node: ReactNode) => {
    if (Array.isArray(node)) return node.forEach(visit);
    if (!isValidElement<{ children?: ReactNode }>(node)) return;
    if (node.type === h2Type || node.type === "h2") {
      const text = textOf(node.props.children);
      out.push({ id: headingId(text), text });
    } else if (typeof node.type !== "function") {
      visit(node.props.children);
    }
  };
  visit(tree);
  return out;
}
