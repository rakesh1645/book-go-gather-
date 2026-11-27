import type { Category } from "../data";

const COLORS = [
  "#3B82F6", "#22C55E", "#0EA5E9", "#EC4899", "#10B981", "#8B5CF6",
  "#F59E0B", "#06B6D4", "#EF4444", "#F97316", "#D946EF",
];

const ICONS = [
  "Waves", "Footprints", "Compass", "Music", "Mountain", "Gamepad2",
  "Baby", "UtensilsCrossed", "Heart", "Palette", "UsersRound",
] as const;

/** URL/query slug for ?cat= — matches listing filter when events use same slug. */
export function slugifyCategoryName(name: string): string {
  const s = name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return s || "category";
}

/**
 * True when a pool event's `category` string belongs to this UI category row.
 * Events may store slug, slugified name, or display name (legacy / imports).
 */
export function eventMatchesCategoryRow(
  eventCategory: string,
  row: Category,
): boolean {
  const ec = String(eventCategory ?? "").trim();
  if (!ec) return false;
  const id = row.id.trim().toLowerCase();
  if (ec.toLowerCase() === id) return true;
  if (ec === row.name) return true;
  const fromEvent = slugifyCategoryName(ec);
  if (fromEvent === id) return true;
  if (fromEvent === slugifyCategoryName(row.name)) return true;
  return false;
}

type CategoryApiRow = {
  id: number;
  name: string;
  slug?: unknown;
  icon?: unknown;
  og_image?: unknown;
  content?: unknown;
  meta_title?: unknown;
  meta_desc?: unknown;
  meta_keywords?: unknown;
  meta_author?: unknown;
};

/** Path/URL for OG & Twitter on `/events/:category-:city` when set; else uploaded `icon` if it looks like an image URL. */
export function categoryListingShareImageRaw(
  row: Pick<Category, "og_image" | "icon"> | null | undefined,
): string | null {
  if (!row) return null;
  const og = String(row.og_image ?? "").trim();
  if (og) return og;
  const ic = String(row.icon ?? "").trim();
  if (!ic) return null;
  if (/^https?:\/\//i.test(ic) || ic.startsWith("//")) return ic;
  if (ic.startsWith("/")) return ic;
  if (/\.[a-z0-9]{2,4}(\?|#|$)/i.test(ic)) return ic;
  return null;
}

export function mapApiCategoriesToUi(rows: CategoryApiRow[]): Category[] {
  return rows.map((row, i) => ({
    id:
      typeof row.slug === "string" && row.slug.trim() !== ""
        ? row.slug.trim().toLowerCase()
        : slugifyCategoryName(row.name),
    name: row.name,
    icon:
      typeof (row as { icon?: unknown }).icon === "string" &&
      String((row as { icon?: unknown }).icon).trim() !== ""
        ? String((row as { icon?: unknown }).icon)
        : ICONS[i % ICONS.length],
    count: 0,
    color: COLORS[i % COLORS.length],
    content:
      typeof row.content === "string" && row.content.trim() !== ""
        ? row.content
        : null,
    meta_title:
      typeof row.meta_title === "string" && row.meta_title.trim() !== ""
        ? row.meta_title
        : null,
    meta_desc:
      typeof row.meta_desc === "string" && row.meta_desc.trim() !== ""
        ? row.meta_desc
        : null,
    meta_keywords:
      typeof row.meta_keywords === "string" && row.meta_keywords.trim() !== ""
        ? row.meta_keywords
        : null,
    meta_author:
      typeof row.meta_author === "string" && row.meta_author.trim() !== ""
        ? row.meta_author
        : null,
    og_image:
      typeof row.og_image === "string" && row.og_image.trim() !== ""
        ? row.og_image.trim()
        : null,
  }));
}
