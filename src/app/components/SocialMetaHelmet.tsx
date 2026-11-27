import { Helmet } from "react-helmet-async";
import { getSeoBaseUrl } from "../utils/seoBaseUrl";

/** Display name for Open Graph `og:site_name` (Facebook / LinkedIn). */
const OG_SITE_DISPLAY_NAME = "Go Gather Hub";
const TWITTER_SITE = "@gogatherhub";
const TWITTER_CREATOR = "@gogatherhub";

const OG_LOCALE = "en_IN";
const OG_IMAGE_WIDTH = "1200";
const OG_IMAGE_HEIGHT = "630";

function stripTrailingSlash(base: string): string {
  return base.replace(/\/$/, "");
}

/** Full canonical URL for a site path or an already-absolute URL. */
export function absolutePageUrl(pathOrUrl: string): string {
  const raw = String(pathOrUrl ?? "").trim();
  if (!raw) return `${stripTrailingSlash(getSeoBaseUrl())}/`;
  if (raw.startsWith("http://") || raw.startsWith("https://")) return raw;
  const base = stripTrailingSlash(getSeoBaseUrl());
  const path = raw.startsWith("/") ? raw : `/${raw}`;
  return `${base}${path}`;
}

/** `og:image` must be absolute; falls back to hosted logo. */
export function toAbsoluteOgImage(
  raw: string | null | undefined,
  fallback?: string,
): string {
  const fb =
    fallback ?? `${stripTrailingSlash(getSeoBaseUrl())}/organization-logo.png`;
  const s = String(raw ?? "").trim();
  if (!s) return fb;
  if (s.startsWith("http://") || s.startsWith("https://")) return s;
  if (s.startsWith("//")) return `https:${s}`;
  const base = stripTrailingSlash(getSeoBaseUrl());
  return `${base}${s.startsWith("/") ? s : `/${s}`}`;
}

export type SocialMetaHelmetProps = {
  title: string;
  description: string;
  /** Path (e.g. `/blog/slug`) or full URL — used when `canonicalPath` is not set */
  path: string;
  /** Clean path without query string for `<link rel="canonical">` and `og:url` (e.g. `/events/adventure-ajmer`) */
  canonicalPath?: string;
  image?: string | null;
  keywords?: string | null;
  author?: string | null;
  /** Facebook / LinkedIn / Pinterest — e.g. `website`, `article`, or `webpage` (mapped to `website` for OG). */
  ogType?: string;
  /** Open Graph image alt text; falls back to `twitterImageAlt`, then title. */
  ogImageAlt?: string | null;
  /** When set (including empty string), used as twitter:image:alt; when omitted, falls back to title */
  twitterImageAlt?: string | null;
  articlePublishedTime?: string;
  articleAuthor?: string;
  robots?: string;
  /** Repeat og:type, og:title, og:description, og:url, og:image after twitter:card (marketing template) */
  duplicateOgAfterTwitterCard?: boolean;
};

export function SocialMetaHelmet({
  title,
  description,
  path,
  canonicalPath,
  image,
  keywords,
  author,
  ogType = "website",
  ogImageAlt,
  twitterImageAlt,
  articlePublishedTime,
  articleAuthor,
  robots = "index, follow",
  duplicateOgAfterTwitterCard = false,
}: SocialMetaHelmetProps) {
  const urlKey = canonicalPath != null && String(canonicalPath).trim() !== "" ? canonicalPath : path;
  const canonical = absolutePageUrl(urlKey);
  const ogImage = toAbsoluteOgImage(image);
  const normalizedOgType = (() => {
    const raw = String(ogType ?? "website").trim();
    const lower = raw.toLowerCase();
    if (lower === "webpage") return "website";
    return raw || "website";
  })();
  const ogTitle = String(title ?? "").trim() || OG_SITE_DISPLAY_NAME;
  const ogDescription =
    String(description ?? "").trim() ||
    "Discover and book events, experiences, and activities on Go Gather Hub.";
  const twitterCard = image ? "summary_large_image" : "summary";
  const twitterDomain = (() => {
    try {
      return new URL(canonical).hostname;
    } catch {
      return stripTrailingSlash(getSeoBaseUrl()).replace(/^https?:\/\//, "");
    }
  })();
  const fbAdmins = String(import.meta.env.VITE_FB_ADMINS ?? "").trim();
  const twitterAlt =
    twitterImageAlt === undefined || twitterImageAlt === null ? ogTitle : twitterImageAlt;
  const openGraphImageAlt =
    ogImageAlt != null && ogImageAlt !== ""
      ? ogImageAlt
      : twitterImageAlt === undefined || twitterImageAlt === null
        ? ogTitle
        : twitterImageAlt;

  return (
    <Helmet>
      <title>{ogTitle}</title>
      <meta name="description" content={ogDescription} />
      {keywords ? <meta name="keywords" content={keywords} /> : null}
      {author ? <meta name="author" content={author} /> : null}
      <link rel="canonical" href={canonical} />

      {/* Facebook, Linkedin */}
      <meta property="og:locale" content={OG_LOCALE} />
      <meta property="og:site_name" content={OG_SITE_DISPLAY_NAME} />
      <meta property="og:type" content={normalizedOgType} />
      <meta property="og:title" content={ogTitle} />
      <meta property="og:description" content={ogDescription} />
      <meta property="og:url" content={canonical} />
      <meta property="og:image" content={ogImage} />
      <meta property="og:image:width" content={OG_IMAGE_WIDTH} />
      <meta property="og:image:height" content={OG_IMAGE_HEIGHT} />
      {fbAdmins ? <meta property="fb:admins" content={fbAdmins} /> : null}
      {normalizedOgType === "article" && articlePublishedTime ? (
        <meta property="article:published_time" content={articlePublishedTime} />
      ) : null}
      {normalizedOgType === "article" && articleAuthor ? (
        <meta property="article:author" content={articleAuthor} />
      ) : null}

      <meta name="twitter:card" content={twitterCard} />
      <meta name="twitter:domain" content={twitterDomain} />
      <meta name="twitter:url" content={canonical} />
      <meta name="twitter:site" content={TWITTER_SITE} />
      <meta name="twitter:creator" content={TWITTER_CREATOR} />
      <meta name="twitter:title" content={ogTitle} />
      <meta name="twitter:description" content={ogDescription} />
      <meta name="twitter:image" content={ogImage} />
      <meta name="twitter:image:alt" content={twitterAlt} />

      {duplicateOgAfterTwitterCard ? (
        <>
          <meta property="og:type" content={normalizedOgType} />
          <meta property="og:title" content={ogTitle} />
          <meta property="og:description" content={ogDescription} />
          <meta property="og:url" content={canonical} />
          <meta property="og:image" content={ogImage} />
        </>
      ) : null}

      <meta name="robots" content={robots} />
    </Helmet>
  );
}
