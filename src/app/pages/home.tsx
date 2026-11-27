import React, { useState, useEffect, useMemo } from "react";
import { Link, useNavigate } from "react-router";
import { motion, useMotionValue, useTransform, animate } from "motion/react";
import {
  Search,
  ArrowRight,
  Sparkles,
  TrendingUp,
  ChevronRight,
  ChevronLeft,
  Play,
  Shield,
  Zap,
  Clock,
  Headphones,
  Building2,
  Youtube,
  X,
} from "lucide-react";
import type { Category, Event, Review } from "../data";
import { EventCard } from "../components/event-card";
import { CategoryCard } from "../components/category-card";
import { ReviewCard } from "../components/review-card";
import API from "../../api/api";
import { mapApiCategoriesToUi } from "../utils/categoriesApi";
import { getApiOrigin, resolvePoolMediaUrl } from "../utils/poolEvents";
import {
  getStoredSelectedCity,
  SELECTED_CITY_CHANGE_EVENT,
  SELECTED_CITY_STORAGE_KEY,
} from "../utils/selectedCity";
import {
  type CityApiRow,
} from "../utils/cityCategories";
import { fetchCitiesFromApi } from "../utils/citiesApi";
import { categoryRowsForCityDisplay } from "../utils/cityEventVisibility";
import { buildEventsCategoryPathFromStoredCity } from "../utils/eventsPath";
import { SocialMetaHelmet } from "../components/SocialMetaHelmet";
import { PreloadImages } from "../components/PreloadImages";

function AnimatedCounter({ target }: { target: number }) {
  const count = useMotionValue(0);
  const rounded = useTransform(count, (v) => Math.round(v).toLocaleString());

  useEffect(() => {
    const controls = animate(count, target, { duration: 2, ease: "easeOut" });
    return controls.stop;
  }, [target, count]);

  return <motion.span>{rounded}</motion.span>;
}

const DEFAULT_HERO_IMAGES = [
  "https://images.unsplash.com/photo-1773294904410-5df5a799cdf1?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHx2aWJyYW50JTIwZmVzdGl2YWwlMjBjcm93ZCUyMGNlbGVicmF0aW9uJTIwbmlnaHQlMjBsaWdodHN8ZW58MXx8fHwxNzczNzMwMDk0fDA&ixlib=rb-4.1.0&q=80&w=1080&utm_source=figma&utm_medium=referral",
  "https://images.unsplash.com/photo-1536962514704-f89f0c72d311?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHx3YXRlciUyMHBhcmslMjBzbGlkZSUyMHN1bW1lciUyMGZ1biUyMGFlcmlhbHxlbnwxfHx8fDE3NzM3MzAwOTR8MA&ixlib=rb-4.1.0&q=80&w=1080&utm_source=figma&utm_medium=referral",
  "https://images.unsplash.com/photo-1501587356804-f9a2458f9705?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHxmYW1pbHklMjBmdW4lMjBhZHZlbnR1cmUlMjB0aGVtZSUyMHBhcmt8ZW58MXx8fHwxNzczNzMwMDk0fDA&ixlib=rb-4.1.0&q=80&w=1080&utm_source=figma&utm_medium=referral",
];

type HomeHeroSlide = {
  image: string;
  alt: string;
  title: string;
  description: string;
};

const DEFAULT_HERO_TITLE = "Discover Amazing Experiences Near You";
const DEFAULT_HERO_DESCRIPTION =
  "Book your next adventure today. Water parks, live events, gaming, and so much more — all at unbeatable prices.";

const FALLBACK_EVENT_IMAGE = "https://via.placeholder.com/300";

type PoolEventRow = {
  id: unknown;
  title?: unknown;
  category?: unknown;
  price?: unknown;
  image?: unknown;
  location?: unknown;
  city?: unknown;
  featured?: unknown;
  trending?: unknown;
  popular?: unknown;
  verified?: unknown;
  rating?: unknown;
  duration?: unknown;
  originalPrice?: unknown;
  offer?: unknown;
  description?: unknown;
  event_date?: unknown;
  event_time?: unknown;
};

function mapPoolRowToEvent(e: PoolEventRow, apiOrigin: string): Event {
  const rawImage = String(e.image ?? "");
  const image =
    rawImage && !rawImage.startsWith("http")
      ? `${apiOrigin}${rawImage}`
      : rawImage || FALLBACK_EVENT_IMAGE;
  const priceValue = e.price != null && e.price !== "" ? Number(e.price) : 499;
  const op = e.originalPrice != null && e.originalPrice !== "" ? Number(e.originalPrice) : undefined;
  return {
    id: String(Number(e.id)),
    title: String(e.title ?? "Untitled Event"),
    category: String(e.category ?? ""),
    price: Number.isFinite(priceValue) ? priceValue : 499,
    originalPrice: op != null && Number.isFinite(op) ? op : undefined,
    rating: Number.isFinite(Number(e.rating)) ? Number(e.rating) : 0,
    reviewCount: 0,
    location: String(e.location ?? "—"),
    city: String(e.city ?? "").trim(),
    image,
    date: String(e.event_date ?? ""),
    time: String(e.event_time ?? ""),
    duration: String(e.duration ?? "—"),
    ageLimit: "All Ages",
    description: String(e.description ?? ""),
    inclusions: [],
    exclusions: [],
    featured: Boolean(Number(e.featured ?? 0)),
    trending: Boolean(Number(e.trending ?? 0)),
    popular: Boolean(Number(e.popular ?? 0)),
    verified: Boolean(Number(e.verified ?? 0)),
    offer: typeof e.offer === "string" && e.offer.trim() !== "" ? e.offer : undefined,
  };
}

type VendorLogoItem = {
  id: string;
  name: string;
  logoUrl: string;
};

/** Shown when a vendor has no logo or the file fails to load (same-origin asset in `public/`). */
const VENDOR_LOGO_PLACEHOLDER = "/organization-logo.png";

function VendorLogoImage({ name, logoUrl }: { name: string; logoUrl: string }) {
  const intended = logoUrl.trim().length > 0 ? logoUrl : VENDOR_LOGO_PLACEHOLDER;
  const [useFallback, setUseFallback] = useState(false);
  const src = useFallback ? VENDOR_LOGO_PLACEHOLDER : intended;

  useEffect(() => {
    setUseFallback(false);
  }, [intended]);

  return (
    <img
      key={intended}
      src={src}
      alt={name}
      className="max-h-14 max-w-[90%] object-contain relative z-[1]"
      loading="lazy"
      decoding="async"
      onError={() => setUseFallback(true)}
    />
  );
}

