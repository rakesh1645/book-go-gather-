export type VenueDetailRow = {
  header: string;
  description: string;
  icon: string;
  link?: string;
};

export function normalizeVenueDetailRow(raw: unknown): VenueDetailRow | null {
  if (!raw || typeof raw !== "object") return null;
  const row = raw as Record<string, unknown>;
  const header = String(row.header ?? row.title ?? "").trim();
  const description = String(row.description ?? row.value ?? "").trim();
  const link = String(row.link ?? row.url ?? "").trim();
  if (!header && !description && !link) return null;
  return {
    header: header || "Detail",
    description,
    icon: String(row.icon ?? "check").trim() || "check",
    ...(link ? { link } : {}),
  };
}

export function parseVenueDetails(
  raw: unknown,
  legacy?: {
    location?: string;
    meetupPoint?: string;
    googleMapLink?: string;
  },
): VenueDetailRow[] {
  let parsed: unknown = raw;
  if (typeof raw === "string" && raw.trim()) {
    try {
      parsed = JSON.parse(raw);
    } catch {
      parsed = [];
    }
  }
  const rows = Array.isArray(parsed)
    ? parsed.map(normalizeVenueDetailRow).filter((r): r is VenueDetailRow => r != null)
    : [];

  if (rows.length > 0) return rows;

  const fallback: VenueDetailRow[] = [];
  const location = String(legacy?.location ?? "").trim();
  const meetup = String(legacy?.meetupPoint ?? "").trim();
  const mapLink = String(legacy?.googleMapLink ?? "").trim();

  if (location) {
    fallback.push({ header: "Location", description: location, icon: "check" });
  }
  if (meetup) {
    fallback.push({ header: "Meetup Point", description: meetup, icon: "check" });
  }
  if (mapLink) {
    fallback.push({
      header: "Quick Links",
      description: "",
      icon: "check",
      link: mapLink,
    });
  }
  return fallback;
}

export function emptyVenueDetailRow(): VenueDetailRow {
  return { header: "", description: "", icon: "check" };
}
