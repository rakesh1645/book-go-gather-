import { useEffect, useState } from "react";
import { Link } from "react-router";
import { Instagram, Youtube, Linkedin, Mail, Phone, MapPin, User } from "lucide-react";
import defaultFooterLogo from "../../assests/gogatherhub-book-footer-logo.svg";
import type { Category } from "../data";
import API from "../../api/api";
import { mapApiCategoriesToUi } from "../utils/categoriesApi";
import { buildEventsCategoryPathFromStoredCity } from "../utils/eventsPath";
import { resolvePoolMediaUrl } from "../utils/poolEvents";

type FooterLinkItem = {
  id?: number;
  section: string;
  label: string;
  url: string;
  icon: string | null;
  sort_order: number;
  is_active: boolean;
};

type FooterSettingsData = {
  brand_description: string;
  logo_url: string | null;
  email: string;
  phone: string;
  corporate_office_label: string;
  corporate_office_address: string;
  branch_office_label: string;
  branch_office_address: string;
  copyright_text: string;
  developer_name: string;
  developer_url: string | null;
  show_explore_categories: boolean;
};

type FooterGrouped = {
  company: FooterLinkItem[];
  legal: FooterLinkItem[];
  auth: FooterLinkItem[];
  social: FooterLinkItem[];
};

const FALLBACK_SETTINGS: FooterSettingsData = {
  brand_description:
    "Discover and book premium local experiences, curated events, and unforgettable activities near you.",
  logo_url: null,
  email: "support@gogatherhub.com",
  phone: "+91 90242 25865",
  corporate_office_label: "Corporate Office",
  corporate_office_address: "5 Jay Bharat Nagar, Gujar Ki Thadi, 302018",
  branch_office_label: "Branch & Operational Office",
  branch_office_address: "10 Shyam Vatika, Sirsi Road, Sinwar, 302012",
  copyright_text: "© 2026 Go Gather Hub. All rights reserved.",
  developer_name: "Creative Web Pixel",
  developer_url: null,
  show_explore_categories: true,
};

function ThreadsIcon() {
  return (
    <svg className="w-4 h-4" viewBox="0 0 192 192" fill="currentColor" xmlns="http://www.w3.org/2000/svg">
      <path d="M141.537 88.988a66.667 66.667 0 0 0-2.518-1.143c-1.482-27.307-16.403-42.94-41.457-43.1h-.34c-14.986 0-27.449 6.396-35.12 18.036l13.779 9.452c5.73-8.695 14.724-10.548 21.348-10.548h.23c8.249.053 14.474 2.452 18.502 7.13 2.932 3.405 4.893 8.11 5.864 14.05-7.314-1.242-15.224-1.626-23.68-1.14-23.82 1.371-39.134 15.264-38.105 34.568.522 9.792 5.4 18.216 13.735 23.719 7.047 4.652 16.124 6.927 25.557 6.412 12.458-.683 22.231-5.436 29.049-14.127 5.178-6.6 8.453-15.153 9.899-25.93 5.937 3.583 10.337 8.298 12.767 13.966 4.132 9.635 4.373 25.468-8.546 38.376-11.319 11.308-24.925 16.2-45.488 16.351-22.809-.169-40.06-7.484-51.275-21.742C35.236 139.966 29.808 120.682 29.605 96c.203-24.682 5.63-43.966 16.133-57.317C56.954 24.425 74.204 17.11 97.013 16.94c22.975.17 40.526 7.52 52.171 21.847 5.71 7.026 10.015 15.86 12.853 26.162l16.147-4.308c-3.44-12.68-8.853-23.606-16.219-32.668C147.036 9.607 125.202.195 97.07 0h-.113C68.882.195 47.292 9.643 32.788 28.08 19.882 44.485 13.224 67.315 13.001 96v.027c.223 28.685 6.881 51.515 19.787 67.92 14.504 18.437 36.094 27.885 64.174 28.08h.113c24.986-.172 42.647-6.713 57.219-21.274 18.963-18.929 18.392-42.531 12.14-57.037-4.484-10.454-13.033-18.956-24.897-24.728Zm-43.46 40.31c-10.446.571-21.287-4.104-21.82-14.135-.397-7.442 5.296-15.746 22.461-16.735 1.966-.113 3.895-.169 5.79-.169 6.235 0 12.068.606 17.37 1.765-1.978 24.702-13.58 28.713-23.8 29.274Z" />
    </svg>
  );
}

function PinterestIcon() {
  return (
    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg">
      <path d="M12 0C5.373 0 0 5.373 0 12c0 5.084 3.163 9.426 7.627 11.174-.105-.949-.2-2.405.042-3.441.218-.937 1.407-5.965 1.407-5.965s-.359-.719-.359-1.782c0-1.668.967-2.914 2.171-2.914 1.023 0 1.518.769 1.518 1.69 0 1.029-.655 2.568-.994 3.995-.283 1.194.599 2.169 1.777 2.169 2.133 0 3.772-2.249 3.772-5.495 0-2.873-2.064-4.882-5.012-4.882-3.414 0-5.418 2.561-5.418 5.207 0 1.031.397 2.138.893 2.738a.36.36 0 0 1 .083.345l-.333 1.36c-.053.22-.174.267-.402.161-1.499-.698-2.436-2.889-2.436-4.649 0-3.785 2.75-7.262 7.929-7.262 4.163 0 7.398 2.967 7.398 6.931 0 4.136-2.607 7.464-6.227 7.464-1.216 0-2.359-.632-2.75-1.378l-.748 2.853c-.271 1.043-1.002 2.35-1.492 3.146C9.57 23.812 10.763 24 12 24c6.627 0 12-5.373 12-12S18.627 0 12 0z" />
    </svg>
  );
}

