import { useEffect, useState, useMemo } from "react";
import { useLoaderData, useParams, Link, useLocation } from "react-router";
import { ArrowRight } from "lucide-react";
import API from "../../api/api";
import { getApiOrigin } from "../utils/poolEvents";
import { SocialMetaHelmet } from "../components/SocialMetaHelmet";
import { PreloadImages } from "../components/PreloadImages";
import { getSeoBaseUrl } from "../utils/seoBaseUrl";
import type { blogPostLoader } from "../loaders/publicContentLoaders";

type BlogApi = {
  title: string;
  slug: string;
  image?: string | null;
  meta_title?: string | null;
  meta_desc?: string | null;
  meta_keywords?: string | null;
  meta_author?: string | null;
  meta_category?: string | null;
  content_text?: string | null;
  content_html?: string | null;
  createdAt?: string | null;
};

type RelatedBlog = {
  id: number;
  title: string;
  slug: string;
  image?: string | null;
  createdAt?: string;
};

type BlogLoaderData = Awaited<ReturnType<typeof blogPostLoader>>;

function resolveUrl(raw: string | null | undefined): string | null {
  const s = String(raw ?? "").trim();
  if (!s) return null;
  if (s.startsWith("http")) return s;
  return `${getApiOrigin()}${s.startsWith("/") ? s : `/${s}`}`;
}

function formatDate(raw: string | null | undefined): string {
  if (!raw) return "";
  const d = new Date(raw);
  return d.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
}

function plainTextExcerpt(raw: string | null | undefined, max: number): string {
  const t = String(raw ?? "")
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!t) return "";
  return t.length <= max ? t : `${t.slice(0, max).trim()}…`;
}

function dateBadge(raw: string | undefined): { month: string; day: string } | null {
  if (!raw) return null;
  const d = new Date(raw);
  return {
    month: d.toLocaleString("en-US", { month: "short" }).toUpperCase(),
    day: String(d.getDate()).padStart(2, "0"),
  };
}

