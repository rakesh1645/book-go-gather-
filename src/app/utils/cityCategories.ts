/** Parse `cities.categories_json`: id array and/or legacy `{ id }` objects. */
export function parseCityCategoryIdsFromJson(raw: unknown): number[] {
  if (raw == null) return [];
  let v: unknown = raw;
  if (typeof raw === "string") {
    try {
      v = JSON.parse(raw);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(v)) return [];
  const out: number[] = [];
  const seen = new Set<number>();
  for (const x of v) {
    let n: number;
    if (x != null && typeof x === "object" && !Array.isArray(x) && "id" in x) {
      n = Number((x as { id: unknown }).id);
    } else {
      n = Number(x);
    }
    if (Number.isFinite(n) && n > 0 && !seen.has(n)) {
      seen.add(n);
      out.push(n);
    }
  }
  return out;
}

export type CityApiRow = {
  city_name?: unknown;
  categories_json?: unknown;
};

export function categoryIdsForCityName(
  cities: CityApiRow[],
  cityName: string,
): number[] {
  const n = cityName.trim().toLowerCase();
  if (!n) return [];
  const row = cities.find(
    (c) => String(c.city_name ?? "").trim().toLowerCase() === n,
  );
  if (!row) return [];
  return parseCityCategoryIdsFromJson(row.categories_json);
}

/** True if this city name exists in the cities API list (even with zero category ids). */
export function hasCityRow(cities: CityApiRow[], cityName: string): boolean {
  const n = cityName.trim().toLowerCase();
  if (!n) return false;
  return cities.some(
    (c) => String(c.city_name ?? "").trim().toLowerCase() === n,
  );
}
