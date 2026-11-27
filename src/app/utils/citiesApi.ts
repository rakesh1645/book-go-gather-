import API from "../../api/api";
import type { CityApiRow } from "./cityCategories";

type FetchCitiesOptions = {
  /** When set, API returns only this city (case-insensitive). */
  cityName?: string;
};

export async function fetchCitiesFromApi(
  options?: FetchCitiesOptions,
): Promise<CityApiRow[]> {
  const cityName = options?.cityName?.trim();
  const res = await API.get("/cities", {
    params: cityName ? { city: cityName } : undefined,
  });
  const rows = Array.isArray(res.data?.cities) ? res.data.cities : [];
  return rows as CityApiRow[];
}
