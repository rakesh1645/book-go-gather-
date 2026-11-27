import { useEffect, useLayoutEffect, useRef, useState } from "react";
import API from "../../api/api";

/** Nodes we append to document.head — removed on update/unmount (CSR path only) */
const HEAD_MARK = "data-ggh-global-head";

const INJECTED_META = 'meta[name="ggh-site-global-injected"]';

function replaceScriptsSoTheyRun(root: ParentNode) {
  root.querySelectorAll("script").forEach((node) => {
    const old = node as HTMLScriptElement;
    const s = document.createElement("script");
    for (const a of old.attributes) {
      s.setAttribute(a.name, a.value);
    }
    const hasSrc = Boolean(old.src || old.getAttribute("src"));
    if (!hasSrc) {
      s.textContent = old.textContent;
    }
    old.replaceWith(s);
  });
}

function injectHeadHtml(html: string): ChildNode[] {
  const trimmed = html.trim();
  if (!trimmed) return [];
  const tpl = document.createElement("template");
  tpl.innerHTML = trimmed;
  const appended: ChildNode[] = [];
  const children = Array.from(tpl.content.childNodes);
  for (const node of children) {
    if (node.nodeName === "SCRIPT") {
      const oldScript = node as HTMLScriptElement;
      const s = document.createElement("script");
      for (const a of oldScript.attributes) {
        s.setAttribute(a.name, a.value);
      }
      s.setAttribute(HEAD_MARK, "1");
      const hasSrc = Boolean(oldScript.src || oldScript.getAttribute("src"));
      if (!hasSrc) {
        s.textContent = oldScript.textContent;
      }
      document.head.appendChild(s);
      appended.push(s);
    } else if (node instanceof Element) {
      node.setAttribute(HEAD_MARK, "1");
      document.head.appendChild(node);
      appended.push(node);
    } else if (
      node.nodeType === Node.COMMENT_NODE ||
      node.nodeType === Node.TEXT_NODE
    ) {
      document.head.appendChild(node);
      appended.push(node);
    }
  }
  return appended;
}

/**
 * Append footer snippet as direct children of document.body (no wrapper div).
 * Scripts are cloned so they execute.
 */
function appendFooterHtmlToBodyEnd(footerHtml: string): ChildNode[] {
  const trimmed = footerHtml.trim();
  if (!trimmed) return [];
  const holder = document.createElement("div");
  holder.innerHTML = trimmed;
  replaceScriptsSoTheyRun(holder);
  const moved: ChildNode[] = [];
  while (holder.firstChild) {
    const n = holder.firstChild;
    document.body.appendChild(n);
    moved.push(n);
  }
  return moved;
}

/**
 * Admin Site HTML. SSR/index merge puts head+header in &lt;head&gt; and footer raw before &lt;/body&gt;.
 * CSR fallback: same — no site-global-* div wrappers in body.
 */
export function GlobalSiteHtml() {
  const [headHtml, setHeadHtml] = useState("");
  const [headerHtml, setHeaderHtml] = useState("");
  const [footerHtml, setFooterHtml] = useState("");
  const skipClient = useRef(false);
  const footerNodesRef = useRef<ChildNode[]>([]);

  useLayoutEffect(() => {
    skipClient.current = Boolean(document.querySelector(INJECTED_META));
  }, []);

  useEffect(() => {
    if (skipClient.current) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await API.get("/site-global-html");
        if (cancelled || !res.data?.success) return;
        setHeadHtml(String(res.data.head_html ?? ""));
        setHeaderHtml(String(res.data.header_html ?? ""));
        setFooterHtml(String(res.data.footer_html ?? ""));
      } catch {
        /* offline / CORS — page still works */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useLayoutEffect(() => {
    if (skipClient.current) return;
    document.head.querySelectorAll(`[${HEAD_MARK}]`).forEach((n) => n.remove());
    const combined = [headHtml, headerHtml].filter((s) => s.trim()).join("\n");
    const appended = injectHeadHtml(combined);
    return () => {
      appended.forEach((n) => n.parentNode?.removeChild(n));
    };
  }, [headHtml, headerHtml]);

  useLayoutEffect(() => {
    if (skipClient.current) return;
    footerNodesRef.current.forEach((n) => n.parentNode?.removeChild(n));
    footerNodesRef.current = [];
    if (!footerHtml.trim()) return;
    footerNodesRef.current = appendFooterHtmlToBodyEnd(footerHtml);
    return () => {
      footerNodesRef.current.forEach((n) => n.parentNode?.removeChild(n));
      footerNodesRef.current = [];
    };
  }, [footerHtml]);

  return null;
}