function youtubeVideoIdFromUrl(raw: string): string | null {
  const u = raw.trim();
  if (!u) return null;
  let url: URL;
  try {
    url = new URL(u);
  } catch {
    try {
      url = new URL(u, "https://www.youtube.com");
    } catch {
      return null;
    }
  }
  const host = url.hostname.replace(/^www\./, "");
  if (host === "youtu.be") {
    const id = url.pathname.split("/").filter(Boolean)[0] ?? "";
    return /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
  }
  if (host.includes("youtube.com")) {
    const v = url.searchParams.get("v");
    if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return v;
    const embed = url.pathname.match(/\/embed\/([a-zA-Z0-9_-]{11})/);
    if (embed) return embed[1];
    const shorts = url.pathname.match(/\/shorts\/([a-zA-Z0-9_-]{11})/);
    if (shorts) return shorts[1];
  }
  return null;
}

function youtubeThumbnailUrl(link: string): string | null {
  const id = youtubeVideoIdFromUrl(link);
  return id ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg` : null;
}

type HomeYoutubeItem = {
  id: number;
  title: string;
  description: string;
  youtube_video_link: string;
};

function HomeYoutubeCard({ item }: { item: HomeYoutubeItem }) {
  const videoId = youtubeVideoIdFromUrl(item.youtube_video_link);
  const thumb = youtubeThumbnailUrl(item.youtube_video_link);
  const href = item.youtube_video_link.trim();
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    setPlaying(false);
  }, [item.id]);

  return (
    <div className="flex flex-col rounded-xl border border-border/80 bg-card overflow-hidden shadow-sm hover:border-primary/25 hover:shadow-md transition-all text-left h-full min-h-0">
      <div className="relative aspect-[9/16] w-full shrink-0 overflow-hidden bg-black">
        {playing && videoId ? (
          <>
            <iframe
              title={item.title}
              src={`https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&rel=0`}
              className="absolute inset-0 w-full h-full border-0"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
            />
            <button
              type="button"
              className="absolute top-2 right-2 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-black/75 text-white shadow-md hover:bg-black/90 transition-colors"
              onClick={() => setPlaying(false)}
              aria-label="Close video"
            >
              <X className="h-4 w-4" />
            </button>
          </>
        ) : (
          <button
            type="button"
            disabled={!videoId}
            onClick={() => videoId && setPlaying(true)}
            className="group absolute inset-0 block h-full w-full cursor-pointer border-0 bg-transparent p-0 text-left disabled:cursor-not-allowed disabled:opacity-60"
          >
            {thumb ? (
              <img
                key={thumb}
                src={thumb}
                alt=""
                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                loading="lazy"
                decoding="async"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-muted to-border/50">
                <Youtube className="h-14 w-14 text-muted-foreground/90" />
              </div>
            )}
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/25 transition-colors group-hover:bg-black/35 group-disabled:bg-black/40">
              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-white/95 shadow-md ring-2 ring-white/30">
                <Play className="h-6 w-6 translate-x-px fill-primary text-primary" />
              </span>
            </div>
          </button>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-1.5 px-4 py-3.5">
        <p
          className="line-clamp-2 text-[0.9375rem] leading-snug text-foreground md:text-[1rem]"
          style={{ fontWeight: 600 }}
          title={item.title}
        >
          {item.title}
        </p>
        {item.description.trim() ? (
          <p
            className="line-clamp-3 text-[0.75rem] leading-snug text-muted-foreground md:text-[0.8125rem]"
            title={item.description}
          >
            {item.description}
          </p>
        ) : null}
        {!videoId && href ? (
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[0.6875rem] font-medium text-primary underline-offset-2 hover:underline"
          >
            Open link
          </a>
        ) : null}
      </div>
    </div>
  );
}

type HomePromoOffer = {
  id: number;
  tag: string;
  title: string;
  description: string;
  link_url: string;
  cta_label: string;
  variant: "dark" | "light";
};

function HomeOfferCtaLink({
  href,
  className,
  style,
  children,
}: {
  href: string;
  className: string;
  style?: React.CSSProperties;
  children: React.ReactNode;
}) {
  const trimmed = href.trim();
  const external = /^https?:\/\//i.test(trimmed);
  if (external) {
    return (
      <a
        href={trimmed}
        target="_blank"
        rel="noopener noreferrer"
        className={className}
        style={style}
      >
        {children}
      </a>
    );
  }
  const path = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
  return (
    <Link to={path} className={className} style={style}>
      {children}
    </Link>
  );
}

function formatReviewDateLabel(raw: unknown): string {
  if (!raw) return "Recently";
  const when = new Date(String(raw));
  if (Number.isNaN(when.getTime())) return "Recently";
  const now = new Date();
  const diffMs = now.getTime() - when.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  if (diffDays <= 0) return "Today";
  if (diffDays === 1) return "1 day ago";
  if (diffDays < 30) return `${diffDays} days ago`;
  return when.toLocaleDateString();
}

export function HomePage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [heroIdx, setHeroIdx] = useState(0);
  const navigate = useNavigate();
  // const featured = events.filter((e) => e.featured);
  // const trending = events.filter((e) => e.trending);
  // const popular = events.slice(0, 6);

  const [allEventsFormatted, setAllEventsFormatted] = useState<Event[]>([]);
  const [customerReviews, setCustomerReviews] = useState<Review[]>([]);
  const [reviewsLoading, setReviewsLoading] = useState(false);
  const [reviewSlideIndex, setReviewSlideIndex] = useState(0);
  const [reviewCardsPerSlide, setReviewCardsPerSlide] = useState(4);
  const [vendorLogos, setVendorLogos] = useState<VendorLogoItem[]>([]);
  const [vendorLogosLoading, setVendorLogosLoading] = useState(true);
  const [vendorLogoSlideIndex, setVendorLogoSlideIndex] = useState(0);
  const [vendorLogosPerSlide, setVendorLogosPerSlide] = useState(6);
  const [youtubePublic, setYoutubePublic] = useState<HomeYoutubeItem[]>([]);
  const [youtubePublicLoading, setYoutubePublicLoading] = useState(true);
  const [youtubeSlideIndex, setYoutubeSlideIndex] = useState(0);
  /** Fewer per row than vendor logos so each video card is larger. */
  const [youtubeVideosPerSlide, setYoutubeVideosPerSlide] = useState(3);
  const [categoriesRaw, setCategoriesRaw] = useState<Record<string, unknown>[]>([]);
  const [categoriesLoading, setCategoriesLoading] = useState(true);
  const [homeOffers, setHomeOffers] = useState<HomePromoOffer[]>([]);
  const [heroBanners, setHeroBanners] = useState<HomeHeroSlide[]>([]);
  const [selectedCity, setSelectedCity] = useState(() => getStoredSelectedCity() ?? "");
  const [cityRows, setCityRows] = useState<CityApiRow[]>([]);

  const heroSlides = useMemo<HomeHeroSlide[]>(() => {
    if (heroBanners.length > 0) return heroBanners;
    return DEFAULT_HERO_IMAGES.map((image) => ({
      image,
      alt: "",
      title: "",
      description: "",
    }));
  }, [heroBanners]);

  const activeHeroSlide = heroSlides[heroIdx] ?? heroSlides[0];
  const heroTitle = activeHeroSlide?.title?.trim() || DEFAULT_HERO_TITLE;
  const heroDescription = activeHeroSlide?.description?.trim() || DEFAULT_HERO_DESCRIPTION;
  const useDefaultHeroTitle = !activeHeroSlide?.title?.trim();

  // Auto-cycle hero images when multiple slides
  useEffect(() => {
    if (heroSlides.length <= 1) return;
    const timer = setInterval(
      () => setHeroIdx((p) => (p + 1) % heroSlides.length),
      5000,
    );
    return () => clearInterval(timer);
  }, [heroSlides.length]);

  useEffect(() => {
    setHeroIdx(0);
  }, [heroSlides.length, heroBanners.length]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await API.get("/get-all-events");
        const apiOrigin = getApiOrigin();
        const rows = Array.isArray(res.data?.events) ? res.data.events : [];
        const formatted = rows.map((e) =>
          mapPoolRowToEvent(e as PoolEventRow, apiOrigin),
        );
        if (!cancelled) setAllEventsFormatted(formatted);
      } catch (err) {
        console.log(err);
        if (!cancelled) setAllEventsFormatted([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const cityName = selectedCity.trim();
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
  }, [selectedCity]);

  useEffect(() => {
    const syncCity = () => setSelectedCity(getStoredSelectedCity() ?? "");
    const onStorage = (e: StorageEvent) => {
      if (e.key === SELECTED_CITY_STORAGE_KEY) syncCity();
    };
    window.addEventListener(SELECTED_CITY_CHANGE_EVENT, syncCity);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(SELECTED_CITY_CHANGE_EVENT, syncCity);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  const visibleCategoryRows = useMemo(
    () =>
      categoryRowsForCityDisplay(
        categoriesRaw,
        cityRows,
        selectedCity,
        allEventsFormatted,
      ),
    [categoriesRaw, cityRows, selectedCity, allEventsFormatted],
  );

  const heroCategoryRows = useMemo(() => {
    const rows = selectedCity.trim()
      ? visibleCategoryRows
      : visibleCategoryRows.filter((r) => Number(r.explore_by ?? 0) === 1);
    return rows.slice(0, 8);
  }, [visibleCategoryRows, selectedCity]);

  const gridCategoryRows = visibleCategoryRows;

  const cityScopedEvents = useMemo(() => {
    const sel = selectedCity.trim().toLowerCase();
    if (!sel) return allEventsFormatted;
    return allEventsFormatted.filter(
      (ev) => ev.city.trim().toLowerCase() === sel,
    );
  }, [allEventsFormatted, selectedCity]);

  const featuredEvents = useMemo(
    () => cityScopedEvents.filter((e) => e.featured),
    [cityScopedEvents],
  );
  const trendingEvents = useMemo(
    () => cityScopedEvents.filter((e) => e.trending),
    [cityScopedEvents],
  );
  const popularEvents = useMemo(
    () => cityScopedEvents.filter((e) => e.popular),
    [cityScopedEvents],
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setReviewsLoading(true);
      try {
        const res = await API.get("/recent-reviews");
        const rows = Array.isArray(res.data?.reviews) ? res.data.reviews : [];
        const mapped: Review[] = rows.map(
          (row: {
            id?: unknown;
            customer_name?: unknown;
            rating?: unknown;
            comment?: unknown;
            createdAt?: unknown;
            vendor_name?: unknown;
            vendor_profile_image?: unknown;
            vendor_badge_verified?: unknown;
          }) => {
            const name = String(row.customer_name ?? "Customer");
            const vendorName = row.vendor_name != null ? String(row.vendor_name).trim() : "";
            const vendorImage =
              row.vendor_profile_image != null
                ? String(row.vendor_profile_image).trim()
                : "";
            const vendorBadgeVerified = Number(row.vendor_badge_verified ?? 0) === 1;
            return {
              id: String(row.id ?? ""),
              name,
              avatar: name
                .split(" ")
                .map((part) => part[0] || "")
                .join("")
                .slice(0, 2)
                .toUpperCase(),
              rating: Number(row.rating ?? 0),
              date: formatReviewDateLabel(row.createdAt),
              comment: String(row.comment ?? ""),
              vendorName: vendorName || null,
              vendorImage: vendorImage || null,
              vendorBadgeVerified,
            };
          },
        );
        if (!cancelled) {
          setCustomerReviews(mapped);
        }
      } catch {
        if (!cancelled) {
          setCustomerReviews([]);
        }
      } finally {
        if (!cancelled) setReviewsLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setVendorLogosLoading(true);
      try {
        const res = await API.get("/public/vendor-logos");
        const rows = Array.isArray(res.data?.vendors) ? res.data.vendors : [];
        const mapped: VendorLogoItem[] = rows
          .map(
            (row: { id?: unknown; name?: unknown; logo?: unknown }) => {
              const id = String(row.id ?? "").trim();
              const nameRaw = String(row.name ?? "").trim();
              if (!id && !nameRaw) return null;
              const name = nameRaw || "Partner";
              const raw = String(row.logo ?? "").trim();
              const logoUrl = raw ? resolvePoolMediaUrl(raw) : "";
              return { id: id || name, name, logoUrl };
            },
          )
          .filter(Boolean) as VendorLogoItem[];
        if (!cancelled) setVendorLogos(mapped);
      } catch {
        if (!cancelled) setVendorLogos([]);
      } finally {
        if (!cancelled) setVendorLogosLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setYoutubePublicLoading(true);
      try {
        const res = await API.get("/youtube-uploads");
        const rows = Array.isArray(res.data?.uploads) ? res.data.uploads : [];
        const mapped: HomeYoutubeItem[] = rows
          .map((row: Record<string, unknown>) => ({
            id: Number(row.id ?? 0),
            title: String(row.title ?? ""),
            description: String(row.description ?? ""),
            youtube_video_link: String(row.youtube_video_link ?? ""),
          }))
          .filter(
            (r) =>
              Number.isFinite(r.id) &&
              r.id > 0 &&
              r.youtube_video_link.trim().length > 0,
          );
        if (!cancelled) setYoutubePublic(mapped);
      } catch {
        if (!cancelled) setYoutubePublic([]);
      } finally {
        if (!cancelled) setYoutubePublicLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const onResize = () => {
      const width = window.innerWidth;
      if (width >= 1024) setReviewCardsPerSlide(4);
      else if (width >= 640) setReviewCardsPerSlide(2);
      else setReviewCardsPerSlide(1);
    };
    onResize();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  useEffect(() => {
    const onResize = () => {
      const width = window.innerWidth;
      if (width >= 1280) setVendorLogosPerSlide(8);
      else if (width >= 1024) setVendorLogosPerSlide(6);
      else if (width >= 768) setVendorLogosPerSlide(4);
      else if (width >= 480) setVendorLogosPerSlide(3);
      else setVendorLogosPerSlide(2);
    };
    onResize();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  useEffect(() => {
    const onResize = () => {
      const width = window.innerWidth;
      if (width >= 1280) setYoutubeVideosPerSlide(4);
      else if (width >= 1024) setYoutubeVideosPerSlide(3);
      else if (width >= 640) setYoutubeVideosPerSlide(2);
      else setYoutubeVideosPerSlide(1);
    };
    onResize();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const reviewSlideCount = Math.max(
    1,
    Math.ceil(customerReviews.length / reviewCardsPerSlide),
  );

  useEffect(() => {
    if (reviewSlideCount <= 1) return;
    const timer = window.setInterval(() => {
      setReviewSlideIndex((prev) => (prev + 1) % reviewSlideCount);
    }, 4000);
    return () => window.clearInterval(timer);
  }, [reviewSlideCount]);

  useEffect(() => {
    if (reviewSlideIndex >= reviewSlideCount) {
      setReviewSlideIndex(0);
    }
  }, [reviewSlideCount, reviewSlideIndex]);

  const visibleReviews = customerReviews.slice(
    reviewSlideIndex * reviewCardsPerSlide,
    reviewSlideIndex * reviewCardsPerSlide + reviewCardsPerSlide,
  );

  const vendorLogoSlideCount = Math.max(
    1,
    Math.ceil(vendorLogos.length / vendorLogosPerSlide),
  );

  useEffect(() => {
    if (vendorLogoSlideCount <= 1) return;
    const timer = window.setInterval(() => {
      setVendorLogoSlideIndex((prev) => (prev + 1) % vendorLogoSlideCount);
    }, 4500);
    return () => window.clearInterval(timer);
  }, [vendorLogoSlideCount]);

  useEffect(() => {
    if (vendorLogoSlideIndex >= vendorLogoSlideCount) {
      setVendorLogoSlideIndex(0);
    }
  }, [vendorLogoSlideCount, vendorLogoSlideIndex]);

  const visibleVendorLogos = vendorLogos.slice(
    vendorLogoSlideIndex * vendorLogosPerSlide,
    vendorLogoSlideIndex * vendorLogosPerSlide + vendorLogosPerSlide,
  );

  const youtubeSlideCount = Math.max(
    1,
    Math.ceil(youtubePublic.length / youtubeVideosPerSlide),
  );

  useEffect(() => {
    if (youtubeSlideCount <= 1) return;
    const timer = window.setInterval(() => {
      setYoutubeSlideIndex((prev) => (prev + 1) % youtubeSlideCount);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [youtubeSlideCount]);

  useEffect(() => {
    if (youtubeSlideIndex >= youtubeSlideCount) {
      setYoutubeSlideIndex(0);
    }
  }, [youtubeSlideCount, youtubeSlideIndex]);

  const visibleYoutubeItems = youtubePublic.slice(
    youtubeSlideIndex * youtubeVideosPerSlide,
    youtubeSlideIndex * youtubeVideosPerSlide + youtubeVideosPerSlide,
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await API.get("/categories");
        const rows = res.data?.categories;
        if (!cancelled) {
          if (Array.isArray(rows) && rows.length > 0) {
            setCategoriesRaw(rows as Record<string, unknown>[]);
          } else {
            setCategoriesRaw([]);
          }
        }
      } catch {
        if (!cancelled) setCategoriesRaw([]);
      } finally {
        if (!cancelled) setCategoriesLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await API.get("/home-banners");
        const rows = Array.isArray(res.data?.banners) ? res.data.banners : [];
        const mapped: HomeHeroSlide[] = rows
          .map((row: Record<string, unknown>) => {
            const imageUrl = resolvePoolMediaUrl(String(row.image_url ?? ""));
            if (!imageUrl) return null;
            return {
              image: imageUrl,
              alt: String(row.alt_text ?? "").trim(),
              title: String(row.title ?? "").trim(),
              description: String(row.description ?? "").trim(),
            };
          })
          .filter((x): x is HomeHeroSlide => x != null);
        if (!cancelled) setHeroBanners(mapped);
      } catch {
        if (!cancelled) setHeroBanners([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await API.get("/home-offers");
        const rows = Array.isArray(res.data?.offers) ? res.data.offers : [];
        const mapped: HomePromoOffer[] = rows
          .map((row: Record<string, unknown>) => ({
            id: Number(row.id ?? 0),
            tag: String(row.tag ?? ""),
            title: String(row.title ?? ""),
            description: String(row.description ?? ""),
            link_url: String(row.link_url ?? ""),
            cta_label: String(row.cta_label ?? "View offers"),
            variant: String(row.variant ?? "dark") === "light" ? "light" : "dark",
          }))
          .filter((o) => o.id > 0 && o.title.trim() !== "");
        if (!cancelled) setHomeOffers(mapped);
      } catch {
        if (!cancelled) setHomeOffers([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const heroQuickCategories = useMemo(
    () =>
      mapApiCategoriesToUi(
        heroCategoryRows as unknown as Parameters<typeof mapApiCategoriesToUi>[0],
      ),
    [heroCategoryRows],
  );

  const apiCategories = useMemo(
    () =>
      mapApiCategoriesToUi(
        gridCategoryRows as unknown as Parameters<typeof mapApiCategoriesToUi>[0],
      ),
    [gridCategoryRows],
  );

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) navigate(`/events?q=${encodeURIComponent(searchQuery)}`);
  };

  const defaultTitle = "GoGatherHub — Discover & book local events";
  const defaultDescription =
    "Discover and book local events, adventures, trips, and premium experiences near you with GoGatherHub.";

  return (
    <div className="min-h-screen bg-background">
      <PreloadImages urls={heroSlides.map((s) => s.image)} />
      <SocialMetaHelmet
        title={defaultTitle}
        description={defaultDescription}
        path="/"
        image={heroSlides[0]?.image ?? DEFAULT_HERO_IMAGES[0]}
        keywords="GoGatherHub, events, bookings, water parks, adventures, trips, local experiences"
        ogType="website"
        twitterImageAlt={activeHeroSlide?.alt || defaultTitle}
      />
      {/* Hero - Animated gradient + cycling backgrounds */}
      <section className="relative overflow-hidden min-h-[600px] md:min-h-[680px] flex items-center">
        {/* Cycling background images */}
        {heroSlides.map((slide, i) => (
          <motion.div
            key={`${slide.image}-${i}`}
            className="absolute inset-0"
            initial={false}
            animate={{ opacity: heroIdx === i ? 1 : 0 }}
            transition={{ duration: 1.2, ease: "easeInOut" }}
          >
            <img
              src={slide.image}
              alt={slide.alt || slide.title || "Homepage banner"}
              loading="eager"
              decoding="async"
              fetchPriority={i === 0 ? "high" : "auto"}
              className="w-full h-full object-cover"
            />
          </motion.div>
        ))}

        {/* Gradient overlays */}
        <div className="absolute inset-0 bg-gradient-to-b from-purple-deep/85 via-purple-deep/75 to-purple-deep/95" />
        <div className="absolute inset-0 bg-gradient-to-r from-primary/20 via-transparent to-purple-glow/15" />

        {/* Animated glowing orbs */}
        <motion.div
          className="absolute top-16 left-[8%] w-[350px] h-[350px] bg-primary/15 rounded-full blur-[100px]"
          animate={{ x: [0, 40, 0], y: [0, -30, 0] }}
          transition={{ duration: 8, repeat: Infinity, ease: "easeInOut" }}
        />
        <motion.div
          className="absolute bottom-10 right-[10%] w-[300px] h-[300px] bg-purple-glow/10 rounded-full blur-[90px]"
          animate={{ x: [0, -30, 0], y: [0, 25, 0] }}
          transition={{ duration: 10, repeat: Infinity, ease: "easeInOut" }}
        />
        <motion.div
          className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-purple-glow/5 rounded-full blur-[120px]"
          animate={{ scale: [1, 1.1, 1] }}
          transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
        />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 md:py-28 relative z-10 w-full">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
            className="text-center max-w-3xl mx-auto"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.2, duration: 0.5 }}
              className="inline-flex items-center gap-2 bg-white/10 backdrop-blur-md text-white/90 px-5 py-2 rounded-full mb-8 text-[0.75rem] border border-white/15"
              style={{ fontWeight: 500, letterSpacing: "0.06em" }}
            >
              <Sparkles className="w-3.5 h-3.5 text-purple-glow" />
              DISCOVER 600+ CURATED EXPERIENCES
            </motion.div>

            <motion.h1
              key={`hero-title-${heroIdx}`}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45 }}
              className="text-[2.5rem] md:text-[3.75rem] text-white mb-6 leading-[1.08]"
              style={{ fontFamily: "'Playfair Display', serif", fontWeight: 400 }}
            >
              {useDefaultHeroTitle ? (
                <>
                  Discover Amazing
                  <br />
                  <span
                    className="bg-gradient-to-r from-white via-violet-200 to-white bg-clip-text text-transparent drop-shadow-[0_0_30px_rgba(167,139,250,0.5)]"
                    style={{ fontWeight: 600 }}
                  >
                    Experiences
                  </span>{" "}
                  Near You
                </>
              ) : (
                heroTitle
              )}
            </motion.h1>
            <motion.p
              key={`hero-desc-${heroIdx}`}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.05 }}
              className="text-white/70 text-[0.9375rem] md:text-[1.0625rem] mb-10 max-w-lg mx-auto leading-relaxed"
              style={{ fontWeight: 300 }}
            >
              {heroDescription}
            </motion.p>

            {/* Search Bar */}
            <form onSubmit={handleSearch} className="relative max-w-2xl mx-auto">
              <div className="bg-white/12 backdrop-blur-xl rounded-xl p-1.5 border border-white/15 shadow-2xl shadow-primary/15 flex items-center">
                <Search className="w-5 h-5 text-white/40 ml-4" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search events, activities, water parks..."
                  className="flex-1 px-3 py-3.5 text-[0.9375rem] text-white bg-transparent outline-none placeholder:text-white/30"
                />
                <button
                  type="submit"
                  className="bg-gradient-to-r from-primary to-purple-glow text-white px-7 py-3.5 rounded-xl text-[0.8125rem] hover:shadow-lg hover:shadow-primary/40 transition-all whitespace-nowrap"
                  style={{ fontWeight: 700, letterSpacing: "0.03em" }}
                >
                  Search
                </button>
              </div>
            </form>

            {/* Quick tags — from GET /api/pool/categories when available */}
            <div className="flex flex-wrap justify-center gap-2 mt-8">
              {categoriesLoading ? (
                <span className="text-white/70 text-[0.8125rem]" style={{ fontWeight: 500 }}>
                  Loading...
                </span>
              ) : (
                heroQuickCategories.slice(0, 6).map((cat) => (
                  <Link
                    key={cat.id}
                    to={buildEventsCategoryPathFromStoredCity(cat.id)}
                    className="px-4 py-2 bg-white/8 backdrop-blur-sm text-white/65 rounded-full text-[0.75rem] hover:bg-white/15 hover:text-white transition-all duration-200 border border-white/10"
                    style={{ fontWeight: 500 }}
                  >
                    {cat.name}
                  </Link>
                ))
              )}
            </div>

            {/* Hero stats */}
            <div className="flex items-center justify-center gap-10 md:gap-16 mt-14">
              {[
                { value: 600, suffix: "+", label: "Experiences" },
                { value: 50000, suffix: "+", label: "Happy Users" },
                { value: 4.8, suffix: "", label: "Avg Rating" },
              ].map((stat) => (
                <div key={stat.label} className="text-center">
                  <p className="text-[1.5rem] md:text-[1.75rem] text-white" style={{ fontWeight: 700 }}>
                    {stat.value < 10 ? stat.value : <AnimatedCounter target={stat.value} />}
                    <span className="text-purple-glow">{stat.suffix}</span>
                  </p>
                  <p className="text-[0.6875rem] text-white/35 uppercase tracking-wider mt-0.5" style={{ fontWeight: 500 }}>{stat.label}</p>
                </div>
              ))}
            </div>
          </motion.div>
        </div>

        {/* Image cycle indicator dots */}
        {heroSlides.length > 1 ? (
          <div className="absolute bottom-6 left-1/2 -translate-x-1/2 flex gap-2 z-10">
            {heroSlides.map((slide, i) => (
              <button
                key={`${slide.image}-${i}-dot`}
                onClick={() => setHeroIdx(i)}
                className={`rounded-full transition-all duration-300 ${heroIdx === i ? "w-7 h-2 bg-purple-glow" : "w-2 h-2 bg-white/30"}`}
                aria-label={`Show banner ${i + 1}`}
              />
            ))}
          </div>
        ) : null}
      </section>

      {/* Trust Indicators */}
      <section className="bg-card border-b border-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5">
          <div className="flex flex-wrap justify-center gap-8 md:gap-14">
            {[
              { icon: Shield, text: "Verified Experiences" },
              { icon: Zap, text: "Instant Booking" },
              { icon: Clock, text: "Free Cancellation" },
              { icon: Headphones, text: "24/7 Support" },
            ].map(({ icon: Icon, text }) => (
              <div key={text} className="flex items-center gap-2.5 text-muted-foreground">
                <div className="w-7 h-7 rounded-lg bg-primary/8 flex items-center justify-center">
                  <Icon className="w-3.5 h-3.5 text-primary" />
                </div>
                <span className="text-[0.75rem]" style={{ fontWeight: 500, letterSpacing: "0.02em" }}>{text}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Featured Experiences */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="flex items-end justify-between mb-10">
          <div>
            <p className="text-[0.6875rem] text-primary uppercase tracking-[0.15em] mb-2" style={{ fontWeight: 700 }}>Curated for You</p>
            <h2 className="text-[1.5rem] md:text-[1.75rem] text-foreground" style={{ fontWeight: 700 }}>Featured Experiences</h2>
          </div>
          <Link to="/events" className="hidden sm:flex items-center gap-1.5 text-primary text-[0.8125rem] hover:underline transition-colors" style={{ fontWeight: 600 }}>
            View All <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
        {/* <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {featured.map((event, i) => (
            <motion.div
              key={event.id}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.1, duration: 0.5 }}
            >
              <EventCard event={event} />
            </motion.div>
          ))}
        </div> */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {featuredEvents.map((event, i) => (
            <motion.div
              key={event.id}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.1, duration: 0.5 }}
            >
              <EventCard event={event} />
            </motion.div>
          ))}
        </div>
      </section>

      {/* Categories */}
      <section className="bg-card py-16 border-y border-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-10">
            <p className="text-[0.6875rem] text-primary uppercase tracking-[0.15em] mb-2" style={{ fontWeight: 700 }}>Browse</p>
            <h2 className="text-[1.5rem] md:text-[1.75rem] text-foreground" style={{ fontWeight: 700 }}>Explore by Category</h2>
          </div>
          {categoriesLoading ? (
            <p className="text-center text-[0.875rem] text-muted-foreground">Loading...</p>
          ) : (
            apiCategories.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
                {apiCategories.map((cat, i) => (
                  <motion.div
                    key={cat.id}
                    initial={{ opacity: 0, scale: 0.9 }}
                    whileInView={{ opacity: 1, scale: 1 }}
                    viewport={{ once: true }}
                    transition={{ delay: i * 0.05, duration: 0.4 }}
                  >
                    <CategoryCard category={cat} hideCount />
                  </motion.div>
                ))}
              </div>
            )
          )}
        </div>
      </section>

      {/* Trending */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="flex items-end justify-between mb-10">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <TrendingUp className="w-4 h-4 text-primary" />
              <p className="text-[0.6875rem] text-primary uppercase tracking-[0.15em]" style={{ fontWeight: 700 }}>What's Hot</p>
            </div>
            <h2 className="text-[1.5rem] md:text-[1.75rem] text-foreground" style={{ fontWeight: 700 }}>Trending Now</h2>
          </div>
          <Link to="/events" className="flex items-center gap-1 text-primary text-[0.8125rem] hover:underline transition-colors" style={{ fontWeight: 600 }}>
            See More <ChevronRight className="w-4 h-4" />
          </Link>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {trendingEvents.map((event) => (
            <EventCard key={event.id} event={event} />
          ))}
        </div>
      </section>

      {/* Offer Banners — managed in Admin → Home offer cards */}
      {homeOffers.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-16">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {homeOffers.map((o) =>
              o.variant === "light" ? (
                <motion.div
                  key={o.id}
                  whileHover={{ scale: 1.01 }}
                  transition={{ duration: 0.3 }}
                  className="relative bg-card rounded-xl p-8 md:p-10 overflow-hidden border border-border group"
                >
                  <div className="absolute inset-0 bg-gradient-to-br from-primary/5 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
                  <div className="absolute bottom-0 left-0 w-56 h-56 bg-primary/5 rounded-full translate-y-1/3 -translate-x-1/4 blur-2xl" />
                  <div className="relative z-10">
                    {o.tag.trim() ? (
                      <span
                        className="inline-block bg-gradient-to-r from-primary to-purple-glow text-white text-[0.6875rem] px-3.5 py-1.5 rounded-lg mb-5"
                        style={{ fontWeight: 700, letterSpacing: "0.05em" }}
                      >
                        {o.tag}
                      </span>
                    ) : (
                      <div className="mb-5" />
                    )}
                    <h3 className="text-[1.5rem] text-foreground mb-2.5" style={{ fontWeight: 700 }}>
                      {o.title}
                    </h3>
                    <p
                      className="text-muted-foreground text-[0.8125rem] mb-6 leading-relaxed max-w-xs"
                      style={{ fontWeight: 300 }}
                    >
                      {o.description}
                    </p>
                    <HomeOfferCtaLink
                      href={o.link_url}
                      className="inline-flex items-center gap-2 bg-gradient-to-r from-primary to-purple-glow text-white px-6 py-3 rounded-xl text-[0.8125rem] hover:shadow-lg hover:shadow-primary/25 transition-all"
                      style={{ fontWeight: 700 }}
                    >
                      <span style={{ fontWeight: 700 }}>{o.cta_label || "View offers"}</span>{" "}
                      <ArrowRight className="w-4 h-4" />
                    </HomeOfferCtaLink>
                  </div>
                </motion.div>
              ) : (
                <motion.div
                  key={o.id}
                  whileHover={{ scale: 1.01 }}
                  transition={{ duration: 0.3 }}
                  className="relative bg-gradient-to-br from-purple-deep via-purple-mid to-primary rounded-xl p-8 md:p-10 overflow-hidden group"
                >
                  <div className="absolute inset-0 bg-gradient-to-br from-purple-glow/8 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
                  <div className="absolute top-0 right-0 w-56 h-56 bg-purple-glow/8 rounded-full -translate-y-1/3 translate-x-1/4 blur-2xl" />
                  <div className="relative z-10">
                    {o.tag.trim() ? (
                      <span
                        className="inline-block bg-white/90 text-primary text-[0.6875rem] px-3.5 py-1.5 rounded-lg mb-5"
                        style={{ fontWeight: 700, letterSpacing: "0.05em" }}
                      >
                        {o.tag}
                      </span>
                    ) : (
                      <div className="mb-5" />
                    )}
                    <h3 className="text-[1.5rem] text-white mb-2.5" style={{ fontWeight: 700 }}>
                      {o.title}
                    </h3>
                    <p
                      className="text-white/70 text-[0.8125rem] mb-6 leading-relaxed max-w-xs"
                      style={{ fontWeight: 300 }}
                    >
                      {o.description}
                    </p>
                    <HomeOfferCtaLink
                      href={o.link_url}
                      className="inline-flex items-center gap-2 bg-white text-primary px-6 py-3 rounded-xl text-[0.8125rem] hover:bg-white/90 transition-colors shadow-md shadow-white/15"
                      style={{ fontWeight: 700 }}
                    >
                      <span style={{ fontWeight: 700 }}>{o.cta_label || "View offers"}</span>{" "}
                      <ArrowRight className="w-4 h-4" />
                    </HomeOfferCtaLink>
                  </div>
                </motion.div>
              ),
            )}
          </div>
        </section>
      )}

      {/* Popular Near You */}
      <section className="bg-card py-16 border-y border-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-end justify-between mb-10">
            <div>
              <p className="text-[0.6875rem] text-primary uppercase tracking-[0.15em] mb-2" style={{ fontWeight: 700 }}>Nearby</p>
              <h2 className="text-[1.5rem] md:text-[1.75rem] text-foreground" style={{ fontWeight: 700 }}>Popular Near You</h2>
            </div>
            <Link to="/events" className="flex items-center gap-1 text-primary text-[0.8125rem] hover:underline transition-colors" style={{ fontWeight: 600 }}>
              View All <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {popularEvents.map((event) => (
              <EventCard key={event.id} event={event} />
            ))}
          </div>
        </div>
      </section>

      {/* Testimonials */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="text-center mb-10">
          <p className="text-[0.6875rem] text-primary uppercase tracking-[0.15em] mb-2" style={{ fontWeight: 700 }}>Testimonials</p>
          <h2 className="text-[1.5rem] md:text-[1.75rem] text-foreground" style={{ fontWeight: 700 }}>What Our Users Say</h2>
        </div>
        {reviewsLoading ? (
          <p className="text-center text-[0.875rem] text-muted-foreground">Loading reviews...</p>
        ) : customerReviews.length === 0 ? (
          <p className="text-center text-[0.875rem] text-muted-foreground">
            Reviews will appear here after customers submit them.
          </p>
        ) : (
          <>
            <div className="flex justify-end gap-2 mb-4">
              <button
                onClick={() =>
                  setReviewSlideIndex((prev) =>
                    prev === 0 ? reviewSlideCount - 1 : prev - 1,
                  )
                }
                className="w-9 h-9 rounded-lg border border-border/60 hover:bg-secondary transition-colors flex items-center justify-center"
                aria-label="Previous reviews"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                onClick={() =>
                  setReviewSlideIndex((prev) =>
                    prev === reviewSlideCount - 1 ? 0 : prev + 1,
                  )
                }
                className="w-9 h-9 rounded-lg border border-border/60 hover:bg-secondary transition-colors flex items-center justify-center"
                aria-label="Next reviews"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {visibleReviews.map((review) => (
                <ReviewCard key={review.id} review={review} />
              ))}
            </div>
            {reviewSlideCount > 1 && (
              <div className="flex justify-center gap-2 mt-5">
                {Array.from({ length: reviewSlideCount }).map((_, index) => (
                  <button
                    key={index}
                    onClick={() => setReviewSlideIndex(index)}
                    className={`h-2 rounded-full transition-all ${
                      reviewSlideIndex === index
                        ? "w-6 bg-primary"
                        : "w-2 bg-border"
                    }`}
                    aria-label={`Go to review slide ${index + 1}`}
                  />
                ))}
              </div>
            )}
          </>
        )}
      </section>

      {/* Vendor logos (uploaded in vendor profile) */}
      {!vendorLogosLoading && vendorLogos.length > 0 ? (
        <section className="bg-muted/25 py-14 border-y border-border/70">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-8">
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <Building2 className="w-4 h-4 text-primary" />
                  <p
                    className="text-[0.6875rem] text-primary uppercase tracking-[0.15em]"
                    style={{ fontWeight: 700 }}
                  >
                    Partners
                  </p>
                </div>
                <h2
                  className="text-[1.35rem] md:text-[1.6rem] text-foreground"
                  style={{ fontWeight: 700 }}
                >
                  Trusted by our vendors
                </h2>
                <p className="text-[0.8125rem] text-muted-foreground mt-1 max-w-lg">
                  Logos uploaded by vendors on the platform.
                </p>
              </div>
              <div className="flex gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    setVendorLogoSlideIndex((prev) =>
                      prev === 0 ? vendorLogoSlideCount - 1 : prev - 1,
                    )
                  }
                  className="w-9 h-9 rounded-lg border border-border/60 bg-card hover:bg-secondary transition-colors flex items-center justify-center"
                  aria-label="Previous vendor logos"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setVendorLogoSlideIndex((prev) =>
                      prev === vendorLogoSlideCount - 1 ? 0 : prev + 1,
                    )
                  }
                  className="w-9 h-9 rounded-lg border border-border/60 bg-card hover:bg-secondary transition-colors flex items-center justify-center"
                  aria-label="Next vendor logos"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8 gap-4">
              {visibleVendorLogos.map((v, idx) => (
                <div
                  key={`vlogo-${vendorLogoSlideIndex * vendorLogosPerSlide + idx}-${v.id}-${v.logoUrl || "nologo"}`}
                  className="flex flex-col items-center justify-center gap-2 rounded-xl border border-border/80 bg-card px-3 py-5 shadow-sm hover:border-primary/25 hover:shadow-md transition-all min-h-[112px]"
                >
                  <div className="h-14 w-full flex items-center justify-center rounded-lg bg-white overflow-hidden">
                    <VendorLogoImage name={v.name} logoUrl={v.logoUrl} />
                  </div>
                  <p
                    className="text-[0.65rem] text-muted-foreground text-center line-clamp-2 w-full leading-tight"
                    style={{ fontWeight: 500 }}
                    title={v.name}
                  >
                    {v.name}
                  </p>
                </div>
              ))}
            </div>
            {vendorLogoSlideCount > 1 ? (
              <div className="flex justify-center gap-2 mt-6">
                {Array.from({ length: vendorLogoSlideCount }).map((_, index) => (
                  <button
                    key={index}
                    type="button"
                    onClick={() => setVendorLogoSlideIndex(index)}
                    className={`h-2 rounded-full transition-all ${
                      vendorLogoSlideIndex === index
                        ? "w-6 bg-primary"
                        : "w-2 bg-border"
                    }`}
                    aria-label={`Vendor logos slide ${index + 1}`}
                  />
                ))}
              </div>
            ) : null}
          </div>
        </section>
      ) : null}

      {/* Admin YouTube list (same carousel pattern as Partners) */}
      {!youtubePublicLoading && youtubePublic.length > 0 ? (
        <section className="bg-muted/25 py-14 border-b border-border/70">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-8">
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <Youtube className="w-4 h-4 text-primary" />
                  <p
                    className="text-[0.6875rem] text-primary uppercase tracking-[0.15em]"
                    style={{ fontWeight: 700 }}
                  >
                    Videos
                  </p>
                </div>
                <h2
                  className="text-[1.35rem] md:text-[1.6rem] text-foreground"
                  style={{ fontWeight: 700 }}
                >
                  Featured on YouTube
                </h2>
                <p className="text-[0.8125rem] text-muted-foreground mt-1 max-w-lg">
                  Tap play to watch here. Use ✕ to stop and return to the thumbnail.
                </p>
              </div>
              <div className="flex gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    setYoutubeSlideIndex((prev) =>
                      prev === 0 ? youtubeSlideCount - 1 : prev - 1,
                    )
                  }
                  className="w-9 h-9 rounded-lg border border-border/60 bg-card hover:bg-secondary transition-colors flex items-center justify-center"
                  aria-label="Previous videos"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setYoutubeSlideIndex((prev) =>
                      prev === youtubeSlideCount - 1 ? 0 : prev + 1,
                    )
                  }
                  className="w-9 h-9 rounded-lg border border-border/60 bg-card hover:bg-secondary transition-colors flex items-center justify-center"
                  aria-label="Next videos"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3 xl:grid-cols-4">
              {visibleYoutubeItems.map((item, idx) => (
                <div
                  key={`yt-${youtubeSlideIndex * youtubeVideosPerSlide + idx}-${item.id}`}
                  className="min-w-0"
                >
                  <HomeYoutubeCard item={item} />
                </div>
              ))}
            </div>
            {youtubeSlideCount > 1 ? (
              <div className="flex justify-center gap-2 mt-6">
                {Array.from({ length: youtubeSlideCount }).map((_, index) => (
                  <button
                    key={index}
                    type="button"
                    onClick={() => setYoutubeSlideIndex(index)}
                    className={`h-2 rounded-full transition-all ${
                      youtubeSlideIndex === index
                        ? "w-6 bg-primary"
                        : "w-2 bg-border"
                    }`}
                    aria-label={`Videos slide ${index + 1}`}
                  />
                ))}
              </div>
            ) : null}
          </div>
        </section>
      ) : null}

      {/* CTA */}
      <section className="relative py-24 overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-purple-deep via-primary/90 to-purple-glow" />
        <div className="absolute inset-0">
          <motion.div
            className="absolute top-0 left-1/4 w-96 h-96 bg-purple-glow/8 rounded-full blur-[120px]"
            animate={{ y: [0, -20, 0] }}
            transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
          />
          <motion.div
            className="absolute bottom-0 right-1/4 w-80 h-80 bg-white/5 rounded-full blur-[100px]"
            animate={{ y: [0, 20, 0] }}
            transition={{ duration: 8, repeat: Infinity, ease: "easeInOut" }}
          />
        </div>
        <div className="max-w-3xl mx-auto px-4 text-center relative z-10">
          <p className="text-[0.6875rem] text-white/80 uppercase tracking-[0.2em] mb-4" style={{ fontWeight: 700 }}>Start Today</p>
          <h2
            className="text-[1.75rem] md:text-[2.5rem] text-white mb-5"
            style={{ fontFamily: "'Playfair Display', serif", fontWeight: 400 }}
          >
            Ready to <span className="text-white underline decoration-purple-glow decoration-4 underline-offset-4" style={{ fontWeight: 600 }}>Explore</span>?
          </h2>
          <p className="text-white/70 text-[0.9375rem] mb-9" style={{ fontWeight: 300 }}>
            Join 50,000+ explorers who have discovered extraordinary local experiences.
          </p>
          <Link
            to="/events"
            className="inline-flex items-center gap-2 bg-gradient-to-r from-primary to-purple-glow text-white px-9 py-4 rounded-xl text-[0.875rem] hover:shadow-lg hover:shadow-primary/30 transition-all"
            style={{ fontWeight: 700, letterSpacing: "0.02em" }}
          >
            Start Exploring <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </section>
    </div>
  );
}