function socialIconNode(icon: string | null) {
  const key = String(icon ?? "").toLowerCase();
  if (key === "youtube") return <Youtube className="w-4 h-4" />;
  if (key === "linkedin") return <Linkedin className="w-4 h-4" />;
  if (key === "threads") return <ThreadsIcon />;
  if (key === "pinterest") return <PinterestIcon />;
  return <Instagram className="w-4 h-4" />;
}

function FooterNavLink({ label, url }: { label: string; url: string }) {
  const trimmed = url.trim();
  const isInternal = trimmed.startsWith("/");
  const className = "text-[0.8125rem] text-white/45 hover:text-white transition-colors duration-200";

  if (isInternal) {
    return (
      <Link to={trimmed} className={className}>
        {label}
      </Link>
    );
  }

  return (
    <a href={trimmed || "#"} className={className}>
      {label}
    </a>
  );
}

function AuthFooterLink({ label, url }: { label: string; url: string }) {
  const trimmed = url.trim();
  if (trimmed.startsWith("/")) {
    return (
      <Link to={trimmed} className="flex items-center gap-2 text-[0.8125rem] text-white/45 hover:text-purple-glow transition-colors duration-200">
        <User className="w-3.5 h-3.5" /> {label}
      </Link>
    );
  }
  return (
    <a href={trimmed || "#"} className="flex items-center gap-2 text-[0.8125rem] text-white/45 hover:text-purple-glow transition-colors duration-200">
      <User className="w-3.5 h-3.5" /> {label}
    </a>
  );
}

