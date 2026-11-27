import { useState, useMemo, useEffect } from "react";
import {
  useSearchParams,
  useParams,
  useNavigate,
  useLocation,
  useLoaderData,
} from "react-router";
import { motion } from "motion/react";
import {
  Search,
  SlidersHorizontal,
  X,
  ChevronDown,
  Star,
  Calendar,
} from "lucide-react";
import type { Category, Event } from "../data";
import { EventCard } from "../components/event-card";
import API from "../../api/api";
import {
  mapApiCategoriesToUi,
  eventMatchesCategoryRow,
  categoryListingShareImageRaw,
} from "../utils/categoriesApi";
import { mapPoolEventToEvent } from "../utils/poolEvents";
import {
  getStoredSelectedCity,
  SELECTED_CITY_CHANGE_EVENT,
  SELECTED_CITY_STORAGE_KEY,
} from "../utils/selectedCity";
import {
  categoryIdsForCityName,
  hasCityRow,
  type CityApiRow,
} from "../utils/cityCategories";
import { fetchCitiesFromApi } from "../utils/citiesApi";
import { categoryRowsForCityDisplay } from "../utils/cityEventVisibility";
import { buildEventsCategoryPath } from "../utils/eventsPath";
import { getSeoBaseUrl } from "../utils/seoBaseUrl";
import {
  buildBreadcrumbJsonLd,
  buildItemListJsonLd,
} from "../seo/schemaJsonLd";
import { JsonLdScript } from "../components/JsonLdScript";
import { SocialMetaHelmet, toAbsoluteOgImage } from "../components/SocialMetaHelmet";

const defaultPriceRanges = [
  { label: "Under ₹500", min: 0, max: 500 },
  { label: "₹500 - ₹1,000", min: 500, max: 1000 },
  { label: "₹1,000 - ₹2,000", min: 1000, max: 2000 },
  { label: "₹2,000+", min: 2000, max: Infinity },
];

const ALL_CITIES = "All Cities";

const BRAND_NAME = "GoGatherHub";

function humanizeCategorySlug(slug: string): string {
  const s = String(slug ?? "")
    .trim()
    .split("-")
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
  return s || "Experiences";
}

/** Two short benefit clauses for meta description (from admin keywords or defaults). */
function twoBenefitPhrases(row: Category | null | undefined): [string, string] {
  const raw = String(row?.meta_keywords ?? "")
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);
  if (raw.length >= 2) return [raw[0], raw[1]];
  if (raw.length === 1) {
    return [raw[0], "easy online booking and support from our team"];
  }
  return [
    "verified listings and transparent pricing",
    "secure checkout with instant confirmation",
  ];
}

function slugifyCityName(name: string): string {
  const s = String(name ?? "")
    .trim()
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return s;
}

const sortOptions = [
  { label: "Popular", value: "popular" },
  { label: "Price: Low to High", value: "price-asc" },
  { label: "Price: High to Low", value: "price-desc" },
  { label: "Top Rated", value: "rating" },
  { label: "Newest First", value: "newest" },
];

const dateOptions = [
  { label: "Any Date", value: "" },
  { label: "Today", value: "today" },
  { label: "This Weekend", value: "weekend" },
  { label: "This Week", value: "week" },
  { label: "This Month", value: "month" },
];

