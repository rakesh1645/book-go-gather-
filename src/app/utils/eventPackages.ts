export type EventPackageTicket = {
  type: string;
  price: number;
  capacity: number;
};

export type EventPackageSnapshot = {
  source_package_id: number | null;
  name: string;
  category: string;
  description: string;
  price: string;
  inclusions: string[];
  exclusions: string[];
  event_types: string[];
  images: string[];
  youtube_url: string | null;
  youtube_urls: string[];
  tickets: EventPackageTicket[];
  snapshot_at?: string;
};

function parseYoutubeUrls(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw.map((u) => String(u ?? "").trim()).filter(Boolean);
  }
  if (typeof raw === "string") {
    const value = raw.trim();
    if (!value) return [];
    try {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed)) {
        return parsed.map((u) => String(u ?? "").trim()).filter(Boolean);
      }
    } catch {
      // single legacy URL
    }
    return [value];
  }
  return [];
}
function safeArray(raw: unknown): unknown[] {
  if (Array.isArray(raw)) return raw;
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

function parseTickets(raw: unknown): EventPackageTicket[] {
  const rows = safeArray(raw);
  const out: EventPackageTicket[] = [];
  const seen = new Set<string>();
  for (const item of rows) {
    const row = item as { type?: unknown; price?: unknown; capacity?: unknown };
    const type = String(row?.type ?? "").trim();
    if (!type) continue;
    const key = type.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      type,
      price: Math.max(0, Math.round(Number(row?.price ?? 0))),
      capacity: Math.max(0, Math.round(Number(row?.capacity ?? 0))),
    });
  }
  return out;
}

export function parseEventPackages(raw: unknown): EventPackageSnapshot[] {
  return safeArray(raw)
    .map((item) => {
      const p = item as Record<string, unknown>;
      const name = String(p.name ?? "").trim();
      if (!name) return null;
      return {
        source_package_id:
          p.source_package_id != null
            ? Number(p.source_package_id)
            : p.id != null
              ? Number(p.id)
              : null,
        name,
        category: String(p.category ?? "").trim(),
        description: String(p.description ?? "").trim(),
        price: String(p.price ?? "").trim(),
        inclusions: safeArray(p.inclusions).map((x) => String(x ?? "").trim()).filter(Boolean),
        exclusions: safeArray(p.exclusions).map((x) => String(x ?? "").trim()).filter(Boolean),
        event_types: safeArray(p.event_types ?? p.eventTypes)
          .map((x) => String(x ?? "").trim())
          .filter(Boolean),
        images: safeArray(p.images).map((x) => String(x ?? "").trim()).filter(Boolean),
        youtube_urls: parseYoutubeUrls(p.youtube_urls ?? p.youtube_url ?? p.youtubeUrl),
        youtube_url:
          parseYoutubeUrls(p.youtube_urls ?? p.youtube_url ?? p.youtubeUrl)[0] ?? null,
        tickets: parseTickets(p.tickets),
        snapshot_at: p.snapshot_at ? String(p.snapshot_at) : undefined,
      } satisfies EventPackageSnapshot;
    })
    .filter((x): x is EventPackageSnapshot => x != null);
}

export function snapshotFromVendorPackage(row: Record<string, unknown>): EventPackageSnapshot {
  return {
    source_package_id: Number(row.id ?? 0) || null,
    name: String(row.name ?? "").trim(),
    category: String(row.category ?? "").trim(),
    description: String(row.description ?? "").trim(),
    price: String(row.price ?? "").trim(),
    inclusions: safeArray(row.inclusions).map((x) => String(x ?? "").trim()).filter(Boolean),
    exclusions: safeArray(row.exclusions).map((x) => String(x ?? "").trim()).filter(Boolean),
    event_types: safeArray(row.event_types ?? row.eventTypes)
      .map((x) => String(x ?? "").trim())
      .filter(Boolean),
    images: safeArray(row.images).map((x) => String(x ?? "").trim()).filter(Boolean),
    youtube_urls: parseYoutubeUrls(row.youtube_urls ?? row.youtube_url ?? row.youtubeUrl),
    youtube_url:
      parseYoutubeUrls(row.youtube_urls ?? row.youtube_url ?? row.youtubeUrl)[0] ?? null,
    tickets: parseTickets(row.tickets),
    snapshot_at: new Date().toISOString(),
  };
}

export function packageDisplayPrice(pkg: EventPackageSnapshot): number {
  const adult = pkg.tickets.find(
    (t) => String(t.type).toLowerCase() === "adult",
  );
  const adultPrice = adult?.price ?? 0;
  if (adultPrice > 0) return adultPrice;
  const firstPaid = pkg.tickets.find((t) => t.price > 0)?.price ?? 0;
  if (firstPaid > 0) return firstPaid;
  const parsed = Number(String(pkg.price).replace(/[^\d.]/g, ""));
  return Number.isFinite(parsed) && parsed > 0 ? Math.round(parsed) : 0;
}

export function resolveTicketPricesFromPackage(
  pkg: EventPackageSnapshot | null | undefined,
  fallbackPrice = 0,
) {
  if (!pkg) {
    return { adult: fallbackPrice, child: 0, senior: 0 };
  }
  const by = (name: string) =>
    pkg.tickets.find((t) => String(t.type).toLowerCase() === name)?.price ?? 0;
  const adult = by("adult");
  const child = by("child");
  const senior = by("senior");
  const base = adult > 0 ? adult : packageDisplayPrice(pkg);
  return {
    adult: base,
    child: child > 0 ? child : base,
    senior: senior > 0 ? senior : base,
  };
}
