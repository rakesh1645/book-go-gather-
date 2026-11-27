import { Helmet } from "react-helmet-async";

/** Injects `<link rel="preload" as="image">` for above-the-fold / banner images. */
export function PreloadImages({ urls }: { urls: (string | null | undefined)[] }) {
  const unique = [
    ...new Set(
      urls.map((u) => String(u ?? "").trim()).filter(Boolean),
    ),
  ];
  if (!unique.length) return null;

  return (
    <Helmet>
      {unique.map((href) => (
        <link key={href} rel="preload" as="image" href={href} />
      ))}
    </Helmet>
  );
}
