import { Outlet, useLocation } from "react-router";
import { JsonLdScript } from "./JsonLdScript";
import { buildOrganizationJsonLd } from "../seo/schemaJsonLd";
import { Navbar } from "./navbar";
import { Footer } from "./footer";
import { GlobalSiteHtml } from "./GlobalSiteHtml";
import { CitySelectProvider } from "./CitySelectProvider";

export function Layout() {
  const location = useLocation();
  const isVendor = location.pathname.startsWith("/vendor");
  const isAdmin = location.pathname.startsWith("/admin");
  /** Login + password reset: same minimal shell as login (no Navbar/Footer/JsonLd). */
  const isAuthShell =
    location.pathname.startsWith("/login") ||
    location.pathname.startsWith("/forgot-password");

  if (isAuthShell) {
    return (
      <>
        <GlobalSiteHtml />
        <Outlet />
      </>
    );
  }

  return (
    <>
      <GlobalSiteHtml />
      <CitySelectProvider>
        <div className="min-h-screen flex flex-col">
          <JsonLdScript id="schema-organization-gogatherhub" schema={buildOrganizationJsonLd()} />
          {!isVendor && !isAdmin && <Navbar />}
          <main className="flex-1">
            <Outlet />
          </main>
          {!isVendor && !isAdmin && <Footer />}
        </div>
      </CitySelectProvider>
    </>
  );
}
