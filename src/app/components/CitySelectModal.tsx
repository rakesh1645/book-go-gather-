import { useEffect, useMemo, useState } from "react";
import { motion } from "motion/react";
import { MapPin, Search, X } from "lucide-react";
import API from "../../api/api";
import type { Event } from "../data";
import { fetchCitiesFromApi } from "../utils/citiesApi";
import { cityNamesWithListingEvents } from "../utils/cityEventVisibility";
import { mapPoolEventToEvent } from "../utils/poolEvents";
import { setStoredSelectedCity } from "../utils/selectedCity";

type CitySelectModalProps = {
  open: boolean;
  required?: boolean;
  onClose: () => void;
  onSelected?: (city: string) => void;
};

export function CitySelectModal({
  open,
  required = false,
  onClose,
  onSelected,
}: CitySelectModalProps) {
  const [cities, setCities] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (!open) {
      setQuery("");
      return;
    }
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const [cityRows, categoriesRes, eventsRes] = await Promise.all([
          fetchCitiesFromApi(),
          API.get("/categories"),
          API.get("/get-all-events"),
        ]);

        const categoriesRaw = Array.isArray(categoriesRes.data?.categories)
          ? (categoriesRes.data.categories as Record<string, unknown>[])
          : [];
        const eventRows = Array.isArray(eventsRes.data?.events)
          ? eventsRes.data.events
          : [];
        const allEvents = eventRows.map((e: Record<string, unknown>) =>
          mapPoolEventToEvent(e),
        ) as Event[];

        const names = cityNamesWithListingEvents(
          cityRows,
          categoriesRaw,
          allEvents,
        );

        if (!cancelled) setCities(names);
      } catch {
        if (!cancelled) setCities([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return cities;
    return cities.filter((c) => c.toLowerCase().includes(q));
  }, [cities, query]);

  const pickCity = (city: string) => {
    setStoredSelectedCity(city);
    onSelected?.(city);
    onClose();
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="absolute inset-0 bg-black/55 backdrop-blur-[2px]"
        onClick={() => {
          if (!required) onClose();
        }}
      />
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="relative w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-border/60 overflow-hidden"
      >
        <div className="px-6 pt-6 pb-4 border-b border-border/50 bg-gradient-to-b from-primary/5 to-transparent">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="w-11 h-11 rounded-xl bg-primary/10 flex items-center justify-center mb-3">
                <MapPin className="w-5 h-5 text-primary" />
              </div>
              <h2 className="text-[1.125rem] text-foreground" style={{ fontWeight: 700 }}>
                Select your city
              </h2>
              <p className="text-[0.8125rem] text-muted-foreground mt-1">
                Explore events and experiences happening near you
              </p>
            </div>
            {!required ? (
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-lg hover:bg-secondary transition-colors text-muted-foreground"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            ) : null}
          </div>
          <div className="relative mt-4">
            <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search for your city"
              className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-border/60 bg-white text-[0.875rem] outline-none focus:border-primary/40 focus:ring-2 focus:ring-primary/10"
              autoFocus
            />
          </div>
        </div>

        <div className="px-6 py-5 max-h-[min(52vh,420px)] overflow-y-auto">
          {loading ? (
            <p className="text-[0.8125rem] text-muted-foreground text-center py-8">
              Loading cities...
            </p>
          ) : filtered.length === 0 ? (
            <p className="text-[0.8125rem] text-muted-foreground text-center py-8">
              {query.trim() ? "No cities match your search" : "No cities available"}
            </p>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {filtered.map((city) => (
                <button
                  key={city}
                  type="button"
                  onClick={() => pickCity(city)}
                  className="text-left px-3.5 py-3 rounded-xl border border-border/60 bg-secondary/20 hover:border-primary/30 hover:bg-primary/5 transition-colors"
                >
                  <span className="text-[0.875rem] text-foreground" style={{ fontWeight: 600 }}>
                    {city}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
}