export function Footer() {
  const [exploreCats, setExploreCats] = useState<Category[]>([]);
  const [settings, setSettings] = useState<FooterSettingsData>(FALLBACK_SETTINGS);
  const [grouped, setGrouped] = useState<FooterGrouped>({
    company: [],
    legal: [],
    auth: [],
    social: [],
  });

  useEffect(() => {
    (async () => {
      try {
        const res = await API.get("/footer-settings");
        if (res.data?.success && res.data.settings) {
          const s = res.data.settings;
          setSettings({
            brand_description: String(s.brand_description ?? FALLBACK_SETTINGS.brand_description),
            logo_url: s.logo_url != null ? String(s.logo_url) : null,
            email: String(s.email ?? FALLBACK_SETTINGS.email),
            phone: String(s.phone ?? FALLBACK_SETTINGS.phone),
            corporate_office_label: String(s.corporate_office_label ?? FALLBACK_SETTINGS.corporate_office_label),
            corporate_office_address: String(s.corporate_office_address ?? FALLBACK_SETTINGS.corporate_office_address),
            branch_office_label: String(s.branch_office_label ?? FALLBACK_SETTINGS.branch_office_label),
            branch_office_address: String(s.branch_office_address ?? FALLBACK_SETTINGS.branch_office_address),
            copyright_text: String(s.copyright_text ?? FALLBACK_SETTINGS.copyright_text),
            developer_name: String(s.developer_name ?? FALLBACK_SETTINGS.developer_name),
            developer_url: s.developer_url != null ? String(s.developer_url) : null,
            show_explore_categories: s.show_explore_categories !== false,
          });
        }
        if (res.data?.grouped) {
          setGrouped({
            company: Array.isArray(res.data.grouped.company) ? res.data.grouped.company : [],
            legal: Array.isArray(res.data.grouped.legal) ? res.data.grouped.legal : [],
            auth: Array.isArray(res.data.grouped.auth) ? res.data.grouped.auth : [],
            social: Array.isArray(res.data.grouped.social) ? res.data.grouped.social : [],
          });
        }
      } catch {
        /* keep fallbacks */
      }
    })();
  }, []);

  useEffect(() => {
    if (!settings.show_explore_categories) {
      setExploreCats([]);
      return;
    }
    (async () => {
      try {
        const res = await API.get("/categories");
        const rows = res.data?.categories;
        if (!Array.isArray(rows) || rows.length === 0) {
          setExploreCats([]);
          return;
        }
        setExploreCats(mapApiCategoriesToUi(rows));
      } catch {
        setExploreCats([]);
      }
    })();
  }, [settings.show_explore_categories]);

  const logoSrc = settings.logo_url
    ? resolvePoolMediaUrl(settings.logo_url)
    : defaultFooterLogo;

  return (
    <footer className="bg-purple-deep text-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-16 pb-10">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10 lg:gap-8">
          <div>
            <Link to="/" className="inline-block mb-5">
              <img src={logoSrc} alt="GoGatherHub" loading="lazy" className="h-14 w-auto object-contain" />
            </Link>
            <p className="text-[0.8125rem] text-white/45 mb-6 leading-relaxed">
              {settings.brand_description}
            </p>
            {grouped.social.length > 0 && (
              <div className="flex flex-wrap gap-2.5">
                {grouped.social.map((item) => (
                  <a
                    key={`${item.label}-${item.url}`}
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={item.label}
                    className="w-9 h-9 rounded-lg bg-white/6 border border-white/10 flex items-center justify-center hover:bg-purple-vibrant/30 hover:border-purple-glow/40 hover:text-purple-glow transition-all duration-300"
                  >
                    {socialIconNode(item.icon)}
                  </a>
                ))}
              </div>
            )}
          </div>

          <div>
            <h4 className="text-[0.75rem] uppercase tracking-[0.15em] text-purple-glow mb-5" style={{ fontWeight: 600 }}>
              Company
            </h4>
            <ul className="space-y-3">
              {grouped.company.map((item) => (
                <li key={`${item.label}-${item.url}`}>
                  <FooterNavLink label={item.label} url={item.url} />
                </li>
              ))}
            </ul>
            {grouped.auth.length > 0 && (
              <div className="mt-6 pt-5 border-t border-white/8 space-y-2.5">
                {grouped.auth.map((item) => (
                  <AuthFooterLink key={`${item.label}-${item.url}`} label={item.label} url={item.url} />
                ))}
              </div>
            )}
          </div>

          {settings.show_explore_categories && (
            <div>
              <h4 className="text-[0.75rem] uppercase tracking-[0.15em] text-purple-glow mb-5" style={{ fontWeight: 600 }}>
                Explore
              </h4>
              <ul className="space-y-3">
                {exploreCats.length === 0 ? (
                  <li className="text-[0.8125rem] text-white/35">Loading categories…</li>
                ) : (
                  exploreCats.map((cat) => (
                    <li key={cat.id}>
                      <Link
                        to={buildEventsCategoryPathFromStoredCity(cat.id)}
                        className="text-[0.8125rem] text-white/45 hover:text-white transition-colors duration-200"
                      >
                        {cat.name}
                      </Link>
                    </li>
                  ))
                )}
              </ul>
            </div>
          )}

          <div>
            <h4 className="text-[0.75rem] uppercase tracking-[0.15em] text-purple-glow mb-5" style={{ fontWeight: 600 }}>
              Get in Touch
            </h4>
            <ul className="space-y-3.5">
              {settings.email && (
                <li className="flex items-center gap-2.5 text-[0.8125rem] text-white/45">
                  <Mail className="w-4 h-4 text-purple-glow/60 shrink-0" /> {settings.email}
                </li>
              )}
              {settings.phone && (
                <li className="flex items-center gap-2.5 text-[0.8125rem] text-white/45">
                  <Phone className="w-4 h-4 text-purple-glow/60 shrink-0" /> {settings.phone}
                </li>
              )}
              {(settings.corporate_office_address || settings.branch_office_address) && (
                <li className="flex items-start gap-2.5 text-[0.8125rem] text-white/45">
                  <MapPin className="w-4 h-4 text-purple-glow/60 mt-0.5 shrink-0" />
                  <span>
                    {settings.corporate_office_address && (
                      <>
                        <span className="block text-white/60 font-medium mb-0.5">{settings.corporate_office_label}</span>
                        {settings.corporate_office_address}
                      </>
                    )}
                    {settings.branch_office_address && (
                      <>
                        <span className="block text-white/60 font-medium mt-2 mb-0.5">{settings.branch_office_label}</span>
                        {settings.branch_office_address}
                      </>
                    )}
                  </span>
                </li>
              )}
            </ul>
          </div>
        </div>

        <div className="border-t border-white/8 mt-12 pt-7 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="text-center sm:text-left">
            <p className="text-[0.75rem] text-white/25">{settings.copyright_text}</p>
            {settings.developer_name && (
              <p className="text-[0.75rem] text-white/20 mt-0.5">
                Design &amp; Developed by{" "}
                {settings.developer_url ? (
                  <a
                    href={settings.developer_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-purple-glow/50 font-medium hover:text-purple-glow/70"
                  >
                    {settings.developer_name}
                  </a>
                ) : (
                  <span className="text-purple-glow/50 font-medium">{settings.developer_name}</span>
                )}
              </p>
            )}
          </div>
          {grouped.legal.length > 0 && (
            <div className="flex flex-wrap justify-center gap-6">
              {grouped.legal.map((item) => {
                const trimmed = item.url.trim();
                const className = "text-[0.75rem] text-white/25 hover:text-white/50 transition-colors";
                return trimmed.startsWith("/") ? (
                  <Link key={`${item.label}-${item.url}`} to={trimmed} className={className}>
                    {item.label}
                  </Link>
                ) : (
                  <a key={`${item.label}-${item.url}`} href={trimmed || "#"} className={className}>
                    {item.label}
                  </a>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </footer>
  );
}