export function ListingPage() {
  const loaderData = useLoaderData() as
    | {
        initialEvents?: Event[];
        initialCategory?: string;
        initialCategories?: Record<string, unknown>[];
      }
    | undefined;
  const [searchParams, setSearchParams] = useSearchParams();
  const { cat: catParam } = useParams<{ cat?: string }>();
  const navigate = useNavigate();
  const location = useLocation();

  const [searchQuery, setSearchQuery] = useState(() => searchParams.get("q") || "");
  const [selectedCategory, setSelectedCategory] = useState(() => {
    // Loader can intentionally provide an empty string (e.g. city-only path `/events/ajmer`).
    // Use `!== undefined` instead of `||` so we don't fall back to `catParam` in that case.
    if (loaderData && loaderData.initialCategory !== undefined) {
      return loaderData.initialCategory || "";
    }
    return catParam || searchParams.get("cat") || "";
  });
  const [selectedCity, setSelectedCity] = useState(
    () => searchParams.get("city") || getStoredSelectedCity() || ALL_CITIES,
  );
  const [scopeCity, setScopeCity] = useState(() => getStoredSelectedCity() ?? "");
  const [cityRows, setCityRows] = useState<CityApiRow[]>([]);
  const [categoriesRaw, setCategoriesRaw] = useState<Record<string, unknown>[]>(
    () => loaderData?.initialCategories ?? [],
  );
  const [selectedPriceRange, setSelectedPriceRange] = useState<number | null>(() => {
    const value = searchParams.get("price");
    if (value == null || value === "") return null;
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  });
  const [selectedRating, setSelectedRating] = useState<number | null>(() => {
    const value = searchParams.get("rating");
    if (value == null || value === "") return null;
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  });
  const [selectedDate, setSelectedDate] = useState(() => searchParams.get("date") || "");
  const [sortBy, setSortBy] = useState(() => searchParams.get("sort") || "popular");
  const [showFilters, setShowFilters] = useState(false);

  const [listEvents, setListEvents] = useState<Event[]>(() => loaderData?.initialEvents ?? []);
  const [catalogEvents, setCatalogEvents] = useState<Event[]>([]);
  const [categoriesLoading, setCategoriesLoading] = useState(
    () => !(loaderData?.initialCategories && loaderData.initialCategories.length > 0),
  );
  const [eventsLoading, setEventsLoading] = useState(() => !(loaderData?.initialEvents?.length));
  const cityScope = useMemo(
    () => (selectedCity !== ALL_CITIES ? selectedCity : scopeCity).trim(),
    [selectedCity, scopeCity],
  );

  const parsedCatAndCityFromPath = useMemo(() => {
    const raw = String(catParam ?? "").trim();
    if (!raw) return { category: "", city: "" };
    const cityCandidates = new Set<string>();
    const stored = getStoredSelectedCity();
    if (stored) cityCandidates.add(stored);
    if (scopeCity.trim()) cityCandidates.add(scopeCity.trim());
    for (const r of cityRows) {
      const name = String(r.city_name ?? "").trim();
      if (name) cityCandidates.add(name);
    }
    for (const e of catalogEvents) {
      const name = String(e.city ?? "").trim();
      if (name) cityCandidates.add(name);
    }
    const candidates = Array.from(cityCandidates)
      .map((city) => ({ city, slug: slugifyCityName(city) }))
      .filter((x) => x.slug);

    // City-only path: `/events/ajmer` => All categories in Ajmer.
    for (const c of candidates) {
      if (raw === c.slug) {
        return { category: "", city: c.city };
      }
    }

    for (const c of candidates) {
      const suffix = `-${c.slug}`;
      if (raw.endsWith(suffix) && raw.length > suffix.length) {
        return { category: raw.slice(0, -suffix.length), city: c.city };
      }
    }
    return { category: raw, city: "" };
  }, [catParam, cityRows, scopeCity, catalogEvents]);

  useEffect(() => {
    const syncScope = () => {
      const next = getStoredSelectedCity() ?? "";
      setScopeCity(next);
      if (next) setSelectedCity(next);
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === SELECTED_CITY_STORAGE_KEY) syncScope();
    };
    window.addEventListener(SELECTED_CITY_CHANGE_EVENT, syncScope);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(SELECTED_CITY_CHANGE_EVENT, syncScope);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  useEffect(() => {
    if (loaderData?.initialCategories && loaderData.initialCategories.length > 0) {
      setCategoriesRaw(loaderData.initialCategories);
      setCategoriesLoading(false);
      return;
    }
    (async () => {
      try {
        const res = await API.get("/categories");
        const rows = res.data?.categories;
        if (Array.isArray(rows) && rows.length > 0) {
          setCategoriesRaw(rows as Record<string, unknown>[]);
        } else {
          setCategoriesRaw([]);
        }
      } catch {
        setCategoriesRaw([]);
      } finally {
        setCategoriesLoading(false);
      }
    })();
  }, [loaderData?.initialCategories]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await API.get("/get-all-events");
        const raw = Array.isArray(res.data?.events) ? res.data.events : [];
        if (!cancelled) {
          setCatalogEvents(raw.map((e: Record<string, unknown>) => mapPoolEventToEvent(e)));
        }
      } catch {
        if (!cancelled) setCatalogEvents([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // When SSR/loader provides events, keep state in sync on client navigations.
  useEffect(() => {
    if (loaderData?.initialEvents) {
      setListEvents(loaderData.initialEvents);
      setEventsLoading(false);
    }
  }, [loaderData?.initialEvents]);

  // Fallback client fetch (only when loader didn't run / didn't provide data).
  useEffect(() => {
    if (loaderData?.initialEvents) return;
    (async () => {
      setEventsLoading(true);
      try {
        const res = await API.get("/get-all-events", {
          params: {
            cat: selectedCategory || undefined,
            q: searchQuery || undefined,
            city: selectedCity !== ALL_CITIES ? selectedCity : undefined,
            price:
              selectedPriceRange != null ? String(selectedPriceRange) : undefined,
            rating: selectedRating != null ? String(selectedRating) : undefined,
            date: selectedDate || undefined,
            sort: sortBy || undefined,
          },
        });
        const raw = Array.isArray(res.data?.events) ? res.data.events : [];
        setListEvents(raw.map((e: Record<string, unknown>) => mapPoolEventToEvent(e)));
      } catch {
        setListEvents([]);
      } finally {
        setEventsLoading(false);
      }
    })();
  }, [
    loaderData?.initialEvents,
    selectedCategory,
    searchQuery,
    selectedCity,
    selectedPriceRange,
    selectedRating,
    selectedDate,
    sortBy,
  ]);

  useEffect(() => {
    const cityName = cityScope.trim();
    if (!cityName) {
      setCityRows([]);
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        const rows = await fetchCitiesFromApi({ cityName });
        if (!cancelled) setCityRows(rows);
      } catch {
        if (!cancelled) setCityRows([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [cityScope]);

  const allowedCategoryIds = useMemo(
    () => categoryIdsForCityName(cityRows, cityScope),
    [cityRows, cityScope],
  );

  const gridCategoryRows = useMemo(() => {
    return categoryRowsForCityDisplay(
      categoriesRaw,
      cityRows,
      cityScope,
      catalogEvents.length > 0 ? catalogEvents : listEvents,
    );
  }, [categoriesRaw, cityRows, cityScope, catalogEvents, listEvents]);

  const displayCategories = useMemo(
    () =>
      mapApiCategoriesToUi(
        gridCategoryRows as unknown as Parameters<typeof mapApiCategoriesToUi>[0],
      ),
    [gridCategoryRows],
  );

  const effectiveCity = useMemo(() => cityScope, [cityScope]);

  const eventsForCategoryMeta = useMemo(() => {
    const source = catalogEvents.length > 0 ? catalogEvents : listEvents;
    const needle = effectiveCity.toLowerCase();
    if (!needle) return source;
    return source.filter(
      (e) => e.city.trim().toLowerCase() === needle,
    );
  }, [catalogEvents, listEvents, effectiveCity]);

  const eventsInScope = useMemo(() => {
    const needle = effectiveCity.toLowerCase();
    if (!needle) return listEvents;
    return listEvents.filter(
      (e) => e.city.trim().toLowerCase() === needle,
    );
  }, [listEvents, effectiveCity]);

  const categoriesForFilter = useMemo(() => {
    return displayCategories
      .map((cat) => ({
        ...cat,
        count: eventsForCategoryMeta.filter((e) => eventMatchesCategoryRow(e.category, cat))
          .length,
      }))
      .filter((cat) => cat.count > 0);
  }, [displayCategories, eventsForCategoryMeta]);

  const selectedCategoryRow = useMemo(
    () => displayCategories.find((c) => c.id === selectedCategory) || null,
    [displayCategories, selectedCategory],
  );

  const priceRanges = useMemo(() => {
    const prices = eventsInScope
      .map((e) => Number(e.price))
      .filter((p) => Number.isFinite(p) && p >= 0);
    if (prices.length === 0) return defaultPriceRanges;
    const maxPrice = Math.max(...prices);
    const step = maxPrice > 2000 ? 1000 : 500;
    return [
      { label: `Under ₹${step.toLocaleString()}`, min: 0, max: step },
      {
        label: `₹${step.toLocaleString()} - ₹${(step * 2).toLocaleString()}`,
        min: step,
        max: step * 2,
      },
      {
        label: `₹${(step * 2).toLocaleString()} - ₹${(step * 4).toLocaleString()}`,
        min: step * 2,
        max: step * 4,
      },
      { label: `₹${(step * 4).toLocaleString()}+`, min: step * 4, max: Infinity },
    ];
  }, [eventsInScope]);

  useEffect(() => {
    if (!selectedCategory) return;
    if (categoriesLoading) return;
    const scoped = String(cityScope ?? "").trim();
    const cityKnown = Boolean(scoped && hasCityRow(cityRows, scoped));

    /**
     * When a city is selected, categories can be restricted to that city's allowed IDs.
     * If the current selection doesn't exist for the new city (including "no categories for city"),
     * reset to "All" and clean the URL to the city-only route.
     */
    let ok = true;
    if (scoped && cityKnown) {
      if (allowedCategoryIds.length === 0 || displayCategories.length === 0) {
        ok = false;
      } else {
        ok = displayCategories.some((c) => c.id === selectedCategory);
      }
    } else if (displayCategories.length > 0) {
      ok = displayCategories.some((c) => c.id === selectedCategory);
    }

    if (!ok) {
      setSelectedCategory("");

      const params = new URLSearchParams(searchParams);
      if (scoped) params.set("city", scoped);
      else params.delete("city");
      params.delete("cat");
      const qs = params.toString();

      if (scoped) {
        const citySlug = slugifyCityName(scoped);
        if (citySlug) {
          navigate(`/events/${encodeURIComponent(citySlug)}${qs ? `?${qs}` : ""}`, {
            replace: true,
          });
          return;
        }
      }
      navigate(qs ? `/events?${qs}` : "/events", { replace: true });
    }
  }, [
    displayCategories,
    selectedCategory,
    navigate,
    categoriesLoading,
    cityScope,
    cityRows,
    allowedCategoryIds,
    searchParams,
  ]);

  const spQ = searchParams.get("q");
  const spCity = searchParams.get("city");
  const spCat = searchParams.get("cat");
  const spPrice = searchParams.get("price");
  const spRating = searchParams.get("rating");
  const spDate = searchParams.get("date");
  const spSort = searchParams.get("sort");

  useEffect(() => {
    const rawCat = catParam || spCat || "";
    const q = spQ || "";
    const pathCity = parsedCatAndCityFromPath.city;
    const cityParam = spCity;
    const scopedCity = scopeCity.trim();
    const city =
      scopedCity ||
      (cityParam != null && cityParam.trim() !== ""
        ? cityParam
        : pathCity || getStoredSelectedCity() || ALL_CITIES);
    const price = spPrice;
    const rating = spRating;
    const date = spDate || "";
    const sort = spSort || "popular";
    const parsedPrice =
      price == null || price === "" || !Number.isFinite(Number(price))
        ? null
        : Number(price);
    const parsedRating =
      rating == null || rating === "" || !Number.isFinite(Number(rating))
        ? null
        : Number(rating);

    // City-only path (`/events/ajmer`) must NOT become a category selection.
    // `parsedCatAndCityFromPath` already resolves city-only to { category: "", city }.
    const cat =
      parsedCatAndCityFromPath.category ||
      (parsedCatAndCityFromPath.city ? "" : rawCat);

    setSelectedCategory(cat);
    setSearchQuery(q);
    setSelectedCity(city);
    setSelectedPriceRange(parsedPrice);
    setSelectedRating(parsedRating);
    setSelectedDate(date);
    setSortBy(sort);
  }, [
    catParam,
    parsedCatAndCityFromPath,
    scopeCity,
    spQ,
    spCity,
    spCat,
    spPrice,
    spRating,
    spDate,
    spSort,
  ]);

  /**
   * Keep pathname + query in sync on /events (setSearchParams alone only mutates ?search
   * and leaves a stale /events/:oldCity segment — e.g. /events/alwar?city=Surat).
   */
  useEffect(() => {
    const params = new URLSearchParams();
    // Category is in the URL path (/events/:cat), so never add ?cat= to query string
    if (searchQuery.trim()) params.set("q", searchQuery.trim());
    if (selectedCity !== ALL_CITIES) params.set("city", selectedCity);
    if (selectedPriceRange != null) {
      params.set("price", String(selectedPriceRange));
    }
    if (selectedRating != null) params.set("rating", String(selectedRating));
    if (selectedDate) params.set("date", selectedDate);
    if (sortBy && sortBy !== "popular") params.set("sort", sortBy);
    const qs = params.toString();

    const onEventsListing =
      location.pathname === "/events" || location.pathname.startsWith("/events/");

    if (onEventsListing) {
      const pathSlug = cityScope ? slugifyCityName(cityScope) : "";
      let segment = "";
      if (selectedCategory && pathSlug) {
        segment = `${selectedCategory}-${pathSlug}`;
      } else if (selectedCategory) {
        segment = selectedCategory;
      } else if (pathSlug) {
        segment = pathSlug;
      }

      const nextBase = segment
        ? `/events/${encodeURIComponent(segment)}`
        : "/events";
      const next = `${nextBase}${qs ? `?${qs}` : ""}`;
      const current = `${location.pathname}${location.search}`;
      if (current !== next) {
        navigate(next, { replace: true });
      }
      return;
    }

    setSearchParams(params, { replace: true });
  }, [
    searchQuery,
    selectedCity,
    selectedPriceRange,
    selectedRating,
    selectedDate,
    sortBy,
    selectedCategory,
    cityScope,
    location.pathname,
    location.search,
    navigate,
    setSearchParams,
  ]);

  const filtered = useMemo(() => {
    let result = [...eventsInScope];
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      result = result.filter(
        (e) =>
          e.title.toLowerCase().includes(q) ||
          e.location.toLowerCase().includes(q) ||
          e.category.toLowerCase().includes(q)
      );
    }
    if (selectedCategory) {
      const row = displayCategories.find((c) => c.id === selectedCategory);
      if (row) {
        result = result.filter((e) => eventMatchesCategoryRow(e.category, row));
      } else {
        result = result.filter(
          (e) => e.category.trim().toLowerCase() === selectedCategory.toLowerCase(),
        );
      }
    }
    if (selectedPriceRange !== null) {
      const range = priceRanges[selectedPriceRange];
      result = result.filter((e) => e.price >= range.min && e.price < range.max);
    }
    if (selectedRating) result = result.filter((e) => e.rating >= selectedRating);
    if (selectedDate) {
      const now = new Date();
      const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const parseEventDate = (raw: string): Date | null => {
        const d = new Date(raw);
        return Number.isNaN(d.getTime()) ? null : d;
      };
      result = result.filter((e) => {
        const d = parseEventDate(e.date);
        if (!d) return false;
        const eventDay = new Date(d.getFullYear(), d.getMonth(), d.getDate());
        if (selectedDate === "today") {
          return eventDay.getTime() === todayStart.getTime();
        }
        if (selectedDate === "weekend") {
          const day = eventDay.getDay();
          return day === 0 || day === 6;
        }
        if (selectedDate === "week") {
          const weekEnd = new Date(todayStart);
          weekEnd.setDate(todayStart.getDate() + 7);
          return eventDay >= todayStart && eventDay < weekEnd;
        }
        if (selectedDate === "month") {
          return (
            eventDay.getMonth() === now.getMonth() &&
            eventDay.getFullYear() === now.getFullYear()
          );
        }
        return true;
      });
    }
    switch (sortBy) {
      case "price-asc": result.sort((a, b) => a.price - b.price); break;
      case "price-desc": result.sort((a, b) => b.price - a.price); break;
      case "rating": result.sort((a, b) => b.rating - a.rating); break;
      case "newest": result.sort((a, b) => Number(b.id) - Number(a.id)); break;
      default: break;
    }
    return result;
  }, [
    eventsInScope,
    displayCategories,
    searchQuery,
    selectedCategory,
    selectedPriceRange,
    selectedRating,
    selectedDate,
    sortBy,
    priceRanges,
  ]);

  const navigateToCategory = (catId: string) => {
    if (catId) {
      const baseCity = cityScope;
      const citySlug = baseCity ? slugifyCityName(baseCity) : "";
      const path = citySlug ? `${catId}-${citySlug}` : catId;
      navigate(`/events/${encodeURIComponent(path)}`);
    } else {
      /** Must clear state before navigate — otherwise URL-sync effect re-applies `/events/:cat` from stale `selectedCategory`. */
      setSelectedCategory("");
      const params = new URLSearchParams(searchParams);
      params.delete("cat");
      const qs = params.toString();

      // If city is selected and category is cleared, use city-only path segment.
      const cityOnlySlug =
        selectedCity !== ALL_CITIES ? slugifyCityName(selectedCity) : "";
      if (cityOnlySlug) {
        navigate(`/events/${encodeURIComponent(cityOnlySlug)}${qs ? `?${qs}` : ""}`, {
          replace: true,
        });
      } else {
        navigate(qs ? `/events?${qs}` : "/events", { replace: true });
      }
    }
  };

  const clearFilters = () => {
    setSelectedCategory("");
    setSelectedCity(getStoredSelectedCity() || ALL_CITIES);
    setSelectedPriceRange(null); setSelectedRating(null);
    setSelectedDate(""); setSearchQuery("");
    navigate("/events", { replace: true });
  };

  const activeFilterCount =
    (selectedCategory ? 1 : 0) +
    (selectedCity !== ALL_CITIES ? 1 : 0) +
    (selectedPriceRange !== null ? 1 : 0) +
    (selectedRating ? 1 : 0) +
    (selectedDate ? 1 : 0);

  const FilterSection = ({ title, children }: { title: string; children: React.ReactNode }) => (
    <div className="mb-6">
      <p className="text-[0.6875rem] text-muted-foreground uppercase tracking-[0.1em] mb-3" style={{ fontWeight: 600 }}>{title}</p>
      {children}
    </div>
  );

  const listingSocialMeta = useMemo(() => {
    const cleanPath = (location.pathname || "/events").split("?")[0] || "/events";

    const seoCity =
      (parsedCatAndCityFromPath.city && String(parsedCatAndCityFromPath.city).trim()) ||
      (selectedCity !== ALL_CITIES ? String(selectedCity).trim() : "") ||
      String(cityScope ?? "").trim();

    const categoryName =
      (selectedCategoryRow?.name && selectedCategoryRow.name.trim()) ||
      (selectedCategory ? humanizeCategorySlug(selectedCategory) : "");

    const hasCategory = Boolean(selectedCategory && categoryName);

    /** Category admin: meta title = leading phrase (e.g. "Best place"); then `{name} in {city} | …`. */
    const categoryMetaTitlePrefix = selectedCategoryRow?.meta_title?.trim() || "";
    const adminKw = selectedCategoryRow?.meta_keywords?.trim() || null;
    const adminAuthor = selectedCategoryRow?.meta_author?.trim() || null;

    let title: string;
    let description: string;

    /** Clean canonical path (pathname + stable category/city segment; no sort/price/rating noise). */
    const canonicalForListing =
      selectedCategory && hasCategory
        ? buildEventsCategoryPath(selectedCategory, seoCity || undefined)
        : cleanPath === "/events" || cleanPath === ""
          ? "/events"
          : cleanPath;

    if (hasCategory && seoCity) {
      title = categoryMetaTitlePrefix
        ? `${categoryMetaTitlePrefix} ${categoryName} in ${seoCity} | ${BRAND_NAME}`
        : `Best ${categoryName} in ${seoCity} | ${BRAND_NAME}`;
      description = `Looking for ${categoryName} in ${seoCity}. ${BRAND_NAME}. Book your ${categoryName} today.`;
    } else if (hasCategory && !seoCity) {
      title = categoryMetaTitlePrefix
        ? `${categoryMetaTitlePrefix} ${categoryName} | ${BRAND_NAME}`
        : `Best ${categoryName} | ${BRAND_NAME}`;
      description = `Looking for ${categoryName}? ${BRAND_NAME}. Book your ${categoryName} today.`;
    } else if (!hasCategory && seoCity) {
      const [b1, b2] = twoBenefitPhrases(undefined);
      title = `Best events & experiences in ${seoCity} | ${BRAND_NAME}`;
      description = `Looking for things to do in ${seoCity}? ${BRAND_NAME} offers ${b1}, ${b2}. Book your next experience today.`;
    } else {
      title = `Browse events & experiences | ${BRAND_NAME}`;
      description =
        "Discover and book events, experiences, and activities near you on GoGatherHub.";
    }

    const shareImg =
      hasCategory && selectedCategoryRow
        ? categoryListingShareImageRaw(selectedCategoryRow)
        : null;

    return {
      title,
      description,
      path: canonicalForListing,
      canonicalPath: canonicalForListing,
      image: shareImg ? toAbsoluteOgImage(shareImg) : null,
      keywords: adminKw,
      author: adminAuthor,
    };
  }, [
    location.pathname,
    location.search,
    selectedCategoryRow,
    selectedCategory,
    parsedCatAndCityFromPath,
    selectedCity,
    cityScope,
  ]);

  const categoryItemListJsonLd = useMemo(() => {
    const seoBase = getSeoBaseUrl();
    if (!displayCategories.length) return null;
    const elements = displayCategories.map((c) => ({
      name: c.name,
      url: `${seoBase}${buildEventsCategoryPath(c.id, cityScope || undefined)}`,
    }));
    return buildItemListJsonLd(elements);
  }, [displayCategories, cityScope]);

  const eventsItemListJsonLd = useMemo(() => {
    const seoBase = getSeoBaseUrl();
    if (!filtered.length) return null;

    // Keep it bounded to avoid huge HTML for large listings.
    const MAX_ITEMS = 50;
    const elements = filtered.slice(0, MAX_ITEMS).map((e) => ({
      name: e.title,
      url: `${seoBase}/event/${e.id}`,
    }));

    return buildItemListJsonLd(elements);
  }, [filtered]);

  const listingBreadcrumbJsonLd = useMemo(() => {
    const seoBase = getSeoBaseUrl();

    // If the listing resolves to a single event, emit a single-item breadcrumb for that event.
    // (Requested for the "only 1 event" case.)
    if (filtered.length === 1) {
      const only = filtered[0];
      return buildBreadcrumbJsonLd([
        {
          name: only.title,
          url: `${seoBase}/event/${only.id}`,
        },
      ]);
    }

    const items: { name: string; url: string }[] = [
      { name: "Home", url: `${seoBase}/` },
      { name: "Events", url: `${seoBase}/events` },
    ];
    if (selectedCategoryRow && selectedCategory) {
      items.push({
        name: selectedCategoryRow.name,
        url: `${seoBase}${buildEventsCategoryPath(selectedCategory, cityScope || undefined)}`,
      });
    }
    return buildBreadcrumbJsonLd(items);
  }, [filtered, selectedCategoryRow, selectedCategory, cityScope]);

  const FilterPanel = () => (
    <div>
      <FilterSection title="Search">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search..."
            className="w-full pl-9 pr-3 py-2.5 bg-secondary border border-border/60 rounded-lg text-[0.8125rem] outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/10 transition-all"
          />
        </div>
      </FilterSection>

      <FilterSection title="Category">
        {cityScope ? (
          <p className="text-[0.6875rem] text-muted-foreground mb-2 px-1 leading-snug">
            Showing categories linked to <span className="text-foreground font-medium">{cityScope}</span>.
          </p>
        ) : null}
        <div className="space-y-0.5">
          <button
            onClick={() => navigateToCategory("")}
            className={`w-full text-left px-3 py-2 rounded-md text-[0.8125rem] transition-all ${
              !selectedCategory ? "bg-primary text-white" : "hover:bg-secondary text-foreground"
            }`}
            style={{ fontWeight: !selectedCategory ? 600 : 400 }}
          >All Categories</button>
          {categoriesLoading ? (
            <p className="px-3 py-2 text-[0.75rem] text-muted-foreground">Loading...</p>
          ) : (
            categoriesForFilter.map((cat) => (
              <button
                key={cat.id}
                onClick={() => navigateToCategory(cat.id)}
                className={`w-full text-left px-3 py-2 rounded-md text-[0.8125rem] transition-all ${
                  selectedCategory === cat.id ? "bg-primary text-white" : "hover:bg-secondary text-foreground"
                }`}
                style={{ fontWeight: selectedCategory === cat.id ? 600 : 400 }}
              >
                {cat.name}
                <span className={`ml-1 text-[0.6875rem] ${selectedCategory === cat.id ? "text-white/70" : "text-muted-foreground"}`}>({cat.count})</span>
              </button>
            ))
          )}
        </div>
      </FilterSection>

      <FilterSection title="Price Range">
        <div className="space-y-0.5">
          {priceRanges.map((range, i) => (
            <button
              key={i}
              onClick={() => setSelectedPriceRange(selectedPriceRange === i ? null : i)}
              className={`w-full text-left px-3 py-2 rounded-md text-[0.8125rem] transition-all ${
                selectedPriceRange === i ? "bg-primary text-white" : "hover:bg-secondary text-foreground"
              }`}
              style={{ fontWeight: selectedPriceRange === i ? 600 : 400 }}
            >{range.label}</button>
          ))}
        </div>
      </FilterSection>

      <FilterSection title="Date">
        <div className="space-y-0.5">
          {dateOptions.map((opt) => (
            <button
              key={opt.value}
              onClick={() => setSelectedDate(selectedDate === opt.value ? "" : opt.value)}
              className={`w-full text-left px-3 py-2 rounded-md text-[0.8125rem] flex items-center gap-1.5 transition-all ${
                selectedDate === opt.value ? "bg-primary text-white" : "hover:bg-secondary text-foreground"
              }`}
              style={{ fontWeight: selectedDate === opt.value ? 600 : 400 }}
            >
              {opt.value && <Calendar className="w-3 h-3" />}
              {opt.label}
            </button>
          ))}
        </div>
      </FilterSection>

      <FilterSection title="Rating">
        <div className="space-y-0.5">
          {[4.5, 4.0, 3.5, 3.0].map((rating) => (
            <button
              key={rating}
              onClick={() => setSelectedRating(selectedRating === rating ? null : rating)}
              className={`w-full text-left px-3 py-2 rounded-md text-[0.8125rem] flex items-center gap-1.5 transition-all ${
                selectedRating === rating ? "bg-primary text-white" : "hover:bg-secondary text-foreground"
              }`}
              style={{ fontWeight: selectedRating === rating ? 600 : 400 }}
            >{rating}+ <Star className={`w-3 h-3 ${selectedRating === rating ? "fill-white text-white" : "fill-purple-glow text-purple-glow"}`} /></button>
          ))}
        </div>
      </FilterSection>

      {activeFilterCount > 0 && (
        <button
          onClick={clearFilters}
          className="w-full py-2.5 border border-border/60 rounded-lg text-[0.8125rem] text-muted-foreground hover:bg-secondary hover:text-foreground transition-all"
          style={{ fontWeight: 500 }}
        >
          Clear All Filters
        </button>
      )}
    </div>
  );

  return (
    <div className="min-h-screen bg-background">
      <SocialMetaHelmet
        title={listingSocialMeta.title}
        description={listingSocialMeta.description}
        path={listingSocialMeta.path}
        canonicalPath={listingSocialMeta.canonicalPath}
        image={listingSocialMeta.image}
        keywords={listingSocialMeta.keywords}
        author={listingSocialMeta.author}
        ogType="webpage"
        twitterImageAlt=""
        duplicateOgAfterTwitterCard
      />
      {categoryItemListJsonLd ? (
        <JsonLdScript id="schema-itemlist-categories" schema={categoryItemListJsonLd} />
      ) : null}
      {eventsItemListJsonLd ? (
        <JsonLdScript id="schema-itemlist-events" schema={eventsItemListJsonLd} />
      ) : null}
      <JsonLdScript id="schema-breadcrumb-listing" schema={listingBreadcrumbJsonLd} />
      {/* Header */}
      <div className="bg-card border-b border-border/60">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-[1.5rem] text-foreground" style={{ fontWeight: 700 }}>
                {selectedCategory
                  ? selectedCategoryRow?.name || "Browse Experiences"
                  : "Browse Experiences"}
              </h1>
              <p className="text-[0.8125rem] text-muted-foreground mt-1">
                {filtered.length} experience{filtered.length !== 1 ? "s" : ""} available
              </p>
            </div>
            <div className="flex items-center gap-3">
              <div className="relative hidden sm:block">
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  className="appearance-none bg-secondary border border-border/60 px-4 py-2.5 pr-9 rounded-lg text-[0.8125rem] outline-none cursor-pointer focus:border-primary/50 transition-colors"
                >
                  {sortOptions.map((opt) => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                  ))}
                </select>
                <ChevronDown className="w-4 h-4 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none text-muted-foreground" />
              </div>
              <button
                onClick={() => setShowFilters(!showFilters)}
                className="lg:hidden flex items-center gap-1.5 bg-secondary border border-border/60 px-4 py-2.5 rounded-lg text-[0.8125rem] transition-colors"
                style={{ fontWeight: 500 }}
              >
                <SlidersHorizontal className="w-4 h-4" />
                Filters
                {activeFilterCount > 0 && (
                  <span className="bg-primary text-white text-[0.6875rem] w-5 h-5 rounded-full flex items-center justify-center" style={{ fontWeight: 700 }}>
                    {activeFilterCount}
                  </span>
                )}
              </button>
            </div>
          </div>

          {/* Active filter chips */}
          {activeFilterCount > 0 && (
            <div className="flex flex-wrap gap-2 mt-4">
              {selectedCategory && (
                <span className="inline-flex items-center gap-1.5 bg-primary/8 text-primary border border-primary/15 px-3 py-1.5 rounded-md text-[0.75rem]" style={{ fontWeight: 500 }}>
                  {selectedCategoryRow?.name}
                  <button onClick={() => navigateToCategory("")} className="hover:bg-primary/10 rounded p-0.5"><X className="w-3 h-3" /></button>
                </span>
              )}
              {selectedCity !== ALL_CITIES && (
                <span className="inline-flex items-center gap-1.5 bg-primary/8 text-primary border border-primary/15 px-3 py-1.5 rounded-md text-[0.75rem]" style={{ fontWeight: 500 }}>
                  {selectedCity}
                  <button onClick={() => setSelectedCity(ALL_CITIES)} className="hover:bg-primary/10 rounded p-0.5"><X className="w-3 h-3" /></button>
                </span>
              )}
              {selectedPriceRange !== null && (
                <span className="inline-flex items-center gap-1.5 bg-primary/8 text-primary border border-primary/15 px-3 py-1.5 rounded-md text-[0.75rem]" style={{ fontWeight: 500 }}>
                  {priceRanges[selectedPriceRange].label}
                  <button onClick={() => setSelectedPriceRange(null)} className="hover:bg-primary/10 rounded p-0.5"><X className="w-3 h-3" /></button>
                </span>
              )}
              {selectedRating && (
                <span className="inline-flex items-center gap-1.5 bg-primary/8 text-primary border border-primary/15 px-3 py-1.5 rounded-md text-[0.75rem]" style={{ fontWeight: 500 }}>
                  {selectedRating}+ Stars
                  <button onClick={() => setSelectedRating(null)} className="hover:bg-primary/10 rounded p-0.5"><X className="w-3 h-3" /></button>
                </span>
              )}
              <button onClick={clearFilters} className="text-[0.75rem] text-muted-foreground hover:text-primary transition-colors" style={{ fontWeight: 500 }}>
                Clear all
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="flex gap-7">
          {/* Desktop Sidebar */}
          <div className="hidden lg:block w-64 flex-shrink-0">
            <div className="sticky top-[5rem] h-[calc(100vh-6rem)] overflow-y-auto overscroll-contain bg-card rounded-xl border border-border/60 p-5 scrollbar-thin">
              <div className="flex items-center justify-between mb-5">
                <h3 className="text-[0.8125rem] text-foreground uppercase tracking-wider" style={{ fontWeight: 700 }}>Filters</h3>
                {activeFilterCount > 0 && (
                  <span className="bg-primary text-white text-[0.625rem] px-2 py-0.5 rounded-full" style={{ fontWeight: 700 }}>{activeFilterCount}</span>
                )}
              </div>
              <FilterPanel />
            </div>
          </div>

          {/* Mobile Filter Drawer */}
          {showFilters && (
            <div className="lg:hidden fixed inset-0 z-50 bg-black/50 backdrop-blur-sm" onClick={() => setShowFilters(false)}>
              <motion.div
                initial={{ x: "100%" }}
                animate={{ x: 0 }}
                exit={{ x: "100%" }}
                transition={{ duration: 0.3, ease: "easeOut" }}
                className="absolute right-0 top-0 h-full w-80 bg-card p-5 overflow-y-auto"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center justify-between mb-5">
                  <h3 className="text-[0.9375rem] text-foreground" style={{ fontWeight: 700 }}>Filters</h3>
                  <button onClick={() => setShowFilters(false)} className="p-1.5 hover:bg-secondary rounded-md transition-colors">
                    <X className="w-5 h-5" />
                  </button>
                </div>
                <FilterPanel />
              </motion.div>
            </div>
          )}

          {/* Results — pool events from vendor `/create-event` (published) */}
          <div className="flex-1 min-w-0">
            {eventsLoading ? (
              <div className="text-center py-24 text-muted-foreground text-[0.875rem]">
                Loading experiences…
              </div>
            ) : filtered.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
                {filtered.map((event, i) => (
                  <motion.div
                    key={event.id}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.05, duration: 0.4 }}
                  >
                    <EventCard event={event} />
                  </motion.div>
                ))}
              </div>
            ) : (
              <div className="text-center py-24">
                <div className="w-20 h-20 bg-secondary rounded-xl flex items-center justify-center mx-auto mb-5">
                  <Search className="w-8 h-8 text-muted-foreground" />
                </div>
                <h3 className="text-[1.125rem] text-foreground mb-2" style={{ fontWeight: 600 }}>No experiences found</h3>
                <p className="text-[0.875rem] text-muted-foreground mb-5">
                  Try adjusting your filters or search terms.
                </p>
                <button
                  onClick={clearFilters}
                  className="bg-primary text-white px-6 py-2.5 rounded-lg text-[0.875rem] hover:bg-purple-glow transition-colors"
                  style={{ fontWeight: 600 }}
                >
                  Clear Filters
                </button>
              </div>
            )}
            {!eventsLoading && selectedCategory && selectedCategoryRow?.content && (
              <div className="mt-8 rounded-xl border border-border/60 bg-card p-5">
                <h3 className="text-[1rem] text-foreground mb-2" style={{ fontWeight: 700 }}>
                  About {selectedCategoryRow.name}
                </h3>
                <div
                  className="text-[0.875rem] text-muted-foreground leading-relaxed prose prose-sm max-w-none"
                  dangerouslySetInnerHTML={{ __html: selectedCategoryRow.content }}
                />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}