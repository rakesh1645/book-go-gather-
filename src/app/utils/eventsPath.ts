import { getStoredSelectedCity } from "./selectedCity";

export function slugifyCityName(name: string): string {
  const s = String(name ?? "")
    .trim()
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return s;
}

export function buildEventsCategoryPath(categoryId: string, cityName?: string | null): string {
  const baseCity = String(cityName ?? "").trim();
  const citySlug = baseCity ? slugifyCityName(baseCity) : "";
  const path = citySlug ? `${categoryId}-${citySlug}` : categoryId;
  return `/events/${encodeURIComponent(path)}`;
}

/** Convenience for components that don't receive city prop. */
export function buildEventsCategoryPathFromStoredCity(categoryId: string): string {
  return buildEventsCategoryPath(categoryId, getStoredSelectedCity());
}

export function slugifyCategoryName(name: string): string {
  return String(name ?? "")
    .trim()
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Slugify a free-form event title for use in the URL. */
export function slugifyEventTitle(name: string): string {
  return String(name ?? "")
    .trim()
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * SEO-friendly event detail route: `/event/:category-:city/:title/:id`
 * Example: `/event/water-parks-ajmer/dancing-event/6`
 *
 * The title segment is optional from the route's perspective – if no title is
 * supplied (or it slugifies to an empty string) we fall back to the older
 * `/event/:slug/:id` shape so callers without a title still produce a valid
 * URL.
 */
export function buildEventDetailPath(args: {
  id: string | number;
  category: string;
  city: string;
  title?: string | null;
}): string {
  const id = encodeURIComponent(String(args.id));
  const categorySlug = slugifyCategoryName(args.category);
  const citySlug = slugifyCityName(args.city);
  const slug = `${categorySlug}-${citySlug}`.replace(/^-+|-+$/g, "");
  const titleSlug = slugifyEventTitle(args.title ?? "");
  const baseSlug = encodeURIComponent(slug || "event");
  if (titleSlug) {
    return `/event/${baseSlug}/${encodeURIComponent(titleSlug)}/${id}`;
  }
  return `/event/${baseSlug}/${id}`;
}

