import type { Event } from "../data";

export function getApiOrigin(): string {
  return (import.meta.env.VITE_API_URL || "").replace(/\/api\/pool\/?$/, "");
}

/** Turn stored paths (e.g. `/uploads/...`) into a browser-loadable absolute URL. */
export function resolvePoolMediaUrl(raw: string | null | undefined): string {
  const s = String(raw ?? "").trim();
  if (!s) return "";
  if (/^https?:\/\//i.test(s) || s.startsWith("data:") || s.startsWith("blob:")) {
    return s;
  }
  const apiOrigin = getApiOrigin();
  return `${apiOrigin}${s.startsWith("/") ? s : `/${s}`}`;
}

const PLACEHOLDER =
  "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=800";

/** Map pool `poolevents` row → listing `Event` card shape. */
export function mapPoolEventToEvent(e: Record<string, unknown>): Event {
  const apiOrigin = getApiOrigin();
  const image = (e.image as string) || "";
  const imageUrl =
    image && (image.startsWith("http") ? image : `${apiOrigin}${image}`);

  const loc = String(e.location ?? "");
  const dbCity = String(e.city ?? "").trim();
  const cityParts = loc.split(",");
  const fallbackCity =
    cityParts.length > 1 ? cityParts[cityParts.length - 1].trim() : loc || "—";
  const city = dbCity || fallbackCity;
  const startDate = e.event_date ? String(e.event_date) : "";
  const endDate = e.event_end_date ? String(e.event_end_date) : "";
  const dateLabel =
    startDate && endDate && endDate !== startDate
      ? `${startDate} to ${endDate}`
      : startDate || "—";

  return {
    id: String(e.id),
    title: String(e.title ?? ""),
    category: String(e.category ?? ""),
    price: Number(e.price) || 0,
    originalPrice:
      e.originalPrice != null && e.originalPrice !== ""
        ? Number(e.originalPrice)
        : undefined,
    rating: typeof e.rating === "number" ? e.rating : 4.5,
    reviewCount: 0,
    location: loc,
    city,
    image: imageUrl || PLACEHOLDER,
    date: dateLabel,
    time: e.event_time ? String(e.event_time) : "—",
    duration: String(e.duration ?? "—"),
    ageLimit: "All Ages",
    description: String(e.description ?? ""),
    inclusions: [],
    exclusions: [],
    featured: Boolean(e.featured),
    trending: Boolean(e.trending),
    verified: Boolean(e.verified),
    offer: e.offer ? String(e.offer) : undefined,
  };
}
