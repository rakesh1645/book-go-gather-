import type { LoaderFunctionArgs } from "react-router";
import API from "../../api/api";
import { mapPoolEventToEvent } from "../utils/poolEvents";

function slugifyCityName(name: string): string {
  return String(name ?? "")
    .trim()
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function normalizeCatFromUrl(raw: string, city: string | undefined): string {
  const decoded = decodeURIComponent(String(raw ?? "")).trim();
  if (!decoded) return "";
  const citySlug = city ? slugifyCityName(city) : "";
  if (citySlug) {
    // City-only path: `/events/ajmer` means "all categories in Ajmer" (no `cat` filter).
    if (decoded === citySlug) return "";

    const suffix = `-${citySlug}`;
    if (decoded.endsWith(suffix) && decoded.length > suffix.length) {
      return decoded.slice(0, -suffix.length);
    }
  }
  return decoded;
}

/**
 * SSR-friendly loader for /events pages so JSON-LD renders in initial HTML (Ctrl+U).
 * React Router will also run this on client navigations.
 */
export async function listingLoader({ request, params }: LoaderFunctionArgs) {
  const url = new URL(request.url);

  const q = url.searchParams.get("q") || undefined;
  const city = url.searchParams.get("city") || undefined;
  const price = url.searchParams.get("price") || undefined;
  const rating = url.searchParams.get("rating") || undefined;
  const date = url.searchParams.get("date") || undefined;
  const sort = url.searchParams.get("sort") || undefined;

  // Keep consistent with ListingPage behaviour: prefer /events/:cat path.
  const catFromPath = typeof params.cat === "string" ? params.cat : "";
  const catFromQuery = url.searchParams.get("cat") || "";
  const catRaw = (catFromPath || catFromQuery).trim();
  const catNormalized = normalizeCatFromUrl(catRaw, city);
  const cat = catNormalized || undefined;

  try {
    const [eventsRes, categoriesRes] = await Promise.all([
      API.get("/get-all-events", {
        params: {
          cat,
          q,
          city,
          price,
          rating,
          date,
          sort,
        },
      }),
      API.get("/categories"),
    ]);

    const rawEvents = Array.isArray(eventsRes.data?.events) ? eventsRes.data.events : [];
    const initialEvents = rawEvents.map((e: Record<string, unknown>) => mapPoolEventToEvent(e));

    const rawCats = categoriesRes.data?.categories;
    const initialCategories =
      Array.isArray(rawCats) && rawCats.length > 0
        ? (rawCats as Record<string, unknown>[])
        : [];

    return { initialEvents, initialCategory: catNormalized, initialCategories };
  } catch {
    return { initialEvents: [], initialCategory: catNormalized, initialCategories: [] };
  }
}

