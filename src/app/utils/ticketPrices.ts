export type TicketPriceRow = {
  type: string;
  price: number | string;
  capacity?: number | string;
};

export type ResolvedTicketPrices = {
  adult: number;
  child: number;
  senior: number;
};

export type DynamicTicketOption = {
  type: string;
  label: string;
  price: number;
  capacity: number;
};

/** Normalize any ticket rows (dynamic names). Drops empty types. */
export function normalizeTicketRows(
  rows: TicketPriceRow[] | null | undefined,
): DynamicTicketOption[] {
  if (!Array.isArray(rows)) return [];
  const out: DynamicTicketOption[] = [];
  const seen = new Set<string>();
  for (const row of rows) {
    const type = String(row?.type ?? "").trim();
    if (!type) continue;
    const key = type.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    const price = Number(row.price);
    const capacity = Number(row.capacity);
    out.push({
      type,
      label: type,
      price: Number.isFinite(price) && price >= 0 ? Math.round(price) : 0,
      capacity: Number.isFinite(capacity) && capacity >= 0 ? Math.round(capacity) : 0,
    });
  }
  return out;
}

/** Use DB ticket-type prices; fall back to event.price only when a row is missing. */
export function resolveTicketPrices(
  rows: TicketPriceRow[] | null | undefined,
  fallbackEventPrice = 0,
): ResolvedTicketPrices {
  const fallback =
    Number.isFinite(Number(fallbackEventPrice)) && Number(fallbackEventPrice) > 0
      ? Number(fallbackEventPrice)
      : 0;

  const priceFor = (typeName: string): number | null => {
    const row = rows?.find(
      (r) => String(r.type ?? "").trim().toLowerCase() === typeName.toLowerCase(),
    );
    if (!row) return null;
    const n = Number(row.price);
    return Number.isFinite(n) && n >= 0 ? n : null;
  };

  const normalized = normalizeTicketRows(rows);
  const firstPaid = normalized.find((t) => t.price > 0)?.price ?? fallback;

  const adult = priceFor("Adult") ?? firstPaid;
  const child = priceFor("Child") ?? adult;
  const senior = priceFor("Senior") ?? adult;

  return { adult, child, senior };
}

export function emptyTicketQtyMap(rows: DynamicTicketOption[]): Record<string, number> {
  const map: Record<string, number> = {};
  for (const row of rows) map[row.type] = 0;
  return map;
}

export function totalFromQtyMap(qty: Record<string, number>): number {
  return Object.values(qty).reduce((s, n) => s + (Number(n) || 0), 0);
}

export function subtotalFromQtyMap(
  qty: Record<string, number>,
  rows: DynamicTicketOption[],
): number {
  let sum = 0;
  for (const row of rows) {
    sum += (Number(qty[row.type]) || 0) * row.price;
  }
  return sum;
}

/** Payload for create-order / pending booking */
export function ticketsPayloadFromQtyMap(
  qty: Record<string, number>,
  rows: DynamicTicketOption[],
) {
  const breakdown = rows
    .map((row) => ({
      type: row.type,
      qty: Number(qty[row.type]) || 0,
      unit_price: row.price,
    }))
    .filter((r) => r.qty > 0);
  const prices: Record<string, number> = {};
  for (const row of rows) prices[row.type] = row.price;
  const counts: Record<string, number> = {};
  for (const row of breakdown) counts[row.type] = row.qty;
  // Legacy keys for older servers
  counts.adult = Number(qty.Adult ?? qty.adult ?? 0);
  counts.child = Number(qty.Child ?? qty.child ?? 0);
  counts.senior = Number(qty.Senior ?? qty.senior ?? 0);
  return { ...counts, breakdown, prices };
}
