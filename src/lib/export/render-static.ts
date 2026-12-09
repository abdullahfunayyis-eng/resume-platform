import { Fragment, isValidElement, type ReactNode } from "react";

/**
 * Minimal static HTML renderer for simple presentational trees (plain DOM
 * elements, fragments and function components without hooks) — used for the
 * PDF, where Next.js doesn't allow react-dom/server. Output is verified
 * against react-dom/server in render-static.test.tsx.
 */
const VOID = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"]);
const UNITLESS = new Set(["lineHeight", "fontWeight", "opacity", "zIndex", "flex", "flexGrow", "flexShrink", "order", "zoom", "orphans", "widows"]);
const ATTR = { className: "class", htmlFor: "for" } as Record<string, string>;

const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#x27;" })[c]!);
const escapeText = escapeHtml;
const escapeAttr = escapeHtml;
const kebab = (k: string) => k.replace(/[A-Z]/g, (m) => "-" + m.toLowerCase());

function styleString(style: Record<string, unknown>): string {
  return Object.entries(style)
    .filter(([, v]) => v !== null && v !== undefined && v !== "" && typeof v !== "boolean")
    .map(([k, v]) => `${kebab(k)}:${typeof v === "number" && v !== 0 && !UNITLESS.has(k) ? `${v}px` : String(v)}`)
    .join(";");
}

export function renderStatic(node: ReactNode): string {
  if (node === null || node === undefined || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number" || typeof node === "bigint") return escapeText(String(node));
  if (Array.isArray(node)) return node.map(renderStatic).join("");
  if (!isValidElement(node)) throw new Error("renderStatic: unsupported node");

  const { type } = node;
  const props = (node.props ?? {}) as Record<string, unknown> & { children?: ReactNode };
  if (type === Fragment) return renderStatic(props.children);
  if (typeof type === "function") return renderStatic((type as (p: unknown) => ReactNode)(props));
  if (typeof type !== "string") throw new Error("renderStatic: unsupported element type");
  if (!/^[a-z][a-z0-9-]*$/.test(type)) throw new Error("renderStatic: bad tag");

  let attrs = "";
  for (const [key, value] of Object.entries(props)) {
    if (key === "children" || key === "key" || key === "ref" || value === null || value === undefined || value === false) continue;
    if (key.startsWith("on") || key === "dangerouslySetInnerHTML") throw new Error("renderStatic: unsupported prop " + key);
    if (key === "style") {
      const css = styleString(value as Record<string, unknown>);
      if (css) attrs += ` style="${escapeAttr(css)}"`;
      continue;
    }
    const name = ATTR[key] ?? key;
    attrs += value === true ? ` ${name}=""` : ` ${name}="${escapeAttr(String(value))}"`;
  }
  if (VOID.has(type)) return `<${type}${attrs}/>`;
  return `<${type}${attrs}>${renderStatic(props.children)}</${type}>`;
}
