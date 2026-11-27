import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import { motion } from "motion/react";
import { SocialMetaHelmet } from "../components/SocialMetaHelmet";
import { toast } from "sonner";
import { ArrowRight, Clock, Tag, Percent, Zap, Star, Gift } from "lucide-react";
import API from "../../api/api";
import { resolvePoolMediaUrl } from "../utils/poolEvents";

type OffersPageSettings = {
  hero_badge: string;
  hero_title_prefix: string;
  hero_title_highlight: string;
  hero_title_suffix: string;
  hero_subtitle: string;
  stat_1_suffix: string;
  stat_2_label: string;
  stat_3_label: string;
  bottom_title: string;
  bottom_subtitle: string;
  notify_button_label: string;
};

type OfferCard = {
  id: number;
  eventId: string;
  title: string;
  description: string;
  discount: string;
  originalPrice: number;
  price: number;
  validity: string;
  badge: string;
  code: string;
  category: string;
  image: string;
};

const DEFAULT_SETTINGS: OffersPageSettings = {
  hero_badge: "EXCLUSIVE DEALS",
  hero_title_prefix: "Unbeatable",
  hero_title_highlight: "Offers",
  hero_title_suffix: "& Deals",
  hero_subtitle:
    "Save big on premium experiences. Limited-time deals you don't want to miss.",
  stat_1_suffix: "Active Offers",
  stat_2_label: "Up to 40% Off",
  stat_3_label: "Instant Apply",
  bottom_title: "Don't Miss Out!",
  bottom_subtitle:
    "New deals are added every week. Sign up to get notified about exclusive offers and early bird discounts.",
  notify_button_label: "Notify Me",
};

