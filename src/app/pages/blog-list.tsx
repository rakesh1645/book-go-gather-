import { useEffect, useState, useMemo } from "react";
import { Link } from "react-router";
import { ArrowRight } from "lucide-react";
import API from "../../api/api";
import { getApiOrigin } from "../utils/poolEvents";
import { SocialMetaHelmet } from "../components/SocialMetaHelmet";

type BlogCard = {
  id: number;
  title: string;
  slug: string;
  image?: string | null;
  meta_desc?: string | null;
  meta_author?: string | null;
  createdAt?: string;
};

function imageUrl(raw: string | null | undefined): string | null {
  const s = String(raw ?? "").trim();
  if (!s) return null;
  if (s.startsWith("http")) return s;
  const origin = getApiOrigin();
  return `${origin}${s.startsWith("/") ? s : `/${s}`}`;
}

function excerpt(meta: string | null | undefined, max = 120): string {
  const t = String(meta ?? "").trim();
  if (!t) return "";
  return t.length <= max ? t : `${t.slice(0, max).trim()}…`;
}

export function BlogListPage() {
  const [blogs, setBlogs] = useState<BlogCard[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        setLoading(true);
        const res = await API.get("/blogs");
        if (!mounted) return;
        const rows = Array.isArray(res.data?.blogs) ? res.data.blogs : [];
        setBlogs(
          rows.map((row: Record<string, unknown>) => ({
            id: Number(row.id ?? 0),
            title: String(row.title ?? ""),
            slug: String(row.slug ?? ""),
            image: row.image != null ? String(row.image) : null,
            meta_desc: row.meta_desc != null ? String(row.meta_desc) : null,
            meta_author: row.meta_author != null ? String(row.meta_author) : null,
            createdAt: row.createdAt != null ? String(row.createdAt) : undefined,
          })),
        );
      } catch {
        if (mounted) setBlogs([]);
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const listOgImage = useMemo(() => imageUrl(blogs[0]?.image), [blogs]);

  return (
    <div className="min-h-screen bg-background">
      <SocialMetaHelmet
        title="Blog | GoGatherHub"
        description="Stories, tips, and updates from GoGatherHub — events, experiences, and local discovery."
        path="/blog"
        image={listOgImage}
        keywords="GoGatherHub, blog, events, experiences, travel, activities"
        ogType="website"
        twitterImageAlt="GoGatherHub blog"
      />
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 md:py-16">
        {/* Heading */}
        <h1
          className="text-[2rem] md:text-[2.5rem] text-foreground text-center mb-10 md:mb-14 tracking-tight"
          style={{ fontWeight: 700 }}
        >
          Our Blog
        </h1>

        {loading ? (
          <p className="text-center text-muted-foreground py-16">Loading articles…</p>
        ) : blogs.length === 0 ? (
          <div className="text-center py-16">
            <p className="text-foreground text-[1rem]" style={{ fontWeight: 600 }}>No blog posts yet</p>
            <p className="text-[0.875rem] text-muted-foreground mt-2">Check back soon for new stories.</p>
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 mt-6 text-primary text-[0.875rem]"
              style={{ fontWeight: 600 }}
            >
              Back to home
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-8 lg:gap-10">
            {blogs.map((blog) => {
              const img = imageUrl(blog.image);

              // Date badge: "JUN 20" style
              let dateBadge: { month: string; day: string } | null = null;
              if (blog.createdAt) {
                const d = new Date(blog.createdAt);
                dateBadge = {
                  month: d.toLocaleString("en-US", { month: "short" }).toUpperCase(),
                  day: String(d.getDate()).padStart(2, "0"),
                };
              }

              return (
                <Link
                  key={blog.id}
                  to={`/blog/${encodeURIComponent(blog.slug)}`}
                  className="group block"
                >
                  {/* Image with date badge */}
                  <div className="relative aspect-[16/10] rounded-sm overflow-hidden bg-secondary/50 mb-4">
                    {img ? (
                      <img
                        src={img}
                        alt={blog.title}
                        loading="lazy"
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                      />
                    ) : (
                      <div className="w-full h-full bg-gradient-to-br from-secondary to-secondary/60 flex items-center justify-center text-muted-foreground text-[0.8125rem]">
                        No image
                      </div>
                    )}
                    {dateBadge && (
                      <div className="absolute top-3 left-3 bg-white text-foreground text-center px-2.5 py-1.5 shadow-md leading-tight">
                        <div className="text-[0.6rem] uppercase tracking-widest" style={{ fontWeight: 700 }}>
                          {dateBadge.month}
                        </div>
                        <div className="text-[1rem]" style={{ fontWeight: 700, lineHeight: 1 }}>
                          {dateBadge.day}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Title */}
                  <h2
                    className="text-[1rem] md:text-[1.0625rem] text-foreground group-hover:text-primary transition-colors line-clamp-2 mb-2"
                    style={{ fontWeight: 600 }}
                  >
                    {blog.title}
                  </h2>

                  {/* Excerpt */}
                  {excerpt(blog.meta_desc) && (
                    <p className="text-[0.8125rem] text-muted-foreground line-clamp-2 leading-relaxed mb-3">
                      {excerpt(blog.meta_desc)}
                    </p>
                  )}

                  {/* Read more */}
                  <span
                    className="inline-flex items-center gap-1 text-[0.8125rem] text-foreground group-hover:text-primary transition-colors"
                    style={{ fontWeight: 500 }}
                  >
                    Read more <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                  </span>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
