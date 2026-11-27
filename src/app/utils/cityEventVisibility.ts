import type { Event } from "../data";
import {
  categoryIdsForCityName,
  hasCityRow,
  parseCityCategoryIdsFromJson,
  type CityApiRow,
} from "./cityCategories";
import { mapApiCategoriesToUi, eventMatchesCategoryRow } from "./categoriesApi";

export function eventsForCityName(events: Event[], cityName: string): Event[] {
  const needle = cityName.trim().toLowerCase();
  if (!needle) return events;
  return events.filter((e) => e.city.trim().toLowerCase() === needle);
}

export function categoryApiRowHasEvents(
  row: Record<string, unknown>,
  scopeEvents: Event[],
): boolean {
  const mapped = mapApiCategoriesToUi(
    [row] as unknown as Parameters<typeof mapApiCategoriesToUi>[0],
  );
  const cat = mapped[0];
  if (!cat) return false;
  return scopeEvents.some((ev) => eventMatchesCategoryRow(ev.category, cat));
}

type CategoryRowsForCityOptions = {
  exploreByOnly?: boolean;
  limit?: number;
};

/** Categories that should appear for a city (or globally when no city is selected). */
export function categoryRowsForCityDisplay(
  categoriesRaw: Record<string, unknown>[],
  cityRows: CityApiRow[],
  cityName: string,
  scopeEvents: Event[],
  options?: CategoryRowsForCityOptions,
): Record<string, unknown>[] {
  if (!categoriesRaw.length) return [];

  const sel = cityName.trim();
  const cityKnown = Boolean(sel && hasCityRow(cityRows, sel));
  const allowedCategoryIds = categoryIdsForCityName(cityRows, sel);
  const byId = new Map(
    categoriesRaw.map((r) => [Number(r.id), r] as const),
  );

  let rows: Record<string, unknown>[];

  if (allowedCategoryIds.length > 0) {
    const cityEvents = eventsForCityName(scopeEvents, sel);
    rows = allowedCategoryIds
      .map((id) => byId.get(id))
      .filter((r): r is Record<string, unknown> => r != null)
      .filter((r) => categoryApiRowHasEvents(r, cityEvents));
  } else if (cityKnown) {
    rows = [];
  } else {
    rows = categoriesRaw
      .filter((r) => !options?.exploreByOnly || Number(r.explore_by ?? 0) === 1)
      .filter((r) => categoryApiRowHasEvents(r, scopeEvents));
  }

  if (options?.limit != null) {
    return rows.slice(0, options.limit);
  }
  return rows;
}

export function cityHasListingEvents(
  cityName: string,
  cityRows: CityApiRow[],
  categoriesRaw: Record<string, unknown>[],
  allEvents: Event[],
): boolean {
  const name = cityName.trim();
  if (!name) return false;

  const allowedIds = categoryIdsForCityName(cityRows, name);
  if (allowedIds.length === 0) return false;

  const cityEvents = eventsForCityName(allEvents, name);
  if (cityEvents.length === 0) return false;

  const byId = new Map(categoriesRaw.map((r) => [Number(r.id), r]));
  return allowedIds.some((id) => {
    const row = byId.get(id);
    return row != null && categoryApiRowHasEvents(row, cityEvents);
  });
}

export function cityNamesWithListingEvents(
  cityRows: CityApiRow[],
  categoriesRaw: Record<string, unknown>[],
  allEvents: Event[],
): string[] {
  const names: string[] = [];
  const seen = new Set<string>();

  for (const row of cityRows) {
    const cityName = String(row.city_name ?? "").trim();
    if (!cityName) continue;

    const allowedIds = parseCityCategoryIdsFromJson(row.categories_json);
    if (allowedIds.length === 0) continue;

    const cityEvents = eventsForCityName(allEvents, cityName);
    if (cityEvents.length === 0) continue;

    const byId = new Map(categoriesRaw.map((r) => [Number(r.id), r]));
    const hasAny = allowedIds.some((id) => {
      const catRow = byId.get(id);
      return catRow != null && categoryApiRowHasEvents(catRow, cityEvents);
    });

    if (hasAny) {
      const key = cityName.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        names.push(cityName);
      }
    }
  }

  return names.sort((a, b) => a.localeCompare(b));
}
