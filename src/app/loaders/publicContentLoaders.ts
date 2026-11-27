import type { LoaderFunctionArgs } from "react-router";
import { getPoolApiBase } from "../utils/poolApiBase";

async function fetchJson(url: string) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 12_000);
  try {
    return await fetch(url, {
      signal: ctrl.signal,
      headers: { Accept: "application/json" },
    });
  } finally {
    clearTimeout(timer);
  }
}

export async function blogPostLoader({ params }: LoaderFunctionArgs) {
  const slug = params.slug;
  if (!slug) return { blog: null };
  const base = getPoolApiBase();
  if (!base) return { blog: null };
  const res = await fetchJson(`${base}/blogs/${encodeURIComponent(String(slug))}`);
  if (!res.ok) return { blog: null };
  const data = (await res.json()) as { blog?: unknown };
  return { blog: data.blog ?? null };
}

export async function cmsPageLoader({ params }: LoaderFunctionArgs) {
  const slug = params.slug;
  if (!slug) return { page: null };
  const base = getPoolApiBase();
  if (!base) return { page: null };
  const res = await fetchJson(`${base}/cms-pages/${encodeURIComponent(String(slug))}`);
  if (!res.ok) return { page: null };
  const data = (await res.json()) as { page?: unknown };
  return { page: data.page ?? null };
}