export function BlogPostPage() {
  const location = useLocation();
  const { blog: blogFromLoader } = useLoaderData() as BlogLoaderData;
  const blog = blogFromLoader as BlogApi | null;
  const [related, setRelated] = useState<RelatedBlog[]>([]);

  useEffect(() => {
    if (!blog?.slug) {
      setRelated([]);
      return;
    }
    let mounted = true;
    (async () => {
      try {
        const listRes = await API.get("/blogs");
        if (!mounted) return;
        const allBlogs: RelatedBlog[] = Array.isArray(listRes.data?.blogs)
          ? listRes.data.blogs
              .filter((b: RelatedBlog) => b.slug !== blog.slug)
              .slice(0, 3)
          : [];
        setRelated(allBlogs);
      } catch {
        if (mounted) setRelated([]);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [blog?.slug]);

  const blogMetaDescription = useMemo(() => {
    if (!blog) return "";
    const fromMeta = String(blog.meta_desc ?? "").trim();
    if (fromMeta) return fromMeta;
    const fromBody =
      plainTextExcerpt(blog.content_text, 200) ||
      plainTextExcerpt(blog.content_html, 200);
    if (fromBody) return fromBody;
    return `${blog.title} — GoGatherHub blog`;
  }, [blog]);

  if (!blog) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-[1.5rem]" style={{ fontWeight: 700 }}>Blog Not Found</h2>
          <Link to="/blog" className="text-primary mt-3 inline-block" style={{ fontWeight: 600 }}>
            Back to Blog
          </Link>
        </div>
      </div>
    );
  }

  const hero = resolveUrl(blog.image);
  const tags = blog.meta_keywords
    ? blog.meta_keywords.split(",").map((t) => t.trim()).filter(Boolean)
    : [];
  const pageUrl = `${getSeoBaseUrl()}${location.pathname}${location.search}`;
  const encoded = encodeURIComponent(pageUrl);
  const encodedTitle = encodeURIComponent(blog.title);

  const shareLinks = [
    {
      label: "Share on Facebook",
      href: `https://www.facebook.com/sharer/sharer.php?u=${encoded}`,
      bg: "bg-[#3b5998]",
    },
    {
      label: "Share on Twitter",
      href: `https://twitter.com/intent/tweet?url=${encoded}&text=${encodedTitle}`,
      bg: "bg-[#1da1f2]",
    },
    {
      label: "Share on Pinterest",
      href: `https://pinterest.com/pin/create/button/?url=${encoded}&description=${encodedTitle}`,
      bg: "bg-[#bd081c]",
    },
    {
      label: "Share on LinkedIn",
      href: `https://www.linkedin.com/sharing/share-offsite/?url=${encoded}`,
      bg: "bg-[#0077b5]",
    },
  ];

  const blogPageTitle =
    (blog.meta_title && blog.meta_title.trim()) || `${blog.title} | GoGatherHub`;

  /** Clean path for canonical / og:url (no query string; slug as stored). */
  const blogCanonicalPath = `/blog/${String(blog.slug).trim().replace(/^\/+/, "")}`;

  return (
    <div className="min-h-screen bg-background">
      <PreloadImages urls={[hero]} />
      <SocialMetaHelmet
        title={blogPageTitle}
        description={blogMetaDescription}
        path={blogCanonicalPath}
        canonicalPath={blogCanonicalPath}
        image={hero}
        keywords={blog.meta_keywords?.trim() || null}
        author={blog.meta_author?.trim() || null}
        ogType="webpage"
        duplicateOgAfterTwitterCard
        twitterImageAlt=""
      />
      <article className="max-w-3xl mx-auto px-4 sm:px-6 py-10 md:py-14">

        {/* Title */}
        <h1
          className="text-[1.625rem] md:text-[2rem] text-foreground text-center mb-2 leading-snug"
          style={{ fontWeight: 700 }}
        >
          {blog.title}
        </h1>

        {/* Byline */}
        <p className="text-center text-[0.8125rem] text-muted-foreground mb-6">
          {blog.meta_author && <>By {blog.meta_author}</>}
          {blog.meta_category && <> in {blog.meta_category}</>}
          {blog.createdAt && <> / {formatDate(blog.createdAt)}</>}
        </p>

        {/* Hero image */}
        {hero && (
          <img
            src={hero}
            alt={blog.title}
            loading="eager"
            decoding="async"
            fetchPriority="high"
            className="w-full max-h-[420px] object-cover mb-8"
          />
        )}

        {/* Content */}
        {blog.content_html?.trim() ? (
          <div
            className="prose max-w-none prose-headings:text-foreground prose-p:text-foreground prose-li:text-foreground prose-a:text-primary"
            dangerouslySetInnerHTML={{ __html: blog.content_html }}
          />
        ) : (
          <div className="text-[0.9375rem] text-foreground whitespace-pre-wrap leading-relaxed">
            {blog.content_text || ""}
          </div>
        )}

        {/* Tags */}
        {tags.length > 0 && (
          <div className="flex flex-wrap gap-2 mt-8 pt-6 border-t border-border">
            {tags.map((tag) => (
              <span
                key={tag}
                className="px-3 py-1 rounded-full border border-border text-[0.75rem] text-muted-foreground hover:border-primary hover:text-primary transition-colors cursor-default"
                style={{ fontWeight: 500 }}
              >
                {tag}
              </span>
            ))}
          </div>
        )}

        {/* Social Share */}
        <div className="flex flex-wrap gap-2 mt-6">
          {shareLinks.map((s) => (
            <a
              key={s.label}
              href={s.href}
              target="_blank"
              rel="noopener noreferrer"
              className={`px-4 py-2 rounded text-white text-[0.8125rem] transition-opacity hover:opacity-90 ${s.bg}`}
              style={{ fontWeight: 600 }}
            >
              {s.label}
            </a>
          ))}
        </div>
      </article>

      {/* Related Posts */}
      {related.length > 0 && (
        <section className="bg-secondary/40 py-12 md:py-16">
          <div className="max-w-5xl mx-auto px-4 sm:px-6">
            <h2
              className="text-[1.375rem] md:text-[1.625rem] text-foreground text-center mb-8"
              style={{ fontWeight: 700 }}
            >
              Related Posts
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6 lg:gap-8">
              {related.map((post) => {
                const img = resolveUrl(post.image);
                const badge = dateBadge(post.createdAt);
                return (
                  <Link
                    key={post.id}
                    to={`/blog/${encodeURIComponent(post.slug)}`}
                    className="group block"
                  >
                    {/* Image + date badge */}
                    <div className="relative aspect-[16/10] bg-secondary overflow-hidden mb-3">
                      {img ? (
                        <img
                          src={img}
                          alt={post.title}
                          loading="lazy"
                          className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                        />
                      ) : (
                        <div className="w-full h-full bg-gradient-to-br from-secondary to-secondary/60" />
                      )}
                      {badge && (
                        <div className="absolute top-2 left-2 bg-white text-foreground text-center px-2 py-1 shadow leading-tight">
                          <div className="text-[0.55rem] uppercase tracking-widest" style={{ fontWeight: 700 }}>
                            {badge.month}
                          </div>
                          <div className="text-[0.875rem]" style={{ fontWeight: 700, lineHeight: 1 }}>
                            {badge.day}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Title */}
                    <h3
                      className="text-[0.9375rem] text-foreground group-hover:text-primary transition-colors line-clamp-2 mb-2"
                      style={{ fontWeight: 600 }}
                    >
                      {post.title}
                    </h3>

                    {/* Read more */}
                    <span className="inline-flex items-center gap-1 text-[0.8125rem] text-foreground group-hover:text-primary transition-colors" style={{ fontWeight: 500 }}>
                      Read more <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                    </span>
                  </Link>
                );
              })}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