export function OffersPage() {
  const [notifyEmail, setNotifyEmail] = useState("");
  const [loading, setLoading] = useState(true);
  const [settings, setSettings] = useState<OffersPageSettings>(DEFAULT_SETTINGS);
  const [offers, setOffers] = useState<OfferCard[]>([]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const res = await API.get("/offers-page");
        if (cancelled) return;
        const rawSettings = res.data?.settings;
        if (rawSettings) {
          setSettings({ ...DEFAULT_SETTINGS, ...rawSettings });
        }
        const rows = Array.isArray(res.data?.offers) ? res.data.offers : [];
        setOffers(
          rows.map((row: Record<string, unknown>) => ({
            id: Number(row.id),
            eventId: String(row.eventId ?? ""),
            title: String(row.title ?? ""),
            description: String(row.description ?? ""),
            discount: String(row.discount ?? ""),
            originalPrice: Number(row.originalPrice) || 0,
            price: Number(row.price) || 0,
            validity: String(row.validity ?? ""),
            badge: String(row.badge ?? ""),
            code: String(row.code ?? ""),
            category: String(row.category ?? ""),
            image: resolvePoolMediaUrl(String(row.image ?? "")),
          })),
        );
      } catch {
        if (!cancelled) {
          setSettings(DEFAULT_SETTINGS);
          setOffers([]);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const statLabels = useMemo(
    () => [
      { icon: Tag, label: `${offers.length} ${settings.stat_1_suffix}`.trim(), color: "text-primary" },
      { icon: Percent, label: settings.stat_2_label, color: "text-purple-glow" },
      { icon: Zap, label: settings.stat_3_label, color: "text-green-500" },
    ],
    [offers.length, settings],
  );

  const handleNotify = () => {
    if (!notifyEmail || !notifyEmail.includes("@")) {
      toast.error("Please enter a valid email address");
      return;
    }
    toast.success("You'll be notified about new offers!");
    setNotifyEmail("");
  };

  return (
    <div className="min-h-screen bg-background">
      <SocialMetaHelmet
        title="Offers & deals | GoGatherHub"
        description={settings.hero_subtitle || DEFAULT_SETTINGS.hero_subtitle}
        path="/offers"
        image={offers[0]?.image}
        keywords="GoGatherHub, offers, deals, discounts, events, tickets"
        ogType="website"
        twitterImageAlt="GoGatherHub offers and deals"
      />
      <section className="relative bg-gradient-to-br from-purple-deep via-primary to-purple-glow overflow-hidden">
        <div className="absolute inset-0">
          <motion.div className="absolute top-10 right-[15%] w-80 h-80 bg-purple-glow/10 rounded-full blur-[100px]" animate={{ scale: [1, 1.15, 1] }} transition={{ duration: 5, repeat: Infinity }} />
          <motion.div className="absolute bottom-5 left-[10%] w-72 h-72 bg-white/5 rounded-full blur-[80px]" animate={{ y: [0, -20, 0] }} transition={{ duration: 7, repeat: Infinity }} />
        </div>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 md:py-20 relative z-10">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }} className="text-center max-w-2xl mx-auto">
            <div className="inline-flex items-center gap-2 bg-white/10 backdrop-blur-sm text-purple-glow px-4 py-1.5 rounded-full mb-6 text-[0.75rem] border border-white/10" style={{ fontWeight: 600, letterSpacing: "0.05em" }}>
              <Gift className="w-3.5 h-3.5" /> {settings.hero_badge}
            </div>
            <h1 className="text-[2rem] md:text-[2.75rem] text-white mb-4" style={{ fontFamily: "'Playfair Display', serif", fontWeight: 400 }}>
              {settings.hero_title_prefix}{" "}
              <span className="text-white underline decoration-violet-300 decoration-4 underline-offset-4" style={{ fontWeight: 600 }}>
                {settings.hero_title_highlight}
              </span>{" "}
              {settings.hero_title_suffix}
            </h1>
            <p className="text-white/70 text-[0.9375rem] max-w-md mx-auto" style={{ fontWeight: 300 }}>
              {settings.hero_subtitle}
            </p>
          </motion.div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="flex flex-wrap justify-center gap-6 mb-12">
          {statLabels.map(({ icon: Icon, label, color }) => (
            <div key={label} className="flex items-center gap-2 bg-card border border-border rounded-xl px-4 py-2.5">
              <Icon className={`w-4 h-4 ${color}`} />
              <span className="text-[0.8125rem] text-foreground" style={{ fontWeight: 600 }}>{label}</span>
            </div>
          ))}
        </div>

        {loading ? (
          <p className="text-center text-[0.875rem] text-muted-foreground py-16">Loading offers…</p>
        ) : offers.length === 0 ? (
          <p className="text-center text-[0.875rem] text-muted-foreground py-16">
            No offers available right now. Check back soon!
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {offers.map((offer, i) => (
              <motion.div
                key={offer.id}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.08, duration: 0.5 }}
                whileHover={{ y: -6 }}
                className="group"
              >
                <div className="bg-card rounded-xl border border-border overflow-hidden hover:border-primary/20 hover:shadow-xl hover:shadow-primary/8 transition-all duration-500">
                  <div className="relative h-48 overflow-hidden">
                    <img src={offer.image} alt={offer.title} loading="lazy" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700" />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent" />

                    {offer.badge ? (
                      <div className="absolute top-3.5 left-3.5">
                        <span className="px-2.5 py-1 bg-gradient-to-r from-primary to-purple-glow text-white rounded-lg text-[0.6875rem] shadow-md" style={{ fontWeight: 700 }}>
                          {offer.badge}
                        </span>
                      </div>
                    ) : null}

                    {offer.discount ? (
                      <div className="absolute top-3.5 right-3.5">
                        <span className="px-3 py-1.5 bg-gradient-to-r from-primary to-purple-glow text-white rounded-lg text-[0.8125rem] shadow-md shadow-primary/30" style={{ fontWeight: 800 }}>
                          {offer.discount}
                        </span>
                      </div>
                    ) : null}

                    {offer.category ? (
                      <div className="absolute bottom-3.5 left-3.5">
                        <span className="px-2.5 py-1 bg-white/15 backdrop-blur-md text-white rounded-lg text-[0.6875rem] border border-white/10" style={{ fontWeight: 500 }}>
                          {offer.category}
                        </span>
                      </div>
                    ) : null}
                  </div>

                  <div className="p-5">
                    <h3 className="text-[1rem] text-foreground mb-2" style={{ fontWeight: 700 }}>{offer.title}</h3>
                    <p className="text-[0.8125rem] text-muted-foreground leading-relaxed mb-4 line-clamp-2">{offer.description}</p>

                    <div className="flex items-baseline gap-2 mb-3">
                      <span className="text-[1.25rem] text-foreground" style={{ fontWeight: 800 }}>₹{offer.price.toLocaleString()}</span>
                      {offer.originalPrice > offer.price ? (
                        <span className="text-[0.8125rem] text-muted-foreground line-through">₹{offer.originalPrice.toLocaleString()}</span>
                      ) : null}
                    </div>

                    <div className="flex items-center gap-3 mb-5">
                      {offer.validity ? (
                        <div className="flex items-center gap-1.5 text-[0.6875rem] text-muted-foreground">
                          <Clock className="w-3 h-3" /> {offer.validity}
                        </div>
                      ) : null}
                      {offer.code ? (
                        <span className="text-[0.6875rem] bg-primary/8 text-primary px-2 py-0.5 rounded border border-primary/15 font-mono" style={{ fontWeight: 700 }}>
                          {offer.code}
                        </span>
                      ) : null}
                    </div>

                    <Link
                      to={
                        offer.code
                          ? `/event/${offer.eventId}?coupon=${encodeURIComponent(offer.code)}`
                          : `/event/${offer.eventId}`
                      }
                      className="w-full flex items-center justify-center gap-2 bg-gradient-to-r from-primary to-purple-glow text-white py-3 rounded-xl text-[0.8125rem] hover:shadow-lg hover:shadow-primary/25 transition-all duration-300"
                      style={{ fontWeight: 700 }}
                    >
                      Book Now <ArrowRight className="w-4 h-4" />
                    </Link>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        )}

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="mt-16 bg-gradient-to-r from-primary/10 via-purple-glow/5 to-primary/10 rounded-xl border border-primary/15 p-8 md:p-10 text-center"
        >
          <Star className="w-8 h-8 text-primary mx-auto mb-4" />
          <h3 className="text-[1.375rem] text-foreground mb-2" style={{ fontWeight: 700 }}>{settings.bottom_title}</h3>
          <p className="text-[0.875rem] text-muted-foreground mb-6 max-w-md mx-auto">
            {settings.bottom_subtitle}
          </p>
          <div className="flex items-center justify-center gap-3 max-w-sm mx-auto">
            <input
              type="email"
              value={notifyEmail}
              onChange={(e) => setNotifyEmail(e.target.value)}
              placeholder="your@email.com"
              className="flex-1 px-4 py-3 bg-card border border-border rounded-xl text-[0.875rem] outline-none focus:border-primary/50 focus:ring-2 focus:ring-primary/10 transition-all"
            />
            <button onClick={handleNotify} className="bg-gradient-to-r from-primary to-purple-glow text-white px-6 py-3 rounded-xl text-[0.8125rem] hover:shadow-lg hover:shadow-primary/25 transition-all whitespace-nowrap" style={{ fontWeight: 700 }}>
              {settings.notify_button_label}
            </button>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
