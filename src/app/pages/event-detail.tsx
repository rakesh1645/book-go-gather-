import React, { useState, useEffect, useLayoutEffect, useMemo, type FormEvent } from "react";
import { useParams, Link, useNavigate, useLoaderData, useSearchParams } from "react-router";
import { motion, AnimatePresence } from "motion/react";
import { toast } from "sonner";
import {
  Star,
  MapPin,
  Clock,
  Calendar,
  Users,
  BadgeCheck,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Share2,
  Heart,
  Check,
  X,
  Minus,
  Plus,
  Navigation,
  CheckCircle2,
  ExternalLink,
  Map,
  Youtube,
  UtensilsCrossed,
  Flame,
  Music,
  Bus,
  Camera,
  ShieldCheck,
  Ticket,
  Tent,
  Coffee,
  Footprints,
  Quote,
  Mail,
  Tag,
  Sparkles,
  Zap,
  Lock,
  ArrowRight,
  Maximize2,
} from "lucide-react";
import { categories } from "../data";
import type { Event, Review } from "../data";
import { ReviewCard } from "../components/review-card";
import { EventCard } from "../components/event-card";
import { AuthModal } from "../components/auth-modal";
import API from "../../api/api.js";
import { getApiOrigin, mapPoolEventToEvent } from "../utils/poolEvents";
import {
  mapApiCategoriesToUi,
  eventMatchesCategoryRow,
} from "../utils/categoriesApi";
import type { Category } from "../data";
import { getStoredSelectedCity } from "../utils/selectedCity";
import { buildEventDetailPath, buildEventsCategoryPath } from "../utils/eventsPath";
import { getSeoBaseUrl } from "../utils/seoBaseUrl";
import {
  emptyTicketQtyMap,
  normalizeTicketRows,
  resolveTicketPrices,
  subtotalFromQtyMap,
  ticketsPayloadFromQtyMap,
  totalFromQtyMap,
  type DynamicTicketOption,
} from "../utils/ticketPrices";
import {
  parseEventPackages,
  packageDisplayPrice,
  resolveTicketPricesFromPackage,
  type EventPackageSnapshot,
} from "../utils/eventPackages";
import { parseVenueDetails, type VenueDetailRow } from "../utils/eventVenueDetails";
import { packageImageUrl } from "../utils/vendorPackagesApi";
import { testimonialImageUrl } from "../utils/vendorTestimonialsApi";
import { buildBreadcrumbJsonLd } from "../seo/schemaJsonLd";
import { JsonLdScript } from "../components/JsonLdScript";
import { SocialMetaHelmet } from "../components/SocialMetaHelmet";
import { PreloadImages } from "../components/PreloadImages";

const PLACEHOLDER_IMG =
  "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=1200";

function offerCouponPendingKey(eventId: string | number) {
  return `gg_offer_coupon_pending_${eventId}`;
}

function bookingCouponStorageKey(eventId: string | number) {
  return `gg_booking_coupon_v1_${eventId}`;
}

type AppliedOfferCoupon = {
  code: string;
  discountAmount: number;
  discountType: "percent" | "fixed";
  discountValue: number;
};

function getYouTubeId(url: string): string | null {
  const raw = String(url ?? "").trim();
  if (!raw) return null;
  try {
    const u = new URL(raw);
    const host = u.hostname.replace(/^www\./, "");
    if (host === "youtu.be") {
      const id = u.pathname.replace(/^\/+/, "").split("/")[0] || "";
      return id || null;
    }
    if (host === "youtube.com" || host === "m.youtube.com") {
      const v = u.searchParams.get("v");
      if (v) return v;
      // /shorts/:id or /embed/:id
      const parts = u.pathname.split("/").filter(Boolean);
      const idx = parts.findIndex((p) => p === "shorts" || p === "embed");
      if (idx >= 0 && parts[idx + 1]) return parts[idx + 1];
    }
    return null;
  } catch {
    return null;
  }
}

type GalleryItem =
  | { kind: "image"; src: string }
  | { kind: "youtube"; youtubeId: string; watchUrl: string; thumbUrl: string };

function buildPackageMediaItems(
  pkg: EventPackageSnapshot,
  apiOrigin: string,
): GalleryItem[] {
  const imageItems: GalleryItem[] = (pkg.images ?? [])
    .map((img) => packageImageUrl(img, apiOrigin))
    .filter(Boolean)
    .map((src) => ({ kind: "image" as const, src }));

  const youtubeUrls =
    pkg.youtube_urls?.length > 0
      ? pkg.youtube_urls
      : pkg.youtube_url
        ? [pkg.youtube_url]
        : [];

  const youtubeItems: GalleryItem[] = youtubeUrls
    .map((url) => {
      const youtubeId = getYouTubeId(url);
      if (!youtubeId) return null;
      return {
        kind: "youtube" as const,
        youtubeId,
        watchUrl: url,
        thumbUrl: `https://img.youtube.com/vi/${youtubeId}/hqdefault.jpg`,
      };
    })
    .filter((x): x is Extract<GalleryItem, { kind: "youtube" }> => x != null);

  return [...imageItems, ...youtubeItems];
}

