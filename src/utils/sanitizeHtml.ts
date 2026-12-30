/**
 * Strict allowlist HTML sanitizer built on the browser's DOMParser.
 * Protects rich-text message rendering and print previews from XSS
 * (strips scripts, event handlers, dangerous protocols, and unsafe CSS).
 */

const ALLOWED_TAGS = new Set([
  "p",
  "br",
  "div",
  "span",
  "strong",
  "b",
  "em",
  "i",
  "u",
  "s",
  "strike",
  "del",
  "sub",
  "sup",
  "ul",
  "ol",
  "li",
  "blockquote",
  "code",
  "pre",
  "hr",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "a",
  "table",
  "thead",
  "tbody",
  "tfoot",
  "tr",
  "th",
  "td",
  "img",
]);

const DROP_WITH_CONTENT = new Set([
  "script",
  "style",
  "iframe",
  "object",
  "embed",
  "svg",
  "math",
  "noscript",
  "template",
  "form",
]);

const SAFE_URL_PROTOCOLS = new Set(["http:", "https:", "mailto:", "tel:"]);

export function isSafeUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith("#") || trimmed.startsWith("/")) return true;
  try {
    const parsed = new URL(trimmed, "https://ustmb.ac.ir");
    return SAFE_URL_PROTOCOLS.has(parsed.protocol.toLowerCase());
  } catch {
    return false;
  }
}

export interface SanitizeOptions {
  /** When false, external http(s) image src values are stripped to prevent tracking pixels. */
  allowRemoteImages?: boolean;
}

const SAFE_STYLE_PROPS = new Set(["text-align", "direction"]);

const filterSafeStyle = (raw: string): string => {
  const kept: string[] = [];
  raw.split(";").forEach((part) => {
    const idx = part.indexOf(":");
    if (idx <= 0) return;
    const prop = part.slice(0, idx).trim().toLowerCase();
    const val = part.slice(idx + 1).trim().toLowerCase();
    if (!SAFE_STYLE_PROPS.has(prop)) return;
    if (prop === "text-align" && /^(right|left|center|justify|start|end)$/.test(val)) {
      kept.push(`${prop}: ${val}`);
    } else if (prop === "direction" && /^(rtl|ltr)$/.test(val)) {
      kept.push(`${prop}: ${val}`);
    }
  });
  return kept.join("; ");
};

const sanitizeElement = (
  node: Node,
  doc: Document,
  options: SanitizeOptions,
): Node | null => {
  if (node.nodeType === Node.TEXT_NODE) {
    return doc.createTextNode(node.textContent ?? "");
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return null;

  const el = node as Element;
  const tag = el.tagName.toLowerCase();
  if (DROP_WITH_CONTENT.has(tag)) return null;

  if (!ALLOWED_TAGS.has(tag)) {
    const frag = doc.createDocumentFragment();
    Array.from(el.childNodes).forEach((child) => {
      const clean = sanitizeElement(child, doc, options);
      if (clean) frag.appendChild(clean);
    });
    return frag;
  }

  const out = doc.createElement(tag);

  // Copy strictly allowlisted attributes
  const dir = el.getAttribute("dir");
  if (dir && /^(rtl|ltr|auto)$/i.test(dir)) {
    out.setAttribute("dir", dir.toLowerCase());
  }
  const style = el.getAttribute("style");
  if (style) {
    const safeStyle = filterSafeStyle(style);
    if (safeStyle) out.setAttribute("style", safeStyle);
  }

  if (tag === "a") {
    const href = el.getAttribute("href") ?? "";
    if (isSafeUrl(href)) {
      out.setAttribute("href", href.trim());
      out.setAttribute("target", "_blank");
      out.setAttribute("rel", "noopener noreferrer");
    }
  } else if (tag === "th" || tag === "td") {
    const colspan = el.getAttribute("colspan");
    const rowspan = el.getAttribute("rowspan");
    if (colspan && /^\d+$/.test(colspan)) out.setAttribute("colspan", colspan);
    if (rowspan && /^\d+$/.test(rowspan)) out.setAttribute("rowspan", rowspan);
  } else if (tag === "img") {
    const src = (el.getAttribute("src") ?? "").trim();
    const alt = el.getAttribute("alt") ?? "";
    const isRemote = /^https?:\/\//i.test(src);
    if (isSafeUrl(src) && (!isRemote || options.allowRemoteImages !== false)) {
      out.setAttribute("src", src);
      out.setAttribute("alt", alt);
      out.setAttribute("loading", "lazy");
    } else {
      out.setAttribute("alt", alt || "[تصویر خارجی مسدود شد]");
    }
  }

  Array.from(el.childNodes).forEach((child) => {
    const clean = sanitizeElement(child, doc, options);
    if (clean) out.appendChild(clean);
  });

  return out;
};

export function sanitizeHtml(
  dirty: string,
  options: SanitizeOptions = { allowRemoteImages: true },
): string {
  if (!dirty) return "";
  if (typeof DOMParser === "undefined") {
    return dirty
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }
  const parser = new DOMParser();
  const parsed = parser.parseFromString(dirty, "text/html");
  const container = parsed.createElement("div");
  Array.from(parsed.body.childNodes).forEach((child) => {
    const clean = sanitizeElement(child, parsed, options);
    if (clean) container.appendChild(clean);
  });
  return container.innerHTML;
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
