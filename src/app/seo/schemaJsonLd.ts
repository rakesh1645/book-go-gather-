import { getSeoBaseUrl } from "../utils/seoBaseUrl";

const ORG_NAME = "GoGatherHub";
const ORG_EMAIL = "support@gogather.com";
const ORG_TELEPHONE = "+91-902-422-5865";
const ORG_DESCRIPTION =
  "book tickets for all events and upcoming happenings in your city. From water parks, to festivals to museums to restaurant seat reservation to online events near you, we are covering every best possible thing for you. in whol pages";

/** Organization — site-wide (Layout). */
export function buildOrganizationJsonLd() {
  const base = getSeoBaseUrl();
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: ORG_NAME,
    url: `${base}/`,
    logo: `${base}/images/logo.png`,
    description: ORG_DESCRIPTION,
    email: ORG_EMAIL,
    telephone: ORG_TELEPHONE,
    address: {
      "@type": "PostalAddress",
      streetAddress: "Plot #5, Jay Bharat Nagar, Sultan Nagar, Gujar Ki Thadi",
      addressLocality: "Jaipur",
      addressRegion: "Rajasthan",
      postalCode: "302019",
      addressCountry: "IN",
    },
    sameAs: [
      "https://facebook.com/gogatherhub",
      "https://x.com/gogatherhub",
      "https://www.pinterest.com/gogatherhub",
    ],
  };
}

export function buildItemListJsonLd(elements: { name: string; url: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    itemListElement: elements.map((el, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: el.name,
      url: el.url,
    })),
  };
}

export function buildBreadcrumbJsonLd(items: { name: string; url: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: item.url,
    })),
  };
}
