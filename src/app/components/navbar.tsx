import { useState, useRef, useEffect, useMemo } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import headerLogo from "../../assests/book-ggh-logo.png";
import {
  MapPin,
  Menu,
  X,
  User,
  LogOut,
  Tag,
} from "lucide-react";
import type { Category } from "../data";
import API from "../../api/api";
import { mapApiCategoriesToUi } from "../utils/categoriesApi";
import { getStoredSelectedCity, requestCitySelectModal, SELECTED_CITY_CHANGE_EVENT } from "../utils/selectedCity";
import { buildEventsCategoryPathFromStoredCity } from "../utils/eventsPath";

const OFFER_TOP_BAR_TEXT =
  "Flat 20% off on water parks & events — Limited time offer! Grab your deal today.";

function slugifyCityName(name: string): string {
  return String(name ?? "")
    .trim()
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [categoriesOpen, setCategoriesOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [selectedCity, setSelectedCity] = useState(() => getStoredSelectedCity() ?? "");
  const [apiCategories, setApiCategories] = useState<Category[]>([]);
  const [categoriesLoading, setCategoriesLoading] = useState(true);
  const [currentUser, setCurrentUser] = useState<{
    name: string;
    role?: string;
    profileImage?: string | null;
  } | null>(null);
  const isCustomer = currentUser?.role === "customer";
  const location = useLocation();
  const navigate = useNavigate();
  const categoriesRef = useRef<HTMLDivElement>(null);
  const accountRef = useRef<HTMLDivElement>(null);
  const selectedCityRef = useRef(selectedCity);
  selectedCityRef.current = selectedCity;
  const categoriesLinks = useMemo(
    () =>
      apiCategories.map((cat) => ({
        label: cat.name,
        path: buildEventsCategoryPathFromStoredCity(cat.id),
      })),
    [apiCategories],
  );

  const isActive = (path: string) => {
    if (path === "/offers") return location.pathname === "/offers";
    if (path === "/events" && !path.includes("?")) return location.pathname === "/events" && !location.search;
    if (path.includes("?")) return location.pathname + location.search === path;
    return location.pathname === path;
  };

  /** Listing routes: keep /events/:segment aligned with the chosen city (also used from mobile menu). */
  const navigateEventsAfterCityChange = (prevCity: string, city: string) => {
    if (location.pathname !== "/events" && !location.pathname.startsWith("/events/")) return;
    const params = new URLSearchParams(location.search);
    params.set("city", city);
    const nextSlug = slugifyCityName(city);
    const prevSlug = slugifyCityName(prevCity);
    const rawSegment = location.pathname.startsWith("/events/")
      ? decodeURIComponent(location.pathname.slice("/events/".length))
      : "";

    let nextSegment = "";
    if (rawSegment) {
      if (prevSlug && rawSegment === prevSlug) {
        nextSegment = nextSlug;
      } else if (
        prevSlug &&
        rawSegment.endsWith(`-${prevSlug}`) &&
        rawSegment.length > prevSlug.length + 1
      ) {
        nextSegment = `${rawSegment.slice(0, -(prevSlug.length + 1))}-${nextSlug}`;
      } else {
        nextSegment = nextSlug;
      }
    } else {
      nextSegment = nextSlug;
    }

    const qs = params.toString();
    navigate(`/events/${encodeURIComponent(nextSegment)}${qs ? `?${qs}` : ""}`, { replace: true });
  };

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (
        categoriesRef.current &&
        !categoriesRef.current.contains(e.target as Node)
      ) {
        setCategoriesOpen(false);
      }
      if (accountRef.current && !accountRef.current.contains(e.target as Node)) {
        setAccountOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  useEffect(() => {
    const syncCity = (e: Event) => {
      const next =
        (e as CustomEvent<{ city?: string }>).detail?.city ??
        getStoredSelectedCity() ??
        "";
      const prev = selectedCityRef.current;
      setSelectedCity(next);
      if (next && prev && prev !== next) {
        navigateEventsAfterCityChange(prev, next);
      }
    };
    window.addEventListener(SELECTED_CITY_CHANGE_EVENT, syncCity);
    return () => window.removeEventListener(SELECTED_CITY_CHANGE_EVENT, syncCity);
  }, [location.pathname, location.search, navigate]);

  useEffect(() => {
    const readUser = () => {
      try {
        const token = localStorage.getItem("token");
        const rawUser = localStorage.getItem("user");
        if (!token || !rawUser) {
          setCurrentUser(null);
          return;
        }
        const parsed = JSON.parse(rawUser) as {
          name?: string;
          role?: string;
          profileImage?: string | null;
        };
        if (!parsed?.name) {
          setCurrentUser(null);
          return;
        }
        setCurrentUser({
          name: parsed.name,
          role: parsed.role,
          profileImage: parsed.profileImage || null,
        });
      } catch {
        setCurrentUser(null);
      }
    };

    readUser();
    const onStorage = () => readUser();
    const onVisibility = () => {
      if (document.visibilityState === "visible") readUser();
    };
    window.addEventListener("storage", onStorage);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("storage", onStorage);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    setCurrentUser(null);
    setAccountOpen(false);
    navigate("/");
  };

  const userInitials = currentUser?.name
    .split(" ")
    .map((part) => part[0]?.toUpperCase() || "")
    .join("")
    .slice(0, 2);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await API.get("/categories");
        const rows = res.data?.categories;
        if (!cancelled) {
          if (Array.isArray(rows) && rows.length > 0) {
            setApiCategories(mapApiCategoriesToUi(rows));
          } else {
            setApiCategories([]);
          }
        }
      } catch {
        if (!cancelled) setApiCategories([]);
      } finally {
        if (!cancelled) setCategoriesLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <header className="sticky top-0 z-50">
      {/* Mobile offer strip — above main header */}
      <div className="md:hidden bg-gradient-to-r from-primary to-purple-glow text-white border-b border-white/10 text-[0.6875rem]">
        <div className="max-w-7xl mx-auto px-3 flex items-center gap-2 h-9">
          <div className="flex-1 min-w-0 overflow-hidden">
            <div className="flex w-max animate-offer-marquee whitespace-nowrap">
              <span className="pr-8" style={{ fontWeight: 500 }}>
                {OFFER_TOP_BAR_TEXT}
              </span>
              <span className="pr-8" aria-hidden="true" style={{ fontWeight: 500 }}>
                {OFFER_TOP_BAR_TEXT}
              </span>
            </div>
          </div>
          <Link
            to="/offers"
            className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white text-primary text-[0.625rem] hover:bg-white/90 transition-colors"
            style={{ fontWeight: 700, letterSpacing: "0.02em" }}
          >
            <Tag className="w-3 h-3" />
            Offers
          </Link>
        </div>
      </div>

      <nav className="bg-white/85 backdrop-blur-xl border-b border-primary/8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-[4.25rem]">
            {/* Logo */}
            <Link to="/" className="flex items-center gap-2.5 flex-shrink-0">
              {/* <div className="w-9 h-9 bg-gradient-to-br from-primary to-purple-glow rounded-xl flex items-center justify-center shadow-md shadow-primary/20"> */}
              <img src={headerLogo} alt="GoGatherHub-Logo" height={48} loading="eager" decoding="async" fetchPriority="high" className="h-8 md:h-12 w-auto object-contain" />
              {/* <Ticket className="w-5 h-5 text-white" /> */}
              {/* </div> */}
              {/* <span className="text-[1.25rem] text-foreground tracking-tight" style={{ fontWeight: 700 }}> */}
              {/* Local<span className="text-primary">Buzz</span> */}
              {/* </span> */}
            </Link>

            {/* Desktop Nav */}
            <div className="hidden md:flex items-center gap-1">
              {[
                { label: "Home", path: "/" },
                { label: "About", path: "/about" },
                { label: "Blog", path: "/blog" },
              ].map((link) => (
                <Link
                  key={link.label}
                  to={link.path}
                  className={`px-4 py-2 rounded-lg text-[0.8125rem] transition-all duration-200 ${isActive(link.path)
                    ? "text-primary bg-primary/8"
                    : "text-muted-foreground hover:text-primary hover:bg-primary/5"
                    }`}
                  style={{ fontWeight: 500, letterSpacing: "0.01em" }}
                >
                  {link.label}
                </Link>
              ))}

              <div className="relative" ref={categoriesRef}>
                <button
                  type="button"
                  onClick={() => setCategoriesOpen((prev) => !prev)}
                  className={`px-4 py-2 rounded-lg text-[0.8125rem] transition-all duration-200 ${location.pathname.startsWith("/events")
                    ? "text-primary bg-primary/8"
                    : "text-muted-foreground hover:text-primary hover:bg-primary/5"
                    }`}
                  style={{ fontWeight: 500, letterSpacing: "0.01em" }}
                  aria-haspopup="menu"
                  aria-expanded={categoriesOpen}
                >
                  Categories
                </button>

                {categoriesOpen && (
                  <div className="absolute left-0 top-full mt-2 bg-white rounded-xl shadow-xl shadow-primary/10 border border-border py-1.5 min-w-[220px] z-50">
                    <div className="max-h-72 overflow-y-auto overscroll-contain">
                      {categoriesLoading ? (
                        <div
                          className="px-4 py-2.5 text-[0.8125rem] text-muted-foreground"
                          style={{ fontWeight: 500 }}
                        >
                          Loading...
                        </div>
                      ) : categoriesLinks.length === 0 ? (
                        <div
                          className="px-4 py-2.5 text-[0.8125rem] text-muted-foreground"
                          style={{ fontWeight: 500 }}
                        >
                          No categories
                        </div>
                      ) : (
                        categoriesLinks.map((cat) => (
                          <Link
                            key={cat.path}
                            to={cat.path}
                            onClick={() => setCategoriesOpen(false)}
                            className="block px-4 py-2.5 text-[0.8125rem] text-foreground hover:bg-primary/5 transition-colors"
                            style={{ fontWeight: 500 }}
                          >
                            {cat.label}
                          </Link>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Right */}
            <div className="flex items-center gap-2">
              <Link
                to="/offers"
                className={`hidden md:inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-2 rounded-full text-[0.75rem] sm:text-[0.8125rem] transition-all shrink-0 ${isActive("/offers")
                  ? "bg-gradient-to-r from-primary to-purple-glow text-white shadow-md shadow-primary/25"
                  : "bg-primary/10 text-primary hover:bg-gradient-to-r hover:from-primary hover:to-purple-glow hover:text-white hover:shadow-md hover:shadow-primary/20"
                  }`}
                style={{ fontWeight: 600, letterSpacing: "0.02em" }}
              >
                <Tag className="w-3.5 h-3.5" />
                <span>Offers</span>
              </Link>

              {/* City Selector */}
              <div>
                <button
                  type="button"
                  onClick={() => requestCitySelectModal()}
                  className="flex items-center gap-1.5 text-[0.8125rem] text-foreground hover:text-primary transition-colors px-3 py-2 rounded-lg hover:bg-primary/5 max-w-[9.5rem] sm:max-w-[10.5rem]"
                  style={{ fontWeight: 500 }}
                >
                  <MapPin className="w-3.5 h-3.5 text-primary flex-shrink-0" />
                  <span className="truncate">{selectedCity || "Select City"}</span>
                </button>
              </div>

              {/* Auth */}
              {!currentUser ? (
                <div className="hidden md:flex items-center gap-2">
                  <Link
                    to="/login/customer"
                    className="px-3 py-2 rounded-lg text-[0.8125rem] text-muted-foreground hover:text-primary hover:bg-primary/5 transition-colors"
                    style={{ fontWeight: 500 }}
                  >
                    Login
                  </Link>
                  <Link
                    to="/register/customer"
                    className="px-3.5 py-2 rounded-lg text-[0.8125rem] bg-gradient-to-r from-primary to-purple-glow text-white hover:shadow-lg hover:shadow-primary/20 transition-all"
                    style={{ fontWeight: 600 }}
                  >
                    Register
                  </Link>
                </div>
              ) : (
                <div className="relative hidden md:flex items-center gap-1" ref={accountRef}>
                  {isCustomer ? (
                    <>
                      <Link
                        to="/profile"
                        className="flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-primary/5 transition-colors max-w-[200px]"
                      >
                        {currentUser.profileImage ? (
                          <img
                            src={currentUser.profileImage}
                            alt={currentUser.name}
                            loading="lazy"
                            className="w-8 h-8 rounded-full object-cover border border-border/70 shrink-0"
                          />
                        ) : (
                          <div
                            className="w-8 h-8 rounded-full bg-primary/10 text-primary border border-primary/20 flex items-center justify-center text-[0.6875rem] shrink-0"
                            style={{ fontWeight: 700 }}
                          >
                            {userInitials || "U"}
                          </div>
                        )}
                        <span className="text-[0.8125rem] text-foreground truncate" style={{ fontWeight: 600 }}>
                          {currentUser.name}
                        </span>
                      </Link>
                      <button
                        type="button"
                        onClick={handleLogout}
                        className="p-2 rounded-lg hover:bg-primary/5 transition-colors text-muted-foreground hover:text-foreground"
                        title="Logout"
                        aria-label="Logout"
                      >
                        <LogOut className="w-4 h-4" />
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => setAccountOpen((prev) => !prev)}
                        className="flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-primary/5 transition-colors"
                      >
                        {currentUser.profileImage ? (
                          <img
                            src={currentUser.profileImage}
                            alt={currentUser.name}
                            loading="lazy"
                            className="w-8 h-8 rounded-full object-cover border border-border/70"
                          />
                        ) : (
                          <div className="w-8 h-8 rounded-full bg-primary/10 text-primary border border-primary/20 flex items-center justify-center text-[0.6875rem]" style={{ fontWeight: 700 }}>
                            {userInitials || "U"}
                          </div>
                        )}
                        <span className="text-[0.8125rem] text-foreground max-w-[110px] truncate" style={{ fontWeight: 600 }}>
                          {currentUser.name}
                        </span>
                      </button>
                      {accountOpen && (
                        <div className="absolute right-0 top-full mt-2 bg-white rounded-xl shadow-xl shadow-primary/10 border border-border py-1.5 min-w-[170px] z-50">
                          <button
                            type="button"
                            onClick={handleLogout}
                            className="w-full text-left px-4 py-2.5 text-[0.8125rem] text-foreground hover:bg-primary/5 transition-colors flex items-center gap-2"
                            style={{ fontWeight: 500 }}
                          >
                            <LogOut className="w-3.5 h-3.5" /> Logout
                          </button>
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}

              <button
                className="md:hidden p-2.5 rounded-lg hover:bg-primary/5 transition-colors"
                onClick={() => setMobileOpen(!mobileOpen)}
              >
                {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Menu */}
        {mobileOpen && (
          <div className="md:hidden bg-white/98 backdrop-blur-xl border-t border-border">
            <div className="px-4 py-4 space-y-1">
              <Link
                to="/"
                onClick={() => setMobileOpen(false)}
                className={`block px-4 py-3 rounded-xl text-[0.9375rem] transition-colors ${location.pathname === "/" ? "bg-primary/8 text-primary" : "text-muted-foreground hover:bg-primary/5"
                  }`}
                style={{ fontWeight: 500 }}
              >
                Home
              </Link>
              <Link
                to="/about"
                onClick={() => setMobileOpen(false)}
                className={`block px-4 py-3 rounded-xl text-[0.9375rem] transition-colors ${location.pathname === "/about" ? "bg-primary/8 text-primary" : "text-muted-foreground hover:bg-primary/5"
                  }`}
                style={{ fontWeight: 500 }}
              >
                About
              </Link>
              <Link
                to="/blog"
                onClick={() => setMobileOpen(false)}
                className={`block px-4 py-3 rounded-xl text-[0.9375rem] transition-colors ${location.pathname.startsWith("/blog") ? "bg-primary/8 text-primary" : "text-muted-foreground hover:bg-primary/5"
                  }`}
                style={{ fontWeight: 500 }}
              >
                Blog
              </Link>

              <div className="px-4 py-2">
                <p className="text-[0.6875rem] text-muted-foreground uppercase tracking-wider mb-2" style={{ fontWeight: 600 }}>
                  Categories
                </p>
                <div className="max-h-56 overflow-y-auto overscroll-contain space-y-1 pr-1">
                  {categoriesLoading ? (
                    <p className="py-2 text-[0.875rem] text-muted-foreground">Loading...</p>
                  ) : categoriesLinks.length === 0 ? (
                    <p className="py-2 text-[0.875rem] text-muted-foreground">No categories</p>
                  ) : (
                    categoriesLinks.map((link) => (
                      <Link
                        key={link.path}
                        to={link.path}
                        onClick={() => setMobileOpen(false)}
                        className={`block px-4 py-3 rounded-xl text-[0.9375rem] transition-colors ${isActive(link.path) ? "bg-primary/8 text-primary" : "text-muted-foreground hover:bg-primary/5"
                          }`}
                        style={{ fontWeight: 500 }}
                      >
                        {link.label}
                      </Link>
                    ))
                  )}
                </div>
              </div>
              <div className="px-4 py-2">
                <p className="text-[0.6875rem] text-muted-foreground uppercase tracking-wider mb-2" style={{ fontWeight: 600 }}>Your city</p>
                <button
                  type="button"
                  onClick={() => {
                    requestCitySelectModal();
                    setMobileOpen(false);
                  }}
                  className="w-full flex items-center gap-2 px-4 py-3 rounded-xl border border-border/60 bg-secondary/30 text-[0.875rem] text-foreground hover:border-primary/30 transition-colors"
                  style={{ fontWeight: 600 }}
                >
                  <MapPin className="w-4 h-4 text-primary shrink-0" />
                  <span className="truncate">{selectedCity || "Select City"}</span>
                </button>
              </div>
              <div className="pt-3 border-t border-border mt-3 px-1">
                {!currentUser ? (
                  <div className="space-y-1.5">
                    <Link
                      to="/login/customer"
                      onClick={() => setMobileOpen(false)}
                      className="flex items-center justify-center gap-2 text-[0.8125rem] text-muted-foreground hover:text-primary px-4 py-2.5 rounded-lg hover:bg-primary/5 transition-colors"
                      style={{ fontWeight: 500 }}
                    >
                      <User className="w-3.5 h-3.5" /> Login
                    </Link>
                    <Link
                      to="/register/customer"
                      onClick={() => setMobileOpen(false)}
                      className="flex items-center justify-center gap-2 text-[0.8125rem] text-white px-4 py-2.5 rounded-lg bg-gradient-to-r from-primary to-purple-glow transition-colors"
                      style={{ fontWeight: 600 }}
                    >
                      Register
                    </Link>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {isCustomer ? (
                      <Link
                        to="/profile"
                        onClick={() => setMobileOpen(false)}
                        className="flex items-center gap-2 px-4 py-2 rounded-xl hover:bg-primary/5 transition-colors"
                      >
                        {currentUser.profileImage ? (
                          <img
                            src={currentUser.profileImage}
                            alt={currentUser.name}
                            loading="lazy"
                            className="w-8 h-8 rounded-full object-cover border border-border/70"
                          />
                        ) : (
                          <div className="w-8 h-8 rounded-full bg-primary/10 text-primary border border-primary/20 flex items-center justify-center text-[0.6875rem]" style={{ fontWeight: 700 }}>
                            {userInitials || "U"}
                          </div>
                        )}
                        <div className="flex-1 min-w-0">
                          <span className="text-[0.8125rem] text-foreground block" style={{ fontWeight: 600 }}>
                            {currentUser.name}
                          </span>
                          <span className="text-[0.75rem] text-primary" style={{ fontWeight: 600 }}>
                            View profile
                          </span>
                        </div>
                      </Link>
                    ) : (
                      <div className="flex items-center gap-2 px-4 py-2">
                        {currentUser.profileImage ? (
                          <img
                            src={currentUser.profileImage}
                            alt={currentUser.name}
                            loading="lazy"
                            className="w-8 h-8 rounded-full object-cover border border-border/70"
                          />
                        ) : (
                          <div className="w-8 h-8 rounded-full bg-primary/10 text-primary border border-primary/20 flex items-center justify-center text-[0.6875rem]" style={{ fontWeight: 700 }}>
                            {userInitials || "U"}
                          </div>
                        )}
                        <span className="text-[0.8125rem] text-foreground" style={{ fontWeight: 600 }}>
                          {currentUser.name}
                        </span>
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        handleLogout();
                        setMobileOpen(false);
                      }}
                      className="w-full flex items-center justify-center gap-2 text-[0.8125rem] text-muted-foreground hover:text-primary px-4 py-2.5 rounded-lg hover:bg-primary/5 transition-colors"
                      style={{ fontWeight: 500 }}
                    >
                      <LogOut className="w-3.5 h-3.5" /> Logout
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </nav>
    </header>
  );
}