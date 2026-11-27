import type { LoaderFunctionArgs } from "react-router";
import API from "../../api/api";

/**
 * SSR-friendly loader for `/event/:id` so meta tags + JSON-LD render in initial HTML (Ctrl+U).
 */
export async function eventDetailLoader({ params }: LoaderFunctionArgs) {
  const id = String(params.id ?? "").trim();
  if (!id) return { initialEvent: null, initialCategories: [] };

  try {
    const [eventRes, categoriesRes] = await Promise.all([
      API.get(`/event-by-id/${encodeURIComponent(id)}`),
      API.get("/categories"),
    ]);
    const rawEvent = eventRes.data?.event as Record<string, unknown> | undefined;
    const rawCats = categoriesRes.data?.categories;
    const initialCategories =
      Array.isArray(rawCats) && rawCats.length > 0
        ? (rawCats as Record<string, unknown>[])
        : [];
    return { initialEvent: rawEvent ?? null, initialCategories };
  } catch {
    return { initialEvent: null, initialCategories: [] };
  }
}