function PackageMediaStrip({
  items,
  onPlayVideo,
  onImageClick,
}: {
  items: GalleryItem[];
  onPlayVideo: (youtubeId: string) => void;
  onImageClick?: (src: string, items: GalleryItem[]) => void;
}) {
  const images = items.filter((item): item is Extract<GalleryItem, { kind: "image" }> => item.kind === "image");
  const videos = items.filter(
    (item): item is Extract<GalleryItem, { kind: "youtube" }> => item.kind === "youtube",
  );

  if (images.length === 0 && videos.length === 0) return null;

  const thumbClass =
    "relative w-24 h-16 sm:w-28 sm:h-[4.5rem] rounded-lg overflow-hidden border border-border/60 shrink-0";

  return (
    <div className="mt-3 space-y-2" onClick={(e) => e.stopPropagation()}>
      {images.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {images.map((item, i) => (
            <button
              key={`img-${i}`}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onImageClick?.(item.src, items);
              }}
              className={`${thumbClass} cursor-zoom-in hover:border-primary/40 transition-colors`}
              title="View gallery"
            >
              <img src={item.src} alt="" loading="lazy" className="w-full h-full object-cover" />
            </button>
          ))}
        </div>
      ) : null}
      {videos.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {videos.map((item, i) => (
            <button
              key={`yt-${item.youtubeId}-${i}`}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onPlayVideo(item.youtubeId);
              }}
              className={`${thumbClass} hover:border-primary/40 transition-colors`}
              title="Play video"
            >
              <img src={item.thumbUrl} alt="" loading="lazy" className="w-full h-full object-cover" />
              <div className="absolute inset-0 bg-black/25 flex items-center justify-center">
                <div className="w-8 h-8 rounded-full bg-white/90 flex items-center justify-center shadow-sm">
                  <Youtube className="w-4 h-4 text-red-600" />
                </div>
              </div>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function GalleryLightbox({
  items,
  activeIndex,
  onClose,
  onPrev,
  onNext,
  onSelect,
}: {
  items: GalleryItem[];
  activeIndex: number;
  onClose: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSelect: (index: number) => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") onNext();
      if (e.key === "ArrowLeft") onPrev();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, onNext, onPrev]);

  if (items.length === 0) return null;

  const current = items[activeIndex];

  return (
    <div
      className="fixed inset-0 z-[75] flex flex-col items-center justify-center p-4"
      onClick={onClose}
    >
      <div className="absolute inset-0 bg-black/90 backdrop-blur-sm" />
      <button
        type="button"
        onClick={onClose}
        className="absolute top-4 right-4 z-10 w-10 h-10 rounded-full bg-white/10 text-white flex items-center justify-center hover:bg-white/20 border border-white/15"
        aria-label="Close gallery"
      >
        <X className="w-5 h-5" />
      </button>

      <div
        className="relative w-full max-w-5xl flex-1 flex items-center justify-center min-h-0"
        onClick={(e) => e.stopPropagation()}
      >
        {items.length > 1 ? (
          <button
            type="button"
            onClick={onPrev}
            className="absolute left-0 sm:left-2 z-10 w-10 h-10 rounded-full bg-white/10 text-white flex items-center justify-center hover:bg-white/20 border border-white/15"
            aria-label="Previous image"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
        ) : null}

        {current?.kind === "youtube" ? (
          <div className="w-full aspect-video max-h-[70vh] rounded-xl overflow-hidden bg-black">
            <iframe
              key={`${current.youtubeId}-${activeIndex}`}
              className="w-full h-full"
              src={`https://www.youtube-nocookie.com/embed/${current.youtubeId}?autoplay=1&rel=0&modestbranding=1`}
              title="YouTube video player"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
            />
          </div>
        ) : (
          <img
            key={activeIndex}
            src={current?.kind === "image" ? current.src : ""}
            alt=""
            className="max-w-full max-h-[70vh] object-contain rounded-lg shadow-2xl"
          />
        )}

        {items.length > 1 ? (
          <button
            type="button"
            onClick={onNext}
            className="absolute right-0 sm:right-2 z-10 w-10 h-10 rounded-full bg-white/10 text-white flex items-center justify-center hover:bg-white/20 border border-white/15"
            aria-label="Next image"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        ) : null}
      </div>

      {items.length > 1 ? (
        <div
          className="relative z-10 flex gap-2 mt-4 max-w-full overflow-x-auto pb-2 px-1"
          onClick={(e) => e.stopPropagation()}
        >
          {items.map((it, i) => (
            <button
              key={i}
              type="button"
              onClick={() => onSelect(i)}
              className={`w-16 h-12 sm:w-20 sm:h-14 rounded-lg overflow-hidden border-2 shrink-0 transition-all ${activeIndex === i ? "border-primary opacity-100" : "border-transparent opacity-50 hover:opacity-80"
                }`}
            >
              {it.kind === "youtube" ? (
                <div className="relative w-full h-full">
                  <img src={it.thumbUrl} alt="" loading="lazy" className="w-full h-full object-cover" />
                  <div className="absolute inset-0 bg-black/20 flex items-center justify-center">
                    <Youtube className="w-4 h-4 text-white" />
                  </div>
                </div>
              ) : (
                <img src={it.src} alt="" loading="lazy" className="w-full h-full object-cover" />
              )}
            </button>
          ))}
        </div>
      ) : null}

      <p className="relative z-10 mt-2 text-[0.75rem] text-white/70">
        {activeIndex + 1} / {items.length}
      </p>
    </div>
  );
}

type MentionImgObject = {
  included?: unknown;
  excluded?: unknown;
};

function formatPoolDate(d: string | undefined | null): string {
  if (!d) return "—";
  const parts = d.split("-").map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return d;
  const [y, m, day] = parts;
  return new Date(y, m - 1, day).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function formatPoolTime(t: string | undefined | null): string {
  if (!t) return "—";
  const seg = t.split(":");
  if (seg.length >= 2) return `${seg[0]}:${seg[1]}`;
  return t;
}

type DynamicFieldRow = { key: string; label: string; value: string };
type ApiReviewRow = Record<string, unknown>;
type EventTestimonial = {
  id: number;
  name: string;
  place: string;
  text: string;
  image: string;
};
const MAX_EVENT_IMAGES = 5;

function toAbsoluteImageUrl(apiOrigin: string, raw: unknown): string {
  const value = String(raw ?? "").trim();
  if (!value) return "";
  if (value.startsWith("http://") || value.startsWith("https://")) return value;
  if (value.startsWith("data:")) return value;
  const normalized = value.startsWith("/") ? value : `/${value}`;
  return `${apiOrigin}${normalized}`;
}

function parseEventImages(
  raw: unknown,
  fallbackImage: string,
  apiOrigin: string,
): string[] {
  let value = raw;
  if (typeof value === "string") {
    try {
      value = JSON.parse(value);
    } catch {
      value = [];
    }
  }
  const out: string[] = [];
  if (Array.isArray(value)) {
    for (const item of value) {
      const url = toAbsoluteImageUrl(apiOrigin, item);
      if (!url) continue;
      if (!out.includes(url)) out.push(url);
      if (out.length >= MAX_EVENT_IMAGES) break;
    }
  }
  if (!out.includes(fallbackImage)) out.unshift(fallbackImage);
  return out.slice(0, MAX_EVENT_IMAGES);
}

function parseDynamicInputsForDisplay(raw: unknown): DynamicFieldRow[] {
  if (raw == null) return [];
  let obj: unknown = raw;
  if (typeof raw === "string") {
    try {
      obj = JSON.parse(raw);
    } catch {
      return [];
    }
  }
  if (typeof obj !== "object" || obj === null || Array.isArray(obj)) return [];
  const rows: DynamicFieldRow[] = [];
  for (const [key, value] of Object.entries(obj as Record<string, unknown>)) {
    if (value == null) continue;
    if (typeof value === "object" && !Array.isArray(value)) {
      const row = value as { label?: unknown; value?: unknown };
      if (row.value == null || String(row.value).trim() === "") continue;
      rows.push({
        key: String(key),
        label:
          row.label != null && String(row.label).trim() !== ""
            ? String(row.label)
            : String(key),
        value: String(row.value),
      });
      continue;
    }
    if (String(value).trim() === "") continue;
    rows.push({
      key: String(key),
      label: String(key),
      value: String(value),
    });
  }
  return rows;
}

function normalizeExternalUrl(raw: unknown): string {
  const value = String(raw ?? "").trim();
  if (!value) return "";
  if (value.startsWith("http://") || value.startsWith("https://")) return value;
  return `https://${value}`;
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

function eventBoolFlag(raw: unknown): boolean {
  return raw === true || raw === 1 || raw === "1";
}

function mapApiReviewToUi(row: ApiReviewRow): Review {
  const name = String(row.customer_name ?? row.name ?? "Customer");
  return {
    id: String(row.id ?? ""),
    name,
    avatar: name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .slice(0, 2)
      .toUpperCase(),
    rating: Number(row.rating ?? 0),
    date: formatReviewDateLabel(row.createdAt),
    comment: String(row.comment ?? ""),
  };
}

function mapApiEventToDetail(e: Record<string, unknown>) {
  const apiOrigin = getApiOrigin();
  const rawImage = e.image as string | undefined | null;
  const imageUrl = rawImage
    ? toAbsoluteImageUrl(apiOrigin, rawImage)
    : null;
  const fallback = imageUrl || PLACEHOLDER_IMG;

  const p = e.price;
  const priceNum =
    p != null && p !== "" ? Number(p) : NaN;
  const hasPrice = Number.isFinite(priceNum) && priceNum > 0;
  const price = hasPrice ? priceNum : 0;

  const op = e.originalPrice;
  const originalPrice =
    op != null && op !== "" ? Number(op) : undefined;

  const ratingRaw = e.rating;
  const rating =
    typeof ratingRaw === "number" && !Number.isNaN(ratingRaw)
      ? ratingRaw
      : null;
  const startDate = formatPoolDate(e.event_date as string | undefined);
  const endDateRaw = (e as { event_end_date?: string }).event_end_date;
  const endDate = endDateRaw ? formatPoolDate(endDateRaw) : "";
  const loc = String(e.location ?? "");
  const dbCity = String((e as { city?: unknown }).city ?? "").trim();
  const cityParts = loc.split(",");
  const fallbackCity =
    cityParts.length > 1 ? cityParts[cityParts.length - 1].trim() : loc;
  const city = dbCity || fallbackCity;

  const mentionRaw = (e as { mention_img_object?: unknown }).mention_img_object;
  let mentionObj: MentionImgObject | null = null;
  if (mentionRaw != null && mentionRaw !== "") {
    if (typeof mentionRaw === "string") {
      try {
        mentionObj = JSON.parse(mentionRaw) as MentionImgObject;
      } catch {
        mentionObj = null;
      }
    } else if (typeof mentionRaw === "object") {
      mentionObj = mentionRaw as MentionImgObject;
    }
  }
  const included = Array.isArray(mentionObj?.included)
    ? (mentionObj?.included as unknown[]).map((x) => String(x ?? "").trim()).filter(Boolean)
    : [];
  const excluded = Array.isArray(mentionObj?.excluded)
    ? (mentionObj?.excluded as unknown[]).map((x) => String(x ?? "").trim()).filter(Boolean)
    : [];

  const ticketRows = Array.isArray((e as { tickets?: unknown }).tickets)
    ? ((e as { tickets: unknown[] }).tickets).map((t) => ({
      type: String((t as { type?: unknown }).type ?? ""),
      price: Number((t as { price?: unknown }).price ?? 0),
      capacity: Number((t as { capacity?: unknown }).capacity ?? 0),
    }))
    : [];

  const eventPackages = parseEventPackages((e as { event_packages?: unknown }).event_packages);
  const defaultPackage = eventPackages[0] ?? null;
  const ticketPrices = defaultPackage
    ? resolveTicketPricesFromPackage(defaultPackage, price)
    : resolveTicketPrices(ticketRows, price);
  const displayPrice = defaultPackage
    ? packageDisplayPrice(defaultPackage)
    : ticketPrices.adult > 0
      ? ticketPrices.adult
      : price;
  const displayHasPrice = displayPrice > 0;

  return {
    id: String(e.id ?? ""),
    title: String(e.title ?? ""),
    description: String(e.description ?? ""),
    location: loc,
    city,
    category: String(e.category ?? ""),
    vendorName: String((e as { vendor_name?: unknown }).vendor_name ?? ""),
    vendorUserId: Number((e as { user_id?: unknown }).user_id ?? 0),
    vendorBadgeVerified:
      Number((e as { vendor_badge_verified?: unknown }).vendor_badge_verified ?? 0) ===
      1,
    meetupPoint: String((e as { meetup_point?: string }).meetup_point ?? ""),
    googleMapLink: normalizeExternalUrl(
      (e as { google_map_link?: unknown }).google_map_link,
    ),
    youtubeLink: normalizeExternalUrl(
      (e as { youtube_link?: unknown }).youtube_link,
    ),
    date: startDate,
    endDate: endDate || startDate,
    time: formatPoolTime(e.event_time as string | undefined),
    duration: e.duration != null ? String(e.duration) : "—",
    ageLimit: "All ages",
    image: fallback,
    images: parseEventImages(
      (e as { img_object?: unknown }).img_object,
      fallback,
      apiOrigin,
    ),
    price: displayPrice,
    hasPrice: displayHasPrice,
    ticketPrices,
    ticketRows,
    originalPrice:
      originalPrice != null && Number.isFinite(originalPrice)
        ? originalPrice
        : undefined,
    rating,
    reviewCount: 0,
    inclusions: included,
    exclusions: excluded,
    mentionImgObject: { included, excluded },
    verified: Boolean(e.verified),
    trending: Boolean(e.trending),
    featured: Boolean(e.featured),
    dynamicFields: parseDynamicInputsForDisplay(
      (e as { dynamic_inputs?: unknown }).dynamic_inputs,
    ),
    inquiryForm: eventBoolFlag((e as { inquiry_form?: unknown }).inquiry_form),
    onlineBooking: eventBoolFlag((e as { online_booking?: unknown }).online_booking),
    eventPackages,
    eventHtml: String((e as { event_html?: unknown }).event_html ?? "").trim(),
    venueDetails: parseVenueDetails((e as { venue_details?: unknown }).venue_details, {
      location: loc,
      meetupPoint: String((e as { meetup_point?: string }).meetup_point ?? ""),
      googleMapLink: normalizeExternalUrl(
        (e as { google_map_link?: unknown }).google_map_link,
      ),
    }),
  };
}

// Map inclusion keywords to icons
const inclusionIconMap: Record<string, React.ElementType> = {
  food: UtensilsCrossed, meal: UtensilsCrossed, lunch: UtensilsCrossed, breakfast: UtensilsCrossed, snack: Coffee, chai: Coffee,
  bonfire: Flame, fire: Flame,
  music: Music, entertainment: Music,
  transport: Bus, travel: Bus, "ac transport": Bus,
  photo: Camera, camera: Camera,
  safety: ShieldCheck, gear: ShieldCheck, "first aid": ShieldCheck,
  entry: Ticket, pass: Ticket, session: Ticket, credit: Ticket, game: Ticket,
  tent: Tent, sleeping: Tent, camping: Tent,
  guide: Footprints, trek: Footprints, instructor: Footprints,
};

function getInclusionIcon(item: string): React.ElementType {
  const lower = item.toLowerCase();
  for (const [keyword, icon] of Object.entries(inclusionIconMap)) {
    if (lower.includes(keyword)) return icon;
  }
  return Check;
}

const venueDetailIconRules: Array<{ keywords: string[]; icon: React.ElementType }> = [
  { keywords: ["meetup", "meet up", "meeting point", "map", "directions"], icon: Map },
  { keywords: ["location", "address", "venue", "place"], icon: MapPin },
];

function getVenueDetailIcon(row: VenueDetailRow): React.ElementType {
  const text = `${row.header} ${row.description} ${row.link ?? ""}`.toLowerCase();
  for (const { keywords, icon } of venueDetailIconRules) {
    if (keywords.some((keyword) => text.includes(keyword))) return icon;
  }
  return Check;
}

export function EventDetailPage() {
  const loaderData = useLoaderData() as
    | {
      initialEvent?: Record<string, unknown> | null;
      initialCategories?: Record<string, unknown>[];
    }
    | undefined;
  const { id } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const offerCouponCode = useMemo(() => {
    const fromUrl = searchParams.get("coupon")?.trim();
    return fromUrl ? fromUrl.toUpperCase() : null;
  }, [searchParams]);
  // const event = events.find((e) => e.id === id);
  const [liked, setLiked] = useState(false);
  const [selectedPackageIndex, setSelectedPackageIndex] = useState(0);
  const [expandedPackageIndex, setExpandedPackageIndex] = useState<number | null>(0);
  const [showAllMobilePackages, setShowAllMobilePackages] = useState(false);
  const [activeImg, setActiveImg] = useState(0);
  const [isBannerHovered, setIsBannerHovered] = useState(false);
  const [galleryLightboxOpen, setGalleryLightboxOpen] = useState(false);
  const [lightboxItems, setLightboxItems] = useState<GalleryItem[]>([]);
  const [lightboxIndex, setLightboxIndex] = useState(0);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [packageYoutubeId, setPackageYoutubeId] = useState<string | null>(null);
  const [pendingBookingUrl, setPendingBookingUrl] = useState<string | null>(null);
  const [eventReviews, setEventReviews] = useState<Review[]>([]);
  const [reviewForm, setReviewForm] = useState({ rating: 5, comment: "" });
  const [hoveredRating, setHoveredRating] = useState<number | null>(null);
  const [showReviewForm, setShowReviewForm] = useState(false);
  const [reviewsLoading, setReviewsLoading] = useState(false);
  const [vendorTestimonials, setVendorTestimonials] = useState<EventTestimonial[]>([]);
  const [testimonialsLoading, setTestimonialsLoading] = useState(false);
  const [submittingReview, setSubmittingReview] = useState(false);
  const [creatingPendingBooking, setCreatingPendingBooking] = useState(false);
  const [inquiryFields, setInquiryFields] = useState({
    name: "",
    phone: "",
    email: "",
    bookingDate: "",
    description: "",
  });
  const [submittingInquiry, setSubmittingInquiry] = useState(false);
  const [packageInquiryTarget, setPackageInquiryTarget] =
    useState<EventPackageSnapshot | null>(null);
  const [event, setEvent] = useState<ReturnType<typeof mapApiEventToDetail> | null>(() => {
    const raw = loaderData?.initialEvent;
    return raw ? mapApiEventToDetail(raw) : null;
  });
  const [ticketQty, setTicketQty] = useState<Record<string, number>>(() => {
    const raw = loaderData?.initialEvent;
    if (!raw) return {};
    const parsed = mapApiEventToDetail(raw);
    const pkgs = parsed.eventPackages ?? [];
    const pkg = pkgs[0] ?? null;
    const rows = pkg
      ? normalizeTicketRows(pkg.tickets)
      : normalizeTicketRows(parsed.ticketRows ?? []);
    const next = emptyTicketQtyMap(rows);
    if (rows[0]) next[rows[0].type] = 1;
    return next;
  });
  const [relatedEvents, setRelatedEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(() => !(loaderData?.initialEvent));
  const [appliedOfferCoupon, setAppliedOfferCoupon] = useState<AppliedOfferCoupon | null>(null);
  const [categorySeo, setCategorySeo] = useState<Category | null>(() => {
    const cats = loaderData?.initialCategories;
    const rawEvent = loaderData?.initialEvent;
    if (!rawEvent || !Array.isArray(cats) || cats.length === 0) return null;
    const eventCat = String((rawEvent as { category?: unknown }).category ?? "").trim();
    if (!eventCat) return null;
    const mapped = mapApiCategoriesToUi(
      cats as unknown as Parameters<typeof mapApiCategoriesToUi>[0],
    );
    return mapped.find((c) => eventMatchesCategoryRow(eventCat, c)) ?? null;
  });

  // Keep state in sync with SSR/loader for server and client navigations.
  useEffect(() => {
    const raw = loaderData?.initialEvent;
    if (raw) {
      setEvent(mapApiEventToDetail(raw));
      setLoading(false);
    } else if (loaderData && loaderData.initialEvent === null) {
      setEvent(null);
      setLoading(false);
    }
  }, [loaderData?.initialEvent]);

  useLayoutEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
  }, [id]);

  useEffect(() => {
    if (!id || !offerCouponCode) return;
    sessionStorage.setItem(offerCouponPendingKey(id), offerCouponCode);
  }, [id, offerCouponCode]);

  useEffect(() => {
    if (!id || !offerCouponCode) return;
    try {
      const raw = sessionStorage.getItem(bookingCouponStorageKey(id));
      if (!raw) return;
      const parsed = JSON.parse(raw) as AppliedOfferCoupon;
      if (
        parsed?.code?.toUpperCase() === offerCouponCode &&
        Number(parsed.discountAmount) > 0
      ) {
        setAppliedOfferCoupon(parsed);
      }
    } catch {
      /* ignore */
    }
  }, [id, offerCouponCode]);

  useEffect(() => {
    if (!offerCouponCode || !event?.id) {
      if (!offerCouponCode) setAppliedOfferCoupon(null);
      return;
    }

    const eventPackages = event.eventPackages ?? [];
    const activePackage =
      eventPackages[selectedPackageIndex] ?? eventPackages[0] ?? null;
    const rows = activePackage
      ? normalizeTicketRows(activePackage.tickets)
      : normalizeTicketRows(event.ticketRows ?? []);
    const subtotal = subtotalFromQtyMap(ticketQty, rows);

    if (subtotal <= 0) {
      setAppliedOfferCoupon(null);
      return;
    }

    let cancelled = false;
    void (async () => {
      try {
        const { data } = await API.post("/coupons/validate", {
          code: offerCouponCode,
          subtotal,
        });
        if (cancelled) return;
        const next: AppliedOfferCoupon = {
          code: String(data.code || offerCouponCode).toUpperCase(),
          discountAmount: Number(data.discount_amount) || 0,
          discountType: data.discount_type === "percent" ? "percent" : "fixed",
          discountValue: Number(data.discount_value) || 0,
        };
        setAppliedOfferCoupon(next);
        sessionStorage.setItem(bookingCouponStorageKey(event.id), JSON.stringify(next));
      } catch {
        if (!cancelled) {
          setAppliedOfferCoupon(null);
          sessionStorage.removeItem(bookingCouponStorageKey(event.id));
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [
    offerCouponCode,
    event?.id,
    event?.eventPackages,
    event?.ticketRows,
    ticketQty,
    selectedPackageIndex,
  ]);

  useEffect(() => {
    // If loader already provided event data, skip the initial fetch.
    if (loaderData?.initialEvent) return;
    const fetchEvent = async () => {
      if (!id) {
        setLoading(false);
        return;
      }
      setLoading(true);
      try {
        const res = await API.get(`/event-by-id/${id}`);
        const raw = res.data?.event as Record<string, unknown> | undefined;
        if (!raw) {
          setEvent(null);
          setRelatedEvents([]);
          return;
        }

        setEvent(mapApiEventToDetail(raw));
      } catch (err) {
        console.log("Kuch to error h", err);
        setEvent(null);
        setRelatedEvents([]);
      } finally {
        setLoading(false);
      }
    };

    fetchEvent();
  }, [id, loaderData?.initialEvent]);

  useEffect(() => {
    if (!id || !event?.vendorUserId) {
      setRelatedEvents([]);
      return;
    }
    const currentId = Number(id);
    const vendorUserId = event.vendorUserId;
    let cancelled = false;

    const loadVendorEvents = async () => {
      try {
        const allRes = await API.get("/get-all-events");
        const rows = (allRes.data?.events ?? []) as Record<string, unknown>[];
        const related = rows
          .filter(
            (x) =>
              Number(x.id) !== currentId &&
              Number(x.user_id) === vendorUserId,
          )
          .slice(0, 4)
          .map((x) => mapPoolEventToEvent(x));
        if (!cancelled) setRelatedEvents(related);
      } catch {
        if (!cancelled) setRelatedEvents([]);
      }
    };

    void loadVendorEvents();
    return () => {
      cancelled = true;
    };
  }, [id, event?.vendorUserId]);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    const fetchReviews = async () => {
      setReviewsLoading(true);
      try {
        const res = await API.get(`/event-reviews/${id}`);
        const rows = Array.isArray(res.data?.reviews) ? res.data.reviews : [];
        const mapped = rows.map((row: ApiReviewRow) => mapApiReviewToUi(row));
        if (!cancelled) {
          setEventReviews(mapped);
          setEvent((prev) =>
            prev
              ? {
                ...prev,
                rating:
                  res.data?.averageRating != null
                    ? Number(res.data.averageRating)
                    : prev.rating,
                reviewCount:
                  res.data?.reviewCount != null
                    ? Number(res.data.reviewCount)
                    : mapped.length,
              }
              : prev,
          );
        }
      } catch {
        if (!cancelled) setEventReviews([]);
      } finally {
        if (!cancelled) setReviewsLoading(false);
      }
    };
    fetchReviews();
    return () => {
      cancelled = true;
    };
  }, [id]);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    const fetchTestimonials = async () => {
      setTestimonialsLoading(true);
      try {
        const res = await API.get(`/event-testimonials/${id}`);
        const rows = Array.isArray(res.data?.testimonials) ? res.data.testimonials : [];
        if (!cancelled) {
          setVendorTestimonials(
            rows.map((row: Record<string, unknown>) => ({
              id: Number(row.id ?? 0),
              name: String(row.name ?? ""),
              place: String(row.place ?? ""),
              text: String(row.text ?? ""),
              image: String(row.image ?? ""),
            })),
          );
        }
      } catch {
        if (!cancelled) setVendorTestimonials([]);
      } finally {
        if (!cancelled) setTestimonialsLoading(false);
      }
    };
    void fetchTestimonials();
    return () => {
      cancelled = true;
    };
  }, [id]);

  useEffect(() => {
    if (!event?.category) {
      setCategorySeo(null);
      return;
    }
    let cancelled = false;
    const loadCategorySeo = async () => {
      try {
        const fromLoader = loaderData?.initialCategories;
        if (Array.isArray(fromLoader) && fromLoader.length > 0) {
          const mapped = mapApiCategoriesToUi(
            fromLoader as unknown as Parameters<typeof mapApiCategoriesToUi>[0],
          );
          const row =
            mapped.find((c) => eventMatchesCategoryRow(event.category, c)) ??
            null;
          if (!cancelled) setCategorySeo(row);
          return;
        }
        const res = await API.get("/categories");
        const rows = res.data?.categories;
        if (!Array.isArray(rows) || cancelled) return;
        const mapped = mapApiCategoriesToUi(
          rows as Parameters<typeof mapApiCategoriesToUi>[0],
        );
        const row =
          mapped.find((c) => eventMatchesCategoryRow(event.category, c)) ??
          null;
        if (!cancelled) setCategorySeo(row);
      } catch {
        if (!cancelled) setCategorySeo(null);
      }
    };
    void loadCategorySeo();
    return () => {
      cancelled = true;
    };
  }, [event?.category, event?.id, loaderData?.initialCategories]);

  useEffect(() => {
    setActiveImg(0);
  }, [event?.id]);

  const categoryLabelForSeo = useMemo(() => {
    if (!event) return "";
    return (
      categories.find((c) => c.id === event.category)?.name ??
      (event.category
        ? event.category
          .split("-")
          .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
          .join(" ")
        : "Experience")
    );
  }, [event]);

  const eventPath = useMemo(() => {
    if (!event) return "";
    return buildEventDetailPath({
      id: event.id,
      category: event.category,
      city: event.city,
      title: event.title,
    });
  }, [event]);

  // Keep the visible URL canonical: when a user lands via `/event/:id` or the
  // older `/event/:slug/:id`, replace it with the new title-aware path so the
  // address bar reads `/event/:slug/:title/:id`.
  useEffect(() => {
    if (!event || !eventPath) return;
    if (typeof window === "undefined") return;
    if (window.location.pathname !== eventPath) {
      const desired = `${eventPath}${window.location.search}${window.location.hash}`;
      navigate(desired, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventPath, event?.id]);

  const eventBreadcrumbJsonLd = useMemo(() => {
    if (loading || !event) return null;
    const base = getSeoBaseUrl();
    const categoryPath = buildEventsCategoryPath(event.category, getStoredSelectedCity());
    return buildBreadcrumbJsonLd([
      { name: "Home", url: `${base}/` },
      { name: "Events", url: `${base}/events` },
      { name: categoryLabelForSeo || "Experience", url: `${base}${categoryPath}` },
      { name: event.title, url: `${base}${eventPath || `/event/${encodeURIComponent(event.id)}`}` },
    ]);
  }, [loading, event, categoryLabelForSeo, eventPath]);

  const eventListingStyleSocialMeta = useMemo(() => {
    if (!event) {
      return {
        title: "",
        description: "",
        keywords: null as string | null,
        author: null as string | null,
      };
    }
    const BRAND = "GoGatherHub";
    const rawTitle = String(event.title ?? "").trim() || "Event";
    const seoCity = String(event.city ?? "").trim();
    const title = seoCity
      ? `Best ${rawTitle} in ${seoCity} | ${BRAND}`
      : `Best ${rawTitle} | ${BRAND}`;
    const description = seoCity
      ? `Looking for ${rawTitle} in ${seoCity}. ${BRAND}. Book your ${rawTitle} today.`
      : `Looking for ${rawTitle}? ${BRAND}. Book your ${rawTitle} today.`;
    const keywords =
      categorySeo?.meta_keywords?.trim() ||
      [rawTitle, seoCity, event.location].filter(Boolean).join(", ");
    const author = categorySeo?.meta_author?.trim() || null;
    return { title, description, keywords, author };
  }, [event, categorySeo, categoryLabelForSeo]);

  useEffect(() => {
    setSelectedPackageIndex(0);
    setExpandedPackageIndex(0);
  }, [event?.id]);

  const ticketOptionsKey = useMemo(() => {
    if (!event) return "";
    const pkgs = event.eventPackages ?? [];
    const pkg = pkgs[selectedPackageIndex] ?? pkgs[0] ?? null;
    const rows = pkg
      ? normalizeTicketRows(pkg.tickets)
      : normalizeTicketRows(event.ticketRows ?? []);
    return rows.map((r) => `${r.type}:${r.price}:${r.capacity}`).join("|");
  }, [event, selectedPackageIndex]);

  useEffect(() => {
    if (!event) {
      setTicketQty({});
      return;
    }
    const pkgs = event.eventPackages ?? [];
    const pkg = pkgs[selectedPackageIndex] ?? pkgs[0] ?? null;
    const rows = pkg
      ? normalizeTicketRows(pkg.tickets)
      : normalizeTicketRows(event.ticketRows ?? []);
    const next = emptyTicketQtyMap(rows);
    if (rows[0]) next[rows[0].type] = 1;
    setTicketQty(next);
  }, [event, selectedPackageIndex, ticketOptionsKey]);

  const getLoggedInCustomer = () => {
    try {
      const token = localStorage.getItem("token");
      const raw = localStorage.getItem("user");
      if (!token || !raw) return null;
      const user = JSON.parse(raw) as {
        role?: string;
        id?: number;
        name?: string;
      };
      if (user.role !== "customer") return null;
      return user;
    } catch {
      return null;
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-muted-foreground" style={{ fontWeight: 500 }}>Loading event…</p>
      </div>
    );
  }

  if (!event) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-[1.5rem]" style={{ fontWeight: 700 }}>Event Not Found</h2>
          <Link to="/events" className="text-primary mt-3 inline-block" style={{ fontWeight: 500 }}>Browse all events</Link>
        </div>
      </div>
    );
  }

  const categoryLabel =
    categories.find((c) => c.id === event.category)?.name ??
    (event.category
      ? event.category
        .split("-")
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(" ")
      : "Experience");

  const apiOrigin = getApiOrigin();

  // Show only backend coming images - no fallback or third-party stock photos
  const rawGallery: string[] = [];
  if (event.image) {
    const mainImg = toAbsoluteImageUrl(apiOrigin, event.image);
    if (mainImg) rawGallery.push(mainImg);
  }
  if (Array.isArray(event.images)) {
    for (const img of event.images) {
      const abs = toAbsoluteImageUrl(apiOrigin, img);
      if (abs && !rawGallery.includes(abs)) rawGallery.push(abs);
    }
  }
  if (Array.isArray(event.eventPackages)) {
    for (const pkg of event.eventPackages) {
      if (Array.isArray(pkg.images)) {
        for (const pImg of pkg.images) {
          const abs = packageImageUrl(pImg, apiOrigin);
          if (abs && !rawGallery.includes(abs)) rawGallery.push(abs);
        }
      }
    }
  }

  const galleryImages = rawGallery.length > 0 ? rawGallery : (event.image ? [event.image] : [PLACEHOLDER_IMG]);

  const youtubeId = event.youtubeLink ? getYouTubeId(event.youtubeLink) : null;
  const galleryItems: GalleryItem[] = [
    ...galleryImages
      .filter((s) => String(s ?? "").trim() !== "")
      .map((src) => ({ kind: "image" as const, src })),
    ...(youtubeId
      ? ([
        {
          kind: "youtube" as const,
          youtubeId,
          watchUrl: event.youtubeLink,
          thumbUrl: `https://img.youtube.com/vi/${youtubeId}/hqdefault.jpg`,
        },
      ] satisfies GalleryItem[])
      : []),
  ];

  const eventPackages: EventPackageSnapshot[] = event.eventPackages ?? [];
  const activePackage =
    eventPackages[selectedPackageIndex] ?? eventPackages[0] ?? null;
  const ticketOptions: DynamicTicketOption[] = activePackage
    ? normalizeTicketRows(activePackage.tickets)
    : normalizeTicketRows(event.ticketRows ?? []);
  const activeDisplayPrice = activePackage
    ? packageDisplayPrice(activePackage)
    : event.price;
  const hasPackageMode = eventPackages.length > 0;

  const showInquiry = event.inquiryForm;
  const showBooking =
    event.onlineBooking || (!event.inquiryForm && !event.onlineBooking);
  const inquiryInputClass =
    "w-full px-3 py-2.5 bg-background border border-border/60 rounded-lg text-[0.8125rem] outline-none focus:border-primary/50 transition-colors";

  const totalTickets = totalFromQtyMap(ticketQty);
  const hasPrice = hasPackageMode ? activeDisplayPrice > 0 : event.hasPrice;

  const subtotal = subtotalFromQtyMap(ticketQty, ticketOptions);
  const couponDiscount = appliedOfferCoupon?.discountAmount ?? 0;
  const total = Math.max(0, subtotal - couponDiscount);
  const ticketsPayload: any = ticketsPayloadFromQtyMap(ticketQty, ticketOptions);
  const packageQuery = hasPackageMode ? `package=${selectedPackageIndex}&` : "";
  const couponQuery = offerCouponCode ? `coupon=${encodeURIComponent(offerCouponCode)}&` : "";
  const tqQuery = `tq=${encodeURIComponent(
    JSON.stringify(
      ticketOptions
        .map((row) => ({
          type: row.type,
          qty: Number(ticketQty[row.type]) || 0,
          price: row.price,
        }))
        .filter((row) => row.qty > 0),
    ),
  )}&`;
  const bookingUrl = `/booking/${event.id}?${couponQuery}${packageQuery}${tqQuery}adult=${ticketsPayload.adult}&child=${ticketsPayload.child}&senior=${ticketsPayload.senior}`;
  const dateRangeLabel =
    event.endDate && event.endDate !== event.date
      ? `${event.date} - ${event.endDate}`
      : event.date;

  const displayTitle = useMemo(() => {
    if (!event) return "Event";
    const raw = String(event.title ?? "").trim() || "Event";
    const city = String(event.city ?? "").trim();
    const cleanTitle = raw.replace(/^best\s+/i, "");
    return city ? `Best ${cleanTitle} in ${city}` : raw;
  }, [event]);

  const directionsQuery = useMemo(() => {
    if (!event) return "";
    if (event.googleMapLink) return event.googleMapLink;
    const place = event.location || event.city;
    return place
      ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}`
      : "";
  }, [event]);

  const scrollToBooking = () => {
    const el = document.getElementById("booking-widget");
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const scrollToPackagesSection = () => {
    setShowAllMobilePackages(true);
    const el = document.getElementById("packages-section");
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const scrollToSelectedPackage = () => {
    setShowAllMobilePackages(true);
    setExpandedPackageIndex(selectedPackageIndex);
    const targetId = `package-card-${selectedPackageIndex}`;
    const el = document.getElementById(targetId) || document.getElementById("packages-section");
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  };

  const scrollToPackageIndex = (index: number) => {
    setSelectedPackageIndex(index);
    setExpandedPackageIndex(index);
    setShowAllMobilePackages(true);
    setTimeout(() => {
      const el =
        document.getElementById(`package-card-${index}`) ||
        document.getElementById("packages-section");
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    }, 60);
  };

  const updateTicket = (type: string, delta: number) => {
    const option = ticketOptions.find((row) => row.type === type);
    const maxQty =
      option && option.capacity > 0 ? Math.min(option.capacity, 99) : 99;
    setTicketQty((prev) => ({
      ...prev,
      [type]: Math.max(0, Math.min(maxQty, (Number(prev[type]) || 0) + delta)),
    }));
  };

  // Auto-advance banner slider when multiple items exist and user is not hovering
  useEffect(() => {
    if (galleryItems.length <= 1 || isBannerHovered) return;
    const timer = setInterval(() => {
      setActiveImg((p) => (p + 1) % galleryItems.length);
    }, 4500);
    return () => clearInterval(timer);
  }, [galleryItems.length, isBannerHovered]);

  const nextImg = (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setActiveImg((p) => (p + 1) % galleryItems.length);
  };
  const prevImg = (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setActiveImg((p) => (p - 1 + galleryItems.length) % galleryItems.length);
  };

  const nextLightboxImg = () =>
    setLightboxIndex((p) => (p + 1) % Math.max(lightboxItems.length, 1));
  const prevLightboxImg = () =>
    setLightboxIndex(
      (p) => (p - 1 + Math.max(lightboxItems.length, 1)) % Math.max(lightboxItems.length, 1),
    );

  const openGalleryLightbox = (items: GalleryItem[], startIndex = 0) => {
    if (items.length === 0) return;
    setLightboxItems(items);
    setLightboxIndex(Math.min(Math.max(startIndex, 0), items.length - 1));
    setGalleryLightboxOpen(true);
  };

  const openGalleryLightboxFromPackageImage = (src: string, packageItems: GalleryItem[]) => {
    const items = packageItems.filter(
      (it): it is Extract<GalleryItem, { kind: "image" }> => it.kind === "image",
    );
    const matchedIndex = items.findIndex((it) => it.src === src);
    openGalleryLightbox(items, matchedIndex >= 0 ? matchedIndex : 0);
  };

  const handleShare = async () => {
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title: event.title, text: event.description, url });
      } catch { /* cancelled */ }
    } else {
      try {
        const textArea = document.createElement("textarea");
        textArea.value = url;
        textArea.style.position = "fixed";
        textArea.style.left = "-9999px";
        document.body.appendChild(textArea);
        textArea.select();
        document.execCommand("copy");
        document.body.removeChild(textArea);
        toast.success("Link copied to clipboard!");
      } catch {
        toast.error("Unable to copy link");
      }
    }
  };

  const handleSubmitReview = async () => {
    const customer = getLoggedInCustomer();
    if (!customer) {
      navigate("/login/customer", {
        state: {
          message: "Please login as customer to submit a review.",
          redirectTo: window.location.pathname,
        },
      });
      return;
    }
    if (!reviewForm.comment.trim()) {
      toast.error("Please write your review comment");
      return;
    }
    if (!event) return;

    setSubmittingReview(true);
    try {
      const submitRes = await API.post("/event-reviews", {
        eventId: Number(event.id),
        rating: reviewForm.rating,
        comment: reviewForm.comment.trim(),
      });

      const reviewRaw = submitRes.data?.review as ApiReviewRow | undefined;
      if (reviewRaw) {
        const mapped = mapApiReviewToUi(reviewRaw);
        setEventReviews((prev) => [mapped, ...prev.filter((r) => r.id !== mapped.id)]);
      }
      setEvent((prev) =>
        prev
          ? {
            ...prev,
            rating:
              submitRes.data?.averageRating != null
                ? Number(submitRes.data.averageRating)
                : prev.rating,
            reviewCount:
              submitRes.data?.reviewCount != null
                ? Number(submitRes.data.reviewCount)
                : prev.reviewCount,
          }
          : prev,
      );
      setReviewForm({ rating: 5, comment: "" });
      setShowReviewForm(false);
      toast.success("Review submitted successfully!");
    } catch (err: unknown) {
      const ax = err as { response?: { data?: { message?: string } } };
      toast.error(ax.response?.data?.message || "Could not submit review");
    } finally {
      setSubmittingReview(false);
    }
  };

  const submitInquiry = async (
    inquiryType: "event" | "package",
    packageName?: string,
  ) => {
    if (submittingInquiry || !event) return;
    const name = inquiryFields.name.trim();
    const phone = inquiryFields.phone.trim();
    const email = inquiryFields.email.trim();
    const bookingDate = inquiryFields.bookingDate.trim();
    const description = inquiryFields.description.trim();
    if (!name || !phone || !email || !bookingDate || !description) {
      toast.error("Please fill name, phone, email, booking date and description");
      return;
    }
    try {
      setSubmittingInquiry(true);
      await API.post(`/event-inquiries/${event.id}`, {
        name,
        phone,
        email,
        bookingDate,
        booking_date: bookingDate,
        description,
        inquiryType,
        inquiry_type: inquiryType,
        ...(inquiryType === "package" && packageName
          ? { packageName, package_name: packageName }
          : {}),
      });
      toast.success("Inquiry submitted successfully");
      setInquiryFields({
        name: "",
        phone: "",
        email: "",
        bookingDate: "",
        description: "",
      });
      setPackageInquiryTarget(null);
    } catch (err: unknown) {
      const ax = err as { response?: { data?: { message?: string } } };
      toast.error(ax.response?.data?.message || "Could not submit inquiry");
    } finally {
      setSubmittingInquiry(false);
    }
  };

  const handleSubmitInquiry = async (e: FormEvent) => {
    e.preventDefault();
    await submitInquiry("event");
  };

  const handleSubmitPackageInquiry = async (e: FormEvent) => {
    e.preventDefault();
    if (!packageInquiryTarget) return;
    await submitInquiry("package", packageInquiryTarget.name);
  };

  const handleBookNow = async () => {
    if (!showBooking || totalTickets === 0 || creatingPendingBooking) return;
    const token = localStorage.getItem("token");
    const storedUser = localStorage.getItem("user");
    let role: string | undefined;
    let parsedUser: {
      role?: string;
      name?: string;
      email?: string;
      phone?: string;
    } | null = null;
    try {
      parsedUser = storedUser ? JSON.parse(storedUser) : null;
      role = parsedUser?.role;
    } catch {
      role = undefined;
      parsedUser = null;
    }

    if (!token || role !== "customer") {
      setPendingBookingUrl(bookingUrl);
      setAuthModalOpen(true);
      return;
    }

    try {
      setCreatingPendingBooking(true);
      const pendingRes = await API.post("/create-pending-booking", {
        eventId: Number(event.id),
        tickets: ticketsPayload,
        totalAmount: total,
        userDetails: {
          name: parsedUser?.name || "",
          email: parsedUser?.email || "",
          phone: parsedUser?.phone || "",
        },
      });
      const pendingId = String(pendingRes.data?.pending_id ?? "").trim();
      const nextUrl = pendingId
        ? `${bookingUrl}&pending=${encodeURIComponent(pendingId)}`
        : bookingUrl;
      navigate(nextUrl);
    } catch (err: unknown) {
      const ax = err as { response?: { data?: { message?: string } } };
      toast.error(ax.response?.data?.message || "Could not create pending booking");
    } finally {
      setCreatingPendingBooking(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      {eventBreadcrumbJsonLd ? (
        <JsonLdScript id="schema-breadcrumb-event" schema={eventBreadcrumbJsonLd} />
      ) : null}
      <PreloadImages urls={[galleryImages[0]]} />
      <SocialMetaHelmet
        title={eventListingStyleSocialMeta.title}
        description={eventListingStyleSocialMeta.description}
        path={eventPath || `/event/${encodeURIComponent(event.id)}`}
        canonicalPath={eventPath || `/event/${encodeURIComponent(event.id)}`}
        image={galleryImages[0]}
        keywords={eventListingStyleSocialMeta.keywords}
        author={eventListingStyleSocialMeta.author}
        ogType="webpage"
        twitterImageAlt=""
        duplicateOgAfterTwitterCard
      />
      {/* Auth Modal */}
      <AuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onSuccess={() => {
          if (pendingBookingUrl) {
            navigate(pendingBookingUrl);
            setPendingBookingUrl(null);
          }
        }}
      />

      {packageYoutubeId ? (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center p-4"
          onClick={() => setPackageYoutubeId(null)}
        >
          <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" />
          <div
            className="relative w-full max-w-3xl aspect-video rounded-xl overflow-hidden bg-black shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setPackageYoutubeId(null)}
              className="absolute top-3 right-3 z-10 w-9 h-9 rounded-full bg-black/60 text-white flex items-center justify-center hover:bg-black/80"
              aria-label="Close video"
            >
              <X className="w-4 h-4" />
            </button>
            <iframe
              key={packageYoutubeId}
              className="w-full h-full"
              src={`https://www.youtube-nocookie.com/embed/${packageYoutubeId}?autoplay=1&rel=0&modestbranding=1`}
              title="Package video"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
            />
          </div>
        </div>
      ) : null}

      {galleryLightboxOpen ? (
        <GalleryLightbox
          items={lightboxItems}
          activeIndex={lightboxIndex}
          onClose={() => setGalleryLightboxOpen(false)}
          onPrev={prevLightboxImg}
          onNext={nextLightboxImg}
          onSelect={setLightboxIndex}
        />
      ) : null}

      {packageInquiryTarget ? (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center p-4"
          onClick={() => setPackageInquiryTarget(null)}
        >
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
          <div
            className="relative w-full max-w-md bg-background rounded-xl border border-border/60 shadow-2xl p-6 max-h-[92vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 mb-4">
              <div>
                <h3 className="text-[1rem] text-foreground" style={{ fontWeight: 700 }}>
                  Package inquiry
                </h3>
                <p className="text-[0.75rem] text-muted-foreground mt-1">
                  {packageInquiryTarget.name}
                  {event.vendorName ? ` · ${event.vendorName}` : ""}
                </p>
                <p className="text-[0.6875rem] text-primary mt-0.5" style={{ fontWeight: 600 }}>
                  Event: {event.title}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPackageInquiryTarget(null)}
                className="w-8 h-8 rounded-lg flex items-center justify-center text-muted-foreground hover:bg-secondary"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSubmitPackageInquiry} className="space-y-3">
              <input
                type="text"
                required
                value={inquiryFields.name}
                onChange={(e) =>
                  setInquiryFields((prev) => ({ ...prev, name: e.target.value }))
                }
                placeholder="Name"
                className={inquiryInputClass}
              />
              <input
                type="tel"
                required
                value={inquiryFields.phone}
                onChange={(e) =>
                  setInquiryFields((prev) => ({ ...prev, phone: e.target.value }))
                }
                placeholder="Phone"
                className={inquiryInputClass}
              />
              <input
                type="email"
                required
                value={inquiryFields.email}
                onChange={(e) =>
                  setInquiryFields((prev) => ({ ...prev, email: e.target.value }))
                }
                placeholder="Email"
                className={inquiryInputClass}
              />
              <input
                type="date"
                required
                value={inquiryFields.bookingDate}
                min={new Date().toISOString().slice(0, 10)}
                onChange={(e) =>
                  setInquiryFields((prev) => ({
                    ...prev,
                    bookingDate: e.target.value,
                  }))
                }
                className={`${inquiryInputClass} w-full`}
                title="Booking date"
              />
              <textarea
                required
                rows={4}
                value={inquiryFields.description}
                onChange={(e) =>
                  setInquiryFields((prev) => ({
                    ...prev,
                    description: e.target.value,
                  }))
                }
                placeholder="Your question about this package..."
                className={`${inquiryInputClass} resize-none`}
              />
              <button
                type="submit"
                disabled={submittingInquiry}
                className="w-full py-3 rounded-lg bg-primary text-white text-[0.8125rem] hover:bg-primary/90 disabled:opacity-60"
                style={{ fontWeight: 700 }}
              >
                {submittingInquiry ? "Submitting..." : "Submit inquiry"}
              </button>
            </form>
          </div>
        </div>
      ) : null}

      {/* Top bar with Breadcrumbs & Actions */}
      <div className="bg-card/90 backdrop-blur-xl border-b border-border/70 sticky top-[4.25rem] z-30 transition-all">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary/80 text-xs font-semibold transition-all shrink-0 active:scale-95"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Back</span>
            </button>
            <div className="hidden sm:flex items-center gap-2 text-xs text-muted-foreground min-w-0">
              <span className="text-border">/</span>
              <Link to="/events" className="hover:text-primary transition-colors shrink-0">
                Events
              </Link>
              {event.category ? (
                <>
                  <span className="text-border">/</span>
                  <Link
                    to={`/events/${encodeURIComponent(event.category)}`}
                    className="hover:text-primary transition-colors shrink-0 max-w-[120px] truncate"
                  >
                    {categoryLabel}
                  </Link>
                </>
              ) : null}
              <span className="text-border">/</span>
              <span className="text-foreground font-medium truncate max-w-[180px] md:max-w-xs">
                {event.title}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleShare}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-border/70 bg-card hover:bg-secondary text-muted-foreground hover:text-foreground text-xs font-medium transition-all shadow-xs active:scale-95"
              title="Share event"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Share</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setLiked(!liked);
                toast.success(liked ? "Removed from wishlist" : "Added to wishlist");
              }}
              className={`p-2 rounded-xl border transition-all shadow-xs active:scale-95 ${liked
                ? "bg-rose-500/10 border-rose-500/30 text-rose-500"
                : "bg-card border-border/70 text-muted-foreground hover:text-foreground hover:bg-secondary"
                }`}
              title={liked ? "Remove from wishlist" : "Save to wishlist"}
            >
              <Heart
                className={`w-4 h-4 transition-transform ${liked ? "fill-rose-500 text-rose-500 scale-110" : ""
                  }`}
              />
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 pb-28 lg:pb-12">
        <div className="flex flex-col lg:flex-row gap-8 lg:gap-10">
          {/* Left Content */}
          <div className="flex-1 min-w-0">


            {/* 2. Media Gallery & Banner Slider */}
            <div
              className="mb-8"
              onMouseEnter={() => setIsBannerHovered(true)}
              onMouseLeave={() => setIsBannerHovered(false)}
            >
              <div className="relative rounded-2xl overflow-hidden group shadow-md border border-border/60 bg-muted select-none">
                {galleryItems[activeImg]?.kind === "youtube" ? (
                  <div className="w-full h-64 sm:h-80 md:h-96 lg:h-[28rem] bg-black">
                    <iframe
                      key={`${galleryItems[activeImg].youtubeId}-${activeImg}`}
                      className="w-full h-full"
                      src={`https://www.youtube-nocookie.com/embed/${galleryItems[activeImg].youtubeId}?autoplay=1&rel=0&modestbranding=1`}
                      title="YouTube video player"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                      allowFullScreen
                    />
                  </div>
                ) : (
                  <div
                    onClick={() =>
                      galleryItems[activeImg]?.kind === "image" &&
                      openGalleryLightbox(galleryItems, activeImg)
                    }
                    className="cursor-zoom-in relative overflow-hidden"
                  >
                    <AnimatePresence mode="wait">
                      <motion.img
                        key={activeImg}
                        initial={{ opacity: 0.8 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0.8 }}
                        transition={{ duration: 0.35, ease: "easeOut" }}
                        src={
                          galleryItems[activeImg]?.kind === "image"
                            ? galleryItems[activeImg].src
                            : galleryImages[0]
                        }
                        alt={event.title}
                        loading="eager"
                        decoding="async"
                        fetchPriority="high"
                        className="w-full h-64 sm:h-80 md:h-96 lg:h-[28rem] object-cover group-hover:scale-[1.02] transition-transform duration-700 ease-out"
                      />
                    </AnimatePresence>
                  </div>
                )}
                <div className="absolute inset-0 pointer-events-none bg-gradient-to-t from-black/50 via-transparent to-black/10" />

                {/* Left/Right navigation arrows */}
                {galleryItems.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={prevImg}
                      aria-label="Previous image"
                      className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 bg-black/50 hover:bg-black/80 backdrop-blur-md rounded-full flex items-center justify-center text-white transition-all opacity-80 sm:opacity-0 group-hover:opacity-100 border border-white/20 hover:scale-110 active:scale-95 shadow-lg z-10 cursor-pointer"
                    >
                      <ChevronLeft className="w-5 h-5" />
                    </button>
                    <button
                      type="button"
                      onClick={nextImg}
                      aria-label="Next image"
                      className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 bg-black/50 hover:bg-black/80 backdrop-blur-md rounded-full flex items-center justify-center text-white transition-all opacity-80 sm:opacity-0 group-hover:opacity-100 border border-white/20 hover:scale-110 active:scale-95 shadow-lg z-10 cursor-pointer"
                    >
                      <ChevronRight className="w-5 h-5" />
                    </button>
                  </>
                )}

                {/* Bottom Center Indicator Dots */}
                {galleryItems.length > 1 && (
                  <div
                    className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/50 backdrop-blur-md border border-white/10 shadow-md z-10"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {galleryItems.map((_, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setActiveImg(i);
                        }}
                        aria-label={`Go to slide ${i + 1}`}
                        className={`rounded-full transition-all duration-300 cursor-pointer ${activeImg === i
                          ? "w-6 h-2 bg-primary shadow-xs"
                          : "w-2 h-2 bg-white/50 hover:bg-white"
                          }`}
                      />
                    ))}
                  </div>
                )}

                {/* View All Photos Button */}
                {galleryItems.length > 0 && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      openGalleryLightbox(galleryItems, activeImg);
                    }}
                    className="absolute bottom-4 right-4 z-10 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-black/60 hover:bg-black/85 backdrop-blur-md text-white text-xs font-bold border border-white/20 transition-all shadow-md hover:scale-105 active:scale-95 cursor-pointer"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <span>
                      {galleryItems.length > 1
                        ? `${activeImg + 1} / ${galleryItems.length} Photos`
                        : "1 Photo"}
                    </span>
                  </button>
                )}
              </div>

              {/* Thumbnails row below banner */}
              {galleryItems.length > 0 && (
                <div className="flex gap-2.5 sm:gap-3 mt-3.5 overflow-x-auto pb-1.5 pt-0.5 scrollbar-thin">
                  {galleryItems.map((it, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setActiveImg(i)}
                      aria-label={`Select photo ${i + 1}`}
                      className={`relative w-20 h-14 sm:w-24 sm:h-16 rounded-xl overflow-hidden border-2 transition-all duration-200 shrink-0 cursor-pointer ${activeImg === i
                        ? "border-primary ring-2 ring-primary/40 shadow-sm scale-105 opacity-100 z-1"
                        : "border-border/60 opacity-60 hover:opacity-100 hover:scale-102"
                        }`}
                    >
                      {it.kind === "youtube" ? (
                        <div className="relative w-full h-full">
                          <img
                            src={it.thumbUrl}
                            alt=""
                            loading="lazy"
                            className="w-full h-full object-cover"
                          />
                          <div className="absolute inset-0 bg-black/30 flex items-center justify-center">
                            <div className="w-6 h-6 rounded-full bg-white/90 flex items-center justify-center shadow-xs">
                              <Youtube className="w-3.5 h-3.5 text-red-600" />
                            </div>
                          </div>
                        </div>
                      ) : (
                        <img
                          src={it.src}
                          alt={`Thumbnail ${i + 1}`}
                          loading="lazy"
                          className="w-full h-full object-cover"
                        />
                      )}
                      {activeImg === i && (
                        <div className="absolute inset-x-0 bottom-0 h-1 bg-primary" />
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>
            {/* 1. Header (Identity, Badges, Title, Vendor, Rating, Location) */}
            <div className="mb-6">
              {/* Badges row */}
              <div className="flex flex-wrap items-center gap-2 mb-3">
                {event.category && (
                  <Link
                    to={`/events/${encodeURIComponent(event.category)}`}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-primary/10 text-primary border border-primary/20 hover:bg-primary/15 transition-all shadow-2xs"
                  >
                    <Sparkles className="w-3 h-3" />
                    <span>{categoryLabel}</span>
                  </Link>
                )}
                {event.verified && (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold bg-emerald-500/10 text-emerald-600 border border-emerald-500/20 px-2.5 py-1 rounded-full">
                    <BadgeCheck className="w-3.5 h-3.5" />
                    <span>Verified Event</span>
                  </span>
                )}
                {event.city && (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground bg-secondary/80 px-2.5 py-1 rounded-full border border-border/50">
                    <MapPin className="w-3 h-3 text-primary" />
                    <span>{event.city}</span>
                  </span>
                )}
              </div>

              {/* Title */}
              <h1 className="text-lg sm:text-xl lg:text-2xl font-extrabold tracking-tight text-foreground leading-tight sm:leading-snug mb-3">
                {displayTitle}
              </h1>

              {/* Meta information row */}
              <div className="flex flex-wrap items-center gap-3 sm:gap-4 text-xs sm:text-[0.8125rem] text-muted-foreground">
                {/* Rating */}
                <div className="inline-flex items-center gap-1.5 bg-amber-500/10 border border-amber-500/20 px-2.5 py-1 rounded-lg text-amber-700 dark:text-amber-400 font-bold">
                  <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                  <span>{event.rating != null ? event.rating.toFixed(1) : "4.9"}</span>
                  <span className="text-muted-foreground font-normal">
                    ({(event.reviewCount || 0).toLocaleString()} reviews)
                  </span>
                </div>

                {/* Location */}
                <div className="flex items-center gap-1.5 text-foreground/80">
                  <MapPin className="w-4 h-4 text-primary shrink-0" />
                  <span className="truncate max-w-xs sm:max-w-md">{event.location}</span>
                </div>

                {/* Vendor name */}
                {event.vendorName && (
                  <div className="flex items-center gap-1.5 font-medium text-foreground">
                    <span className="text-muted-foreground font-normal">Hosted by</span>
                    <span className="font-bold">{event.vendorName}</span>
                    {event.vendorBadgeVerified ? (
                      <CheckCircle2
                        className="w-3.5 h-3.5 text-emerald-600 shrink-0"
                      // title="Verified vendor"
                      />
                    ) : null}
                  </div>
                )}
              </div>
            </div>

            {/* Mobile View: Quick "Show More Packages" Jump Button */}
            {hasPackageMode && eventPackages.length > 0 && (
              <div className="lg:hidden mb-6">
                <button
                  type="button"
                  onClick={scrollToPackagesSection}
                  className="w-full flex items-center justify-between p-3.5 rounded-2xl bg-gradient-to-r from-primary/10 via-primary/5 to-transparent border border-primary/20 hover:border-primary/40 text-foreground transition-all active:scale-[0.99] shadow-xs cursor-pointer group/mobpkg"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-primary text-white flex items-center justify-center shrink-0 shadow-xs group-hover/mobpkg:scale-105 transition-transform">
                      <Tag className="w-4 h-4" />
                    </div>
                    <div className="text-left min-w-0">
                      <p className="text-xs font-bold text-foreground">
                        {eventPackages.length} Packages Available
                      </p>
                      <p className="text-[0.6875rem] text-muted-foreground truncate">
                        Starting from ₹{Math.min(...eventPackages.map((p) => packageDisplayPrice(p))).toLocaleString()}
                      </p>
                    </div>
                  </div>
                  <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-primary text-white text-xs font-bold shadow-xs shrink-0 group-hover/mobpkg:bg-primary/90 transition-colors">
                    <span>Show More Packages</span>
                    <ChevronDown className="w-3.5 h-3.5 group-hover/mobpkg:translate-y-0.5 transition-transform" />
                  </div>
                </button>
              </div>
            )}

            {/* 4. Packages ("Choose a Package") */}
            {hasPackageMode && (
              <div className="mb-10" id="packages-section">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h2 className="text-lg sm:text-xl font-bold text-foreground">
                      Choose a Package
                    </h2>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Select your preferred experience option to view ticket pricing
                    </p>
                  </div>
                  <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-primary/10 text-primary border border-primary/20">
                    {eventPackages.length} {eventPackages.length === 1 ? "Option" : "Options"}
                  </span>
                </div>

                <div className="space-y-3">
                  {eventPackages.map((pkg, index) => {
                    const isSelected = selectedPackageIndex === index;
                    const isExpanded = expandedPackageIndex === index;
                    const mediaItems = buildPackageMediaItems(pkg, apiOrigin);

                    const toggleAccordion = () => {
                      setSelectedPackageIndex(index);
                      setExpandedPackageIndex(isExpanded ? null : index);
                    };

                    const isHiddenOnMobile =
                      !showAllMobilePackages &&
                      eventPackages.length > 2 &&
                      index >= 2 &&
                      index !== selectedPackageIndex;

                    return (
                      <div
                        key={`${pkg.source_package_id ?? pkg.name}-${index}`}
                        id={`package-card-${index}`}
                        className={`${isHiddenOnMobile ? "hidden sm:block " : ""}rounded-2xl border transition-all duration-300 overflow-hidden bg-card ${isSelected
                          ? "border-primary/80 shadow-md shadow-primary/5 ring-1 ring-primary/20"
                          : "border-border/70 hover:border-primary/40 hover:shadow-xs"
                          }`}
                      >
                        {/* Accordion Header: ONLY heading and price */}
                        <button
                          type="button"
                          onClick={toggleAccordion}
                          aria-expanded={isExpanded}
                          className={`w-full flex items-center justify-between gap-4 p-4 sm:p-5 text-left transition-colors cursor-pointer select-none ${isSelected
                            ? "bg-primary/[0.04]"
                            : "hover:bg-secondary/40"
                            }`}
                        >
                          {/* Heading with radio indicator */}
                          <div className="flex items-center gap-3.5 min-w-0 flex-1">
                            <div
                              className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 transition-all ${isSelected
                                ? "border-primary bg-primary text-white"
                                : "border-muted-foreground/30 hover:border-primary/50"
                                }`}
                            >
                              {isSelected ? <Check className="w-3 h-3 stroke-[3]" /> : null}
                            </div>
                            <h3 className="text-base sm:text-lg font-bold text-foreground truncate">
                              {pkg.name}
                            </h3>
                          </div>

                          {/* Price + Chevron */}
                          <div className="flex items-center gap-3.5 shrink-0">
                            <span className="text-base sm:text-lg font-extrabold text-foreground">
                              ₹{packageDisplayPrice(pkg).toLocaleString()}
                            </span>
                            <div
                              className={`w-8 h-8 rounded-full flex items-center justify-center bg-secondary/60 text-muted-foreground transition-all duration-300 ${isExpanded ? "rotate-180 bg-primary/10 text-primary" : ""
                                }`}
                            >
                              <ChevronDown className="w-4 h-4" />
                            </div>
                          </div>
                        </button>

                        {/* Accordion Body */}
                        <AnimatePresence initial={false}>
                          {isExpanded && (
                            <motion.div
                              key="content"
                              initial={{ height: 0, opacity: 0 }}
                              animate={{ height: "auto", opacity: 1 }}
                              exit={{ height: 0, opacity: 0 }}
                              transition={{ duration: 0.25, ease: "easeInOut" }}
                              className="overflow-hidden"
                            >
                              <div className="px-5 pb-5 pt-2 border-t border-border/40 space-y-4">
                                {/* Category tag & status */}
                                <div className="flex flex-wrap items-center gap-2 pt-1">
                                  {pkg.category ? (
                                    <span className="text-[0.6875rem] font-bold text-primary uppercase tracking-wider bg-primary/10 px-2.5 py-0.5 rounded-md">
                                      {pkg.category}
                                    </span>
                                  ) : null}
                                  {isSelected ? (
                                    <span className="text-[0.6875rem] font-bold text-emerald-600 bg-emerald-500/10 px-2 py-0.5 rounded-md border border-emerald-500/20">
                                      Active Selection
                                    </span>
                                  ) : null}
                                </div>

                                {/* Package Description */}
                                {pkg.description ? (
                                  <div
                                    className="package-description-preview text-xs sm:text-[0.8125rem] text-muted-foreground leading-relaxed [&_p]:my-1 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_strong]:font-semibold [&_b]:font-semibold [&_a]:text-primary [&_a]:underline [&_img]:max-w-full [&_img]:h-auto [&_img]:rounded-lg"
                                    dangerouslySetInnerHTML={{ __html: pkg.description }}
                                  />
                                ) : null}

                                {/* Ticket Tier Badges */}
                                <div className="flex flex-wrap gap-2">
                                  {normalizeTicketRows(pkg.tickets).map((ticket) => (
                                    <span
                                      key={ticket.type}
                                      className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-secondary/60 border border-border/60 text-xs hover:border-primary/30 transition-colors"
                                    >
                                      <span className="text-muted-foreground font-medium">
                                        {ticket.label}
                                      </span>
                                      <span className="text-foreground font-bold">
                                        ₹{ticket.price.toLocaleString()}
                                      </span>
                                    </span>
                                  ))}
                                </div>

                                {/* Media Strip */}
                                <PackageMediaStrip
                                  items={mediaItems}
                                  onPlayVideo={setPackageYoutubeId}
                                  onImageClick={openGalleryLightboxFromPackageImage}
                                />

                                {/* Inclusions & Exclusions */}
                                {pkg.inclusions.length > 0 || pkg.exclusions.length > 0 ? (
                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-2">
                                    {pkg.inclusions.length > 0 ? (
                                      <div className="bg-emerald-500/5 border border-emerald-500/15 p-3 rounded-xl">
                                        <p className="text-emerald-700 dark:text-emerald-400 font-bold mb-1.5 flex items-center gap-1.5">
                                          <Check className="w-3.5 h-3.5" /> Included
                                        </p>
                                        <ul className="space-y-1 text-muted-foreground">
                                          {pkg.inclusions.slice(0, 4).map((item) => (
                                            <li key={item}>• {item}</li>
                                          ))}
                                        </ul>
                                      </div>
                                    ) : null}
                                    {pkg.exclusions.length > 0 ? (
                                      <div className="bg-rose-500/5 border border-rose-500/15 p-3 rounded-xl">
                                        <p className="text-rose-600 dark:text-rose-400 font-bold mb-1.5 flex items-center gap-1.5">
                                          <X className="w-3.5 h-3.5" /> Not included
                                        </p>
                                        <ul className="space-y-1 text-muted-foreground">
                                          {pkg.exclusions.slice(0, 4).map((item) => (
                                            <li key={item}>• {item}</li>
                                          ))}
                                        </ul>
                                      </div>
                                    ) : null}
                                  </div>
                                ) : null}

                                {/* Bottom Action Footer */}
                                {/* <div className="flex items-center justify-between pt-3 border-t border-border/40"> */}
                                {/* <span className="text-xs text-primary font-semibold">
                                    {isSelected ? "✓ Active for sidebar booking" : "Selected for booking"}
                                  </span> */}
                                {/* <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setPackageInquiryTarget(pkg);
                                    }}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-primary/20 bg-primary/5 hover:bg-primary hover:text-white text-primary text-xs font-semibold transition-all duration-200 active:scale-95"
                                  >
                                    <Mail className="w-3.5 h-3.5" />
                                    <span>Inquiry</span>
                                  </button> */}
                                {/* </div> */}
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    );
                  })}
                </div>

                {/* Mobile view "Show More Packages" button inside packages section */}
                {eventPackages.length > 2 && (
                  <div className="sm:hidden pt-2">
                    {!showAllMobilePackages ? (
                      <button
                        type="button"
                        onClick={() => {
                          setShowAllMobilePackages(true);
                          setTimeout(() => {
                            const el =
                              document.getElementById("package-card-2") ||
                              document.getElementById("packages-section");
                            if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
                          }, 80);
                        }}
                        className="w-full py-3.5 px-4 rounded-xl bg-primary/10 hover:bg-primary/15 text-primary border border-primary/25 text-xs font-bold flex items-center justify-center gap-2 transition-all active:scale-98 shadow-xs cursor-pointer group"
                      >
                        <Tag className="w-3.5 h-3.5" />
                        <span>Show More Packages ({eventPackages.length - 2} more)</span>
                        <ChevronDown className="w-4 h-4 group-hover:translate-y-0.5 transition-transform" />
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setShowAllMobilePackages(false);
                          const el = document.getElementById("packages-section");
                          if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
                        }}
                        className="w-full py-2.5 px-4 rounded-xl bg-secondary text-muted-foreground hover:text-foreground text-xs font-medium flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                      >
                        <span>Show Less Packages</span>
                        <ChevronUp className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
            {/* 3. Key Highlights Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4 mb-10">
              {[
                { icon: Calendar, label: "Date", value: dateRangeLabel },
                {
                  icon: Clock,
                  label: "Timing",
                  value: event.time && event.time !== "—" ? event.time : "Evening",
                },
                { icon: Clock, label: "Duration", value: event.duration || "4-5 hours" },
                { icon: Users, label: "Age Limit", value: event.ageLimit || "All ages" },
              ].map(({ icon: Icon, label, value }) => (
                <div
                  key={label}
                  className="bg-card rounded-2xl border border-border/70 p-4 hover:border-primary/40 hover:shadow-sm hover:-translate-y-0.5 transition-all duration-200 group/stat"
                >
                  <div className="w-8 h-8 rounded-xl bg-primary/10 text-primary flex items-center justify-center mb-2.5 group-hover/stat:scale-110 group-hover/stat:bg-primary group-hover/stat:text-white transition-all">
                    <Icon className="w-4 h-4" />
                  </div>
                  <p className="text-[0.6875rem] text-muted-foreground uppercase tracking-wider font-semibold">
                    {label}
                  </p>
                  <p className="text-xs sm:text-sm text-foreground mt-0.5 font-bold truncate">
                    {value}
                  </p>
                </div>
              ))}
            </div>

            {/* 5. About This Experience */}
            <div className="mb-10">
              <h2 className="text-lg sm:text-xl font-bold text-foreground mb-3 flex items-center gap-2">
                About This Experience
              </h2>
              <div className="bg-card rounded-2xl border border-border/70 p-5 sm:p-6 shadow-xs">
                <p className="text-sm sm:text-[0.9375rem] text-muted-foreground leading-relaxed whitespace-pre-line font-normal">
                  {event.description}
                </p>
              </div>
            </div>

            {/* 6. Inclusions & Exclusions */}
            {event.inclusions.length || event.exclusions.length ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 mb-10 items-stretch">
                {/* Included */}
                <div className="bg-card rounded-2xl border border-emerald-500/20 bg-emerald-500/[0.02] p-6 flex flex-col h-full shadow-xs">
                  <div className="flex items-center justify-between mb-4 pb-3 border-b border-emerald-500/15">
                    <h3 className="text-sm font-bold text-foreground flex items-center gap-2.5">
                      <div className="w-7 h-7 rounded-lg bg-emerald-500/15 flex items-center justify-center text-emerald-600">
                        <Check className="w-4 h-4 stroke-[2.5]" />
                      </div>
                      What's Included
                    </h3>
                    <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600">
                      {event.inclusions.length} {event.inclusions.length === 1 ? "Item" : "Items"}
                    </span>
                  </div>
                  <ul className="space-y-2.5 flex-1">
                    {event.inclusions.length ? (
                      event.inclusions.map((item) => {
                        const ItemIcon = getInclusionIcon(item);
                        return (
                          <li
                            key={item}
                            className="flex items-start gap-3 text-xs sm:text-[0.8125rem] text-foreground/80 p-2 rounded-xl hover:bg-emerald-500/5 hover:translate-x-1 transition-all duration-200"
                          >
                            <div className="w-6 h-6 rounded-md bg-emerald-500/10 text-emerald-600 flex items-center justify-center shrink-0 mt-0.5">
                              <ItemIcon className="w-3.5 h-3.5" />
                            </div>
                            <span className="leading-relaxed">{item}</span>
                          </li>
                        );
                      })
                    ) : (
                      <li className="text-xs text-muted-foreground italic py-2">No items listed.</li>
                    )}
                  </ul>
                </div>

                {/* Excluded */}
                <div className="bg-card rounded-2xl border border-rose-500/20 bg-rose-500/[0.02] p-6 flex flex-col h-full shadow-xs">
                  <div className="flex items-center justify-between mb-4 pb-3 border-b border-rose-500/15">
                    <h3 className="text-sm font-bold text-foreground flex items-center gap-2.5">
                      <div className="w-7 h-7 rounded-lg bg-rose-500/15 flex items-center justify-center text-rose-500">
                        <X className="w-4 h-4 stroke-[2.5]" />
                      </div>
                      Things to Keep in Mind
                    </h3>
                    <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-rose-500/10 text-rose-500">
                      {event.exclusions.length} {event.exclusions.length === 1 ? "Item" : "Items"}
                    </span>
                  </div>
                  <ul className="space-y-2.5 flex-1">
                    {event.exclusions.length ? (
                      event.exclusions.map((item) => (
                        <li
                          key={item}
                          className="flex items-start gap-3 text-xs sm:text-[0.8125rem] text-foreground/80 p-2 rounded-xl hover:bg-rose-500/5 hover:translate-x-1 transition-all duration-200"
                        >
                          <div className="w-6 h-6 rounded-md bg-rose-500/10 text-rose-500 flex items-center justify-center shrink-0 mt-0.5">
                            <X className="w-3.5 h-3.5" />
                          </div>
                          <span className="leading-relaxed">{item}</span>
                        </li>
                      ))
                    ) : (
                      <li className="text-xs text-muted-foreground italic py-2">
                        No restrictions listed.
                      </li>
                    )}
                  </ul>
                </div>
              </div>
            ) : null}

            {/* 7. Venue Details & Location */}
            {event.venueDetails.length > 0 && (
              <div className="mb-10">
                <h2 className="text-lg sm:text-xl font-bold text-foreground mb-4">
                  Venue & Location
                </h2>
                <div className="bg-card rounded-2xl border border-border/70 p-5 sm:p-6 space-y-4 shadow-xs">
                  {event.venueDetails.map((row: VenueDetailRow, index: number) => {
                    const VenueIcon = getVenueDetailIcon(row);
                    const navUrl = row.link || directionsQuery;
                    return (
                      <div
                        key={`${row.header}-${index}`}
                        className={index > 0 ? "pt-4 border-t border-border/50" : ""}
                      >
                        <div className="flex items-start gap-3.5">
                          <div className="w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0 mt-0.5">
                            <VenueIcon className="w-4 h-4" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-bold text-foreground uppercase tracking-wider">
                              {row.header}
                            </p>
                            {row.description ? (
                              <p className="text-sm text-muted-foreground mt-1 leading-relaxed">
                                {row.description}
                              </p>
                            ) : null}
                            {navUrl ? (
                              <a
                                href={navUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 mt-3 px-3 py-1.5 rounded-lg bg-primary/10 hover:bg-primary hover:text-white text-primary text-xs font-semibold transition-all duration-200 group/link"
                              >
                                <Navigation className="w-3.5 h-3.5 group-hover/link:rotate-45 transition-transform" />
                                <span>Get Directions / View on Google Maps</span>
                                <ExternalLink className="w-3 h-3 opacity-70" />
                              </a>
                            ) : null}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 8. Custom Category Dynamic Details */}
            {event.dynamicFields.length > 0 && (
              <div className="mb-10">
                <h2 className="text-lg sm:text-xl font-bold text-foreground mb-4">
                  Event Highlights & Amenities
                </h2>
                <div className="bg-card rounded-2xl border border-border/70 p-5 sm:p-6 grid grid-cols-1 sm:grid-cols-2 gap-4 shadow-xs">
                  {event.dynamicFields.map((item) => (
                    <div
                      key={item.key}
                      className="rounded-xl border border-border/50 px-4 py-3 bg-secondary/30 hover:border-primary/30 transition-colors"
                    >
                      <p className="text-[0.6875rem] text-muted-foreground uppercase tracking-wider font-semibold">
                        {item.label}
                      </p>
                      <p className="text-sm text-foreground mt-1 font-medium">
                        {item.value}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 9. Event HTML */}
            {event.eventHtml ? (
              <div className="mb-10">
                <h2 className="text-lg sm:text-xl font-bold text-foreground mb-4">
                  More About This Event
                </h2>
                <div className="bg-card rounded-2xl border border-border/70 p-5 sm:p-6 shadow-xs">
                  <div
                    className="event-html-preview text-sm text-foreground leading-relaxed [&_a]:text-primary [&_a]:underline [&_img]:max-w-full [&_img]:h-auto [&_img]:rounded-xl [&_table]:w-full [&_table]:border-collapse [&_td]:border [&_td]:border-border/60 [&_td]:p-2.5 [&_th]:border [&_th]:border-border/60 [&_th]:p-2.5 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 space-y-3"
                    dangerouslySetInnerHTML={{ __html: event.eventHtml }}
                  />
                </div>
              </div>
            ) : null}

            {/* 10. Testimonials */}
            {testimonialsLoading ? (
              <div className="mb-10">
                <p className="text-xs text-muted-foreground">Loading testimonials...</p>
              </div>
            ) : vendorTestimonials.length > 0 ? (
              <div className="mb-10">
                <h2 className="text-lg sm:text-xl font-bold text-foreground mb-4 flex items-center gap-2">
                  <Quote className="w-5 h-5 text-primary" />
                  What Guests Say
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {vendorTestimonials.map((item) => {
                    const photo = item.image
                      ? testimonialImageUrl(item.image, apiOrigin)
                      : "";
                    return (
                      <div
                        key={item.id}
                        className="bg-card rounded-2xl border border-border/70 p-5 flex gap-4 hover:border-primary/30 hover:shadow-sm hover:-translate-y-0.5 transition-all duration-200"
                      >
                        <div className="w-12 h-12 rounded-full bg-secondary shrink-0 overflow-hidden border border-border/60">
                          {photo ? (
                            <img
                              src={photo}
                              alt=""
                              loading="lazy"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-sm font-bold text-muted-foreground">
                              {item.name.charAt(0).toUpperCase()}
                            </div>
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-bold text-foreground">
                            {item.name}
                          </p>
                          <p className="text-xs text-muted-foreground flex items-center gap-1 mb-2">
                            <MapPin className="w-3 h-3 shrink-0" />
                            {item.place}
                          </p>
                          <p className="text-xs text-foreground/80 leading-relaxed italic">
                            &ldquo;{item.text}&rdquo;
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : null}

            {/* 11. Guest Reviews */}
            <div className="mb-10">
              <div className="flex items-center justify-between mb-5">
                <div>
                  <h2 className="text-lg sm:text-xl font-bold text-foreground">
                    Guest Reviews
                  </h2>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Real feedback from verified attendees
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const customer = getLoggedInCustomer();
                    if (!customer) {
                      navigate("/login/customer", {
                        state: {
                          message: "Please login as customer to submit a review.",
                          redirectTo: window.location.pathname,
                        },
                      });
                      return;
                    }
                    setShowReviewForm(!showReviewForm);
                  }}
                  className="flex items-center gap-1.5 text-xs text-primary bg-primary/10 border border-primary/20 px-3.5 py-2 rounded-xl hover:bg-primary hover:text-white transition-all font-semibold shadow-2xs active:scale-95"
                >
                  <Star className="w-3.5 h-3.5" />
                  <span>Write a Review</span>
                </button>
              </div>

              {/* Review Form */}
              {showReviewForm && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  className="bg-card rounded-2xl border border-primary/20 p-5 mb-6 shadow-sm"
                >
                  <h3 className="text-sm font-bold text-foreground mb-3">
                    Share Your Experience
                  </h3>
                  <div className="space-y-4">
                    <p className="text-xs text-muted-foreground">
                      Logged in as:{" "}
                      <span className="font-bold text-foreground">
                        {getLoggedInCustomer()?.name || "Customer"}
                      </span>
                    </p>
                    <div>
                      <label className="text-[0.6875rem] text-muted-foreground mb-1.5 block uppercase tracking-wider font-semibold">
                        Rating
                      </label>
                      <div className="flex gap-1.5">
                        {[1, 2, 3, 4, 5].map((star) => {
                          const isFilled =
                            hoveredRating != null
                              ? star <= hoveredRating
                              : star <= reviewForm.rating;
                          return (
                            <button
                              key={star}
                              type="button"
                              onMouseEnter={() => setHoveredRating(star)}
                              onMouseLeave={() => setHoveredRating(null)}
                              onClick={() => setReviewForm({ ...reviewForm, rating: star })}
                              className="p-1 transition-transform hover:scale-125 focus:outline-none"
                            >
                              <Star
                                className={`w-6 h-6 transition-colors ${isFilled
                                  ? "fill-amber-400 text-amber-400"
                                  : "text-border"
                                  }`}
                              />
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    <div>
                      <label className="text-[0.6875rem] text-muted-foreground mb-1.5 block uppercase tracking-wider font-semibold">
                        Your Review
                      </label>
                      <textarea
                        value={reviewForm.comment}
                        onChange={(e) =>
                          setReviewForm({ ...reviewForm, comment: e.target.value })
                        }
                        placeholder="Tell us about the atmosphere, music, hospitality..."
                        rows={3}
                        className="w-full px-4 py-2.5 bg-secondary/40 border border-border/70 rounded-xl text-sm outline-none focus:border-primary/60 focus:ring-2 focus:ring-primary/10 transition-all resize-none"
                      />
                    </div>
                    <div className="flex gap-3">
                      <button
                        type="button"
                        onClick={handleSubmitReview}
                        disabled={submittingReview}
                        className="bg-gradient-to-r from-primary to-purple-glow text-white px-6 py-2.5 rounded-xl text-xs font-bold hover:shadow-lg hover:shadow-primary/25 transition-all disabled:opacity-60"
                      >
                        {submittingReview ? "Submitting..." : "Submit Review"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowReviewForm(false)}
                        className="px-4 py-2.5 border border-border/60 rounded-xl text-xs font-semibold text-muted-foreground hover:bg-secondary transition-colors"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                </motion.div>
              )}

              {/* Reviews Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {reviewsLoading ? (
                  <p className="text-xs text-muted-foreground">Loading reviews...</p>
                ) : eventReviews.length === 0 ? (
                  <div className="col-span-full py-8 text-center bg-card rounded-2xl border border-dashed border-border/70">
                    <Star className="w-8 h-8 text-muted-foreground/30 mx-auto mb-2" />
                    <p className="text-xs text-muted-foreground font-medium">
                      No reviews yet. Be the first to share your experience!
                    </p>
                  </div>
                ) : (
                  eventReviews.map((r) => <ReviewCard key={r.id} review={r} />)
                )}
              </div>
            </div>

            {/* 12. More From This Vendor */}
            {relatedEvents.length > 0 && (
              <div>
                <h2 className="text-lg sm:text-xl font-bold text-foreground mb-5">
                  {event.vendorName
                    ? `More experiences by ${event.vendorName}`
                    : "More experiences by this vendor"}
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {relatedEvents.map((e) => (
                    <EventCard key={e.id} event={e} />
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right Sidebar - Sticky Booking & Inquiry Card */}
          <div className="lg:w-[23rem] flex-shrink-0" id="booking-widget">
            <div className="lg:sticky lg:top-24 space-y-4">
              {showBooking && (
                <div className="bg-card rounded-2xl border border-border/80 p-6 shadow-lg shadow-black/5 hover:border-primary/30 transition-all">
                  {/* Package Changing Tabs */}
                  {hasPackageMode && eventPackages.length > 0 && (
                    <div className="mb-5 pb-4 border-b border-border/60">
                      <div className="flex items-center justify-between mb-2.5">
                        <span className="text-[0.6875rem] font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                          <Tag className="w-3.5 h-3.5 text-primary" />
                          Select Package
                        </span>
                        <span className="text-[0.6875rem] font-semibold text-primary bg-primary/10 px-2.5 py-0.5 rounded-full">
                          {selectedPackageIndex + 1} of {eventPackages.length}
                        </span>
                        <button
                          type="button"
                          onClick={scrollToSelectedPackage}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary/10 hover:bg-primary hover:text-white text-primary text-xs font-bold transition-all duration-200 shrink-0 shadow-2xs active:scale-95 group/btn cursor-pointer"
                          title="Scroll down to view full package details"
                        >
                          <span>Show Details</span>
                          <ArrowRight className="w-3.5 h-3.5 group-hover/btn:translate-x-0.5 transition-transform" />
                        </button>
                      </div>

                      {/* Package Tabs */}
                      <div className="flex flex-wrap gap-2">
                        {eventPackages.map((pkg, idx) => {
                          const isSelected = selectedPackageIndex === idx;
                          const price = packageDisplayPrice(pkg);
                          return (
                            <button
                              key={`${pkg.source_package_id ?? pkg.name}-${idx}`}
                              type="button"
                              onClick={() => {
                                setSelectedPackageIndex(idx);
                                setExpandedPackageIndex(idx);
                                setShowAllMobilePackages(true);
                                if (typeof window !== "undefined" && window.innerWidth < 1024) {
                                  scrollToPackageIndex(idx);
                                }
                              }}
                              className={`group text-left px-3 py-1.5 rounded-xl border transition-all duration-200 cursor-pointer relative overflow-hidden flex items-center gap-1.5 active:scale-95 ${isSelected
                                ? "bg-primary/[0.08] border-primary shadow-sm shadow-primary/10 ring-1 ring-primary/30"
                                : "bg-secondary/40 border-border/60 hover:bg-secondary/80 hover:border-primary/40 text-muted-foreground hover:text-foreground"
                                }`}
                            >
                              {isSelected && (
                                <span className="w-1.5 h-1.5 rounded-full bg-primary shrink-0" />
                              )}
                              <span
                                className={`text-xs sm:text-sm font-extrabold ${isSelected ? "text-primary" : "text-foreground"
                                  }`}
                              >
                                ₹{price.toLocaleString()}
                              </span>
                            </button>
                          );
                        })}
                      </div>

                      {/* Selected Package Name & Show Details Button */}
                      {/* {activePackage && (
                        <div className="mt-3.5 pt-3 border-t border-border/40 flex items-center justify-between gap-2.5 bg-secondary/30 p-2.5 rounded-xl">
                          <div className="min-w-0 flex-1">
                            <span className="text-[0.625rem] text-muted-foreground uppercase tracking-wider font-semibold block">
                              Selected Package
                            </span>
                            <p
                              className="text-xs sm:text-sm font-bold text-foreground truncate"
                              title={activePackage.name}
                            >
                              {activePackage.name}
                            </p>
                          </div>

                        </div>
                      )} */}
                    </div>
                  )}

                  {/* Price display */}
                  <div className="flex items-baseline gap-2 mb-1">
                    {hasPrice ? (
                      <>
                        <span className="text-2xl sm:text-3xl font-extrabold text-foreground">
                          ₹{(hasPackageMode ? activeDisplayPrice : event.price).toLocaleString()}
                        </span>
                        <span className="text-xs text-muted-foreground font-medium">/ ticket</span>
                      </>
                    ) : (
                      <span className="text-xl font-bold text-foreground">
                        Price on request
                      </span>
                    )}
                  </div>

                  {/* Savings Badge */}
                  {hasPrice && !hasPackageMode && event.originalPrice != null && event.originalPrice > event.price && (
                    <div className="mb-3">
                      <span className="inline-flex items-center gap-1 text-xs font-bold bg-primary/10 text-primary border border-primary/20 px-2.5 py-0.5 rounded-full">
                        <Tag className="w-3 h-3" />
                        Save ₹{(event.originalPrice - event.price).toLocaleString()}
                      </span>
                    </div>
                  )}

                  <p className="text-xs text-muted-foreground mb-4">
                    {hasPrice ? "Select tickets below to continue" : "Contact vendor for quotation"}
                  </p>

                  {/* Ticket Options List */}
                  <div className="space-y-3 mb-6">
                    {ticketOptions.length === 0 ? (
                      <p className="text-xs text-muted-foreground py-2">
                        No ticket types available for this package.
                      </p>
                    ) : (
                      ticketOptions.map(({ type, label, price, capacity }) => {
                        const qty = ticketQty[type] ?? 0;
                        const maxQty = capacity > 0 ? Math.min(capacity, 99) : 99;
                        return (
                          <div
                            key={type}
                            className="flex items-center justify-between p-3.5 bg-secondary/40 rounded-xl border border-border/50 hover:bg-secondary/70 hover:border-border transition-colors"
                          >
                            <div className="min-w-0 pr-2">
                              <p className="text-sm font-semibold text-foreground truncate">
                                {label}
                              </p>
                              <p className="text-xs font-bold text-primary mt-0.5">
                                {hasPrice || price > 0 ? `₹${price.toLocaleString()}` : "Free"}
                              </p>
                              {capacity > 0 && capacity <= 10 ? (
                                <p className="text-[0.6875rem] text-rose-500 font-medium">
                                  Only {capacity} left
                                </p>
                              ) : null}
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={() => updateTicket(type, -1)}
                                disabled={qty === 0}
                                aria-label={`Decrease ${label} ticket count`}
                                className="w-8 h-8 rounded-lg border border-border/80 bg-background flex items-center justify-center text-foreground hover:bg-primary/10 hover:border-primary hover:text-primary disabled:opacity-40 disabled:pointer-events-none transition-all active:scale-95 shadow-xs"
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                              <span className="w-7 text-center text-sm font-bold text-foreground">
                                {qty}
                              </span>
                              <button
                                type="button"
                                onClick={() => updateTicket(type, 1)}
                                disabled={qty >= maxQty}
                                aria-label={`Increase ${label} ticket count`}
                                className="w-8 h-8 rounded-lg border border-border/80 bg-background flex items-center justify-center text-foreground hover:bg-primary/10 hover:border-primary hover:text-primary disabled:opacity-40 disabled:pointer-events-none transition-all active:scale-95 shadow-xs"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>

                  {/* Pricing Breakdown & Coupon */}
                  {totalTickets > 0 && (
                    <div className="border-t border-border/70 pt-4 mb-6 space-y-2.5">
                      {appliedOfferCoupon && couponDiscount > 0 && (
                        <div className="flex justify-between items-center text-xs text-emerald-700 bg-emerald-500/10 px-3 py-2 rounded-xl border border-emerald-500/20">
                          <span className="flex items-center gap-1.5 font-semibold">
                            <Tag className="w-3.5 h-3.5 shrink-0" />
                            <span>
                              Applied coupon{" "}
                              <span className="font-mono font-bold">{appliedOfferCoupon.code}</span>
                            </span>
                          </span>
                          <span className="font-bold">−₹{couponDiscount.toLocaleString()}</span>
                        </div>
                      )}
                      {couponDiscount > 0 && (
                        <div className="flex justify-between text-xs text-muted-foreground">
                          <span>Subtotal</span>
                          <span className="line-through">₹{subtotal.toLocaleString()}</span>
                        </div>
                      )}
                      <div className="flex justify-between items-baseline text-base font-bold text-foreground pt-1">
                        <span>
                          Total ({totalTickets} {totalTickets === 1 ? "ticket" : "tickets"})
                        </span>
                        <span className="text-xl font-extrabold text-primary">
                          ₹{total.toLocaleString()}
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Book Now Button */}
                  <button
                    type="button"
                    className={`w-full  cursor-pointer relative overflow-hidden flex items-center justify-center gap-2 py-3.5 px-4 rounded-xl text-sm font-bold tracking-wide transition-all duration-300 ${totalTickets > 0 && !creatingPendingBooking
                      ? "bg-gradient-to-r from-primary via-purple-600 to-purple-glow text-white shadow-lg shadow-primary/25 hover:shadow-xl hover:shadow-primary/35 hover:-translate-y-0.5 active:translate-y-0"
                      : "bg-secondary text-muted-foreground cursor-not-allowed border border-border/50"
                      }`}
                    onClick={handleBookNow}
                    disabled={totalTickets === 0 || creatingPendingBooking}
                  >
                    {creatingPendingBooking ? (
                      <>
                        <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        <span>Processing...</span>
                      </>
                    ) : totalTickets > 0 ? (
                      <>
                        <span>Book Now</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    ) : (
                      <span>Select Tickets</span>
                    )}
                  </button>

                  {/* Trust Badges */}
                  <div className="mt-4 pt-4 border-t border-border/50 space-y-2">
                    <div className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
                      {/* <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" /> */}
                      {/* <span>Free cancellation up to 24 hours before</span> */}
                    </div>
                    <div className="flex items-center justify-around text-[0.6875rem] text-muted-foreground/80 pt-1">
                      <span className="flex items-center gap-1">
                        <Zap className="w-3 h-3 text-amber-500" /> Instant Confirm
                      </span>
                      <span>•</span>
                      <span className="flex items-center gap-1">
                        <Lock className="w-3 h-3 text-primary" /> Secure Payment
                      </span>
                      <span>•</span>
                      <span className="flex items-center gap-1">
                        <BadgeCheck className="w-3 h-3 text-emerald-500" /> Verified Host
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {/* Inquiry Card */}
              {showInquiry && (
                <div className="bg-card rounded-2xl border border-border/80 p-6 shadow-lg shadow-black/5">
                  <h3 className="text-base font-bold text-foreground mb-1">
                    Event Inquiry
                  </h3>
                  <p className="text-xs text-muted-foreground mb-4">
                    Have questions? Submit an inquiry directly to the event host.
                  </p>
                  <form onSubmit={handleSubmitInquiry} className="space-y-3">
                    <input
                      type="text"
                      required
                      value={inquiryFields.name}
                      onChange={(e) =>
                        setInquiryFields((prev) => ({ ...prev, name: e.target.value }))
                      }
                      placeholder="Your Name"
                      className={inquiryInputClass}
                    />
                    <input
                      type="tel"
                      required
                      value={inquiryFields.phone}
                      onChange={(e) =>
                        setInquiryFields((prev) => ({ ...prev, phone: e.target.value }))
                      }
                      placeholder="Phone Number"
                      className={inquiryInputClass}
                    />
                    <input
                      type="email"
                      required
                      value={inquiryFields.email}
                      onChange={(e) =>
                        setInquiryFields((prev) => ({ ...prev, email: e.target.value }))
                      }
                      placeholder="Email Address"
                      className={inquiryInputClass}
                    />
                    <label className="block">
                      <span className="sr-only">Booking date</span>
                      <input
                        type="date"
                        required
                        value={inquiryFields.bookingDate}
                        min={new Date().toISOString().slice(0, 10)}
                        onChange={(e) =>
                          setInquiryFields((prev) => ({
                            ...prev,
                            bookingDate: e.target.value,
                          }))
                        }
                        className={`${inquiryInputClass} w-full`}
                        title="Booking date"
                      />
                    </label>
                    <textarea
                      required
                      rows={4}
                      value={inquiryFields.description}
                      onChange={(e) =>
                        setInquiryFields((prev) => ({
                          ...prev,
                          description: e.target.value,
                        }))
                      }
                      placeholder="Your inquiry details or special requests..."
                      className={`${inquiryInputClass} resize-none`}
                    />
                    <button
                      type="submit"
                      disabled={submittingInquiry}
                      className="w-full py-3 rounded-xl bg-gradient-to-r from-primary to-purple-glow text-white text-xs font-bold hover:shadow-lg hover:shadow-primary/25 transition-all disabled:opacity-60"
                    >
                      {submittingInquiry ? "Submitting..." : "Submit Inquiry"}
                    </button>
                  </form>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Mobile Fixed Bottom Booking Bar */}
      {showBooking && (
        <div className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-card/95 backdrop-blur-xl border-t border-border/80 px-4 py-3 shadow-[0_-4px_25px_rgba(0,0,0,0.1)] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[0.6875rem] text-muted-foreground">
              {totalTickets > 0
                ? `Total (${totalTickets} ${totalTickets === 1 ? "ticket" : "tickets"})`
                : "Starting from"}
            </p>
            <p className="text-base sm:text-lg font-extrabold text-foreground truncate">
              ₹{(totalTickets > 0 ? total : activeDisplayPrice).toLocaleString()}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {hasPackageMode && (
              <button
                type="button"
                onClick={scrollToPackagesSection}
                className="py-2.5 px-3 rounded-xl bg-secondary hover:bg-secondary/80 border border-border/80 text-foreground text-xs font-bold flex items-center gap-1.5 active:scale-95 shadow-2xs cursor-pointer"
                title="View all packages"
              >
                <Tag className="w-3.5 h-3.5 text-primary" />
                <span>Packages</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (totalTickets > 0) {
                  handleBookNow();
                } else {
                  scrollToBooking();
                }
              }}
              disabled={creatingPendingBooking}
              className="py-2.5 sm:py-3 px-3.5 sm:px-4 rounded-xl bg-gradient-to-r from-primary to-purple-glow text-white text-xs sm:text-sm font-bold shadow-md shadow-primary/25 hover:shadow-lg transition-all flex items-center justify-center gap-1.5 active:scale-95 cursor-pointer"
            >
              {creatingPendingBooking ? (
                "Please wait..."
              ) : totalTickets > 0 ? (
                <>
                  <span>Book Now</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              ) : (
                "Select Tickets"
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
