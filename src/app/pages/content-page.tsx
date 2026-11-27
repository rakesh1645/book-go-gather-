import { useMemo } from "react";
import { useLoaderData, Link } from "react-router";
import { SocialMetaHelmet } from "../components/SocialMetaHelmet";
import type { cmsPageLoader } from "../loaders/publicContentLoaders";

type CmsPage = {
  title: string;
  slug: string;
  meta_title?: string;
  meta_desc?: string;
  meta_keywords?: string | null;
  meta_author?: string | null;
  html_content: string;
};

type CmsLoaderData = Awaited<ReturnType<typeof cmsPageLoader>>;

export function ContentPage() {
  const { page: pageFromLoader } = useLoaderData() as CmsLoaderData;
  const page = pageFromLoader as CmsPage | null;

  const cmsMetaDescription = useMemo(() => {
    if (!page) return "";
    const m = String(page.meta_desc ?? "").trim();
    if (m) return m;
    return `${page.title} on GoGatherHub.`;
  }, [page]);

  if (!page) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-[1.5rem]" style={{ fontWeight: 700 }}>
            Page Not Found
          </h2>
          <Link to="/" className="text-primary mt-3 inline-block" style={{ fontWeight: 600 }}>
            Back to Home
          </Link>
        </div>
      </div>
    );
  }

  const cmsTitle = (page.meta_title && page.meta_title.trim()) || `${page.title} | GoGatherHub`;
  const cmsCanonicalPath = `/${String(page.slug).trim().replace(/^\/+/, "")}`;
  const metaKeywords = page.meta_keywords?.trim() || null;
  const metaAuthor = page.meta_author?.trim() || null;

  return (
    <div className="min-h-screen bg-background">
      <SocialMetaHelmet
        title={cmsTitle}
        description={cmsMetaDescription}
        path={cmsCanonicalPath}
        canonicalPath={cmsCanonicalPath}
        image={null}
        keywords={metaKeywords}
        author={metaAuthor}
        ogType="webpage"
        duplicateOgAfterTwitterCard
        twitterImageAlt=""
      />
      {/* Purple hero header — same as blog page */}
      <div className="bg-purple-deep text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 md:py-16">
          <p className="text-[0.75rem] uppercase tracking-[0.2em] text-purple-glow mb-2" style={{ fontWeight: 600 }}>
            Go Gather Hub
          </p>
          <h1 className="text-[1.75rem] md:text-[2.25rem] tracking-tight" style={{ fontWeight: 700 }}>
            {page.title}
          </h1>
          {page.meta_desc && (
            <p className="mt-2 text-[0.9375rem] text-white/70 max-w-2xl">
              {page.meta_desc}
            </p>
          )}
        </div>
      </div>

      {/* Page content */}
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 md:py-14">
        <div
          className="prose max-w-none prose-headings:text-foreground prose-p:text-foreground prose-li:text-foreground"
          dangerouslySetInnerHTML={{ __html: page.html_content }}
        />
      </div>
    </div>
  );
}
