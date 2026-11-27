import { Helmet } from "react-helmet-async";

/** Apple / PWA-style hints applied site-wide (not page-specific). */
export function GlobalAppMetaHelmet() {
  return (
    <Helmet>
      <html lang="en" />
      <meta name="color-scheme" content="light only" />
      <meta name="mobile-web-app-capable" content="yes" />
      <meta name="apple-mobile-web-app-capable" content="yes" />
      <meta name="apple-mobile-web-app-status-bar-style" content="white" />
      <meta name="apple-mobile-web-app-title" content="Go Gather Hub" />
      <meta name="theme-color" content="#FFFFFF" />
    </Helmet>
  );
}
