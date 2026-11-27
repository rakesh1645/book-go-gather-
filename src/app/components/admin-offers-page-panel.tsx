import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion } from "motion/react";
import { ChevronDown, Pencil, Search, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import API from "../../api/api";

type OffersPageSettings = {
  id: number;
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
  is_active: boolean;
};

type OffersPageItem = {
  id: number;
  event_id: number;
  event_title: string;
  event_category: string;
  event_status: string;
  title_override: string | null;
  description_override: string | null;
  discount_label: string | null;
  original_price_override: number | null;
  price_override: number | null;
  validity_text: string | null;
  badge: string | null;
  promo_code: string | null;
  sort_order: number;
  is_active: boolean;
};

type EventOption = {
  id: number;
  title: string;
  category: string;
  status: string;
  price: number | null;
  originalPrice: number | null;
};

type OfferFormTab = "default" | "custom";

const PAGE_SIZE = 20;

const DEFAULT_SETTINGS: OffersPageSettings = {
  id: 1,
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
  is_active: true,
};

const EMPTY_ITEM_FORM = {
  event_id: "",
  title_override: "",
  description_override: "",
  discount_label: "",
  original_price_override: "",
  price_override: "",
  validity_text: "",
  badge: "",
  promo_code: "",
  sort_order: "0",
  is_active: true,
};

function itemHasCustomOverrides(row: OffersPageItem): boolean {
  return Boolean(
    row.title_override ||
      row.description_override ||
      row.discount_label ||
      row.badge ||
      row.promo_code ||
      row.validity_text,
  );
}

function formatEventLabel(ev: EventOption): string {
  return `#${ev.id} — ${ev.title} (${ev.category || "—"}) [${ev.status}]`;
}

function AdminEventSearchPicker({
  events,
  value,
  onChange,
  disabled,
}: {
  events: EventOption[];
  value: string;
  onChange: (id: string) => void;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const rootRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const selected = useMemo(
    () => events.find((e) => String(e.id) === value) ?? null,
    [events, value],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return events;
    return events.filter((e) => {
      const hay = `${e.id} ${e.title} ${e.category} ${e.status}`.toLowerCase();
      return hay.includes(q);
    });
  }, [events, query]);

  const visible = useMemo(
    () => filtered.slice(0, visibleCount),
    [filtered, visibleCount],
  );
  const hasMore = visibleCount < filtered.length;

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, [open]);

  const loadMoreOnScroll = () => {
    const el = listRef.current;
    if (!el || !hasMore) return;
    if (el.scrollTop + el.clientHeight >= el.scrollHeight - 28) {
      setVisibleCount((c) => Math.min(c + PAGE_SIZE, filtered.length));
    }
  };

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center justify-between gap-2 px-3 py-2.5 bg-card border border-border/60 rounded-lg text-[0.8125rem] outline-none hover:border-primary/40 disabled:opacity-60 text-left"
      >
        <span className={selected ? "text-foreground truncate" : "text-muted-foreground"}>
          {selected ? formatEventLabel(selected) : "Select event…"}
        </span>
        <ChevronDown className={`w-4 h-4 shrink-0 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open ? (
        <div className="absolute z-30 mt-1 w-full rounded-xl border border-border/60 bg-card shadow-xl overflow-hidden">
          <div className="p-2 border-b border-border/50">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search by title, id, category…"
                className="w-full pl-8 pr-8 py-2 rounded-lg border border-border/60 bg-secondary/30 text-[0.8125rem] outline-none focus:border-primary/40"
                autoFocus
              />
              {query ? (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 text-muted-foreground hover:text-foreground"
                  aria-label="Clear search"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              ) : null}
            </div>
            <p className="text-[0.625rem] text-muted-foreground mt-1.5 px-0.5">
              {filtered.length} event{filtered.length === 1 ? "" : "s"}
              {hasMore ? ` · showing ${visible.length}` : ""}
            </p>
          </div>

          <div
            ref={listRef}
            onScroll={loadMoreOnScroll}
            className="max-h-[min(320px,50vh)] overflow-y-auto"
          >
            {visible.length === 0 ? (
              <p className="px-3 py-6 text-[0.8125rem] text-muted-foreground text-center">
                No events match your search
              </p>
            ) : (
              visible.map((ev) => {
                const id = String(ev.id);
                const active = value === id;
                return (
                  <button
                    key={ev.id}
                    type="button"
                    onClick={() => {
                      onChange(id);
                      setOpen(false);
                      setQuery("");
                    }}
                    className={`w-full text-left px-3 py-2.5 text-[0.8125rem] border-b border-border/30 last:border-0 transition-colors ${
                      active ? "bg-primary/10 text-primary" : "hover:bg-secondary/80 text-foreground"
                    }`}
                  >
                    <span style={{ fontWeight: active ? 600 : 500 }}>{formatEventLabel(ev)}</span>
                    {(ev.price != null || ev.originalPrice != null) && (
                      <span className="block text-[0.6875rem] text-muted-foreground mt-0.5">
                        ₹{Number(ev.price ?? 0).toLocaleString()}
                        {ev.originalPrice != null && ev.originalPrice > Number(ev.price ?? 0)
                          ? ` · was ₹${Number(ev.originalPrice).toLocaleString()}`
                          : ""}
                      </span>
                    )}
                  </button>
                );
              })
            )}
            {hasMore ? (
              <p className="px-3 py-2 text-[0.6875rem] text-muted-foreground text-center bg-secondary/20">
                Scroll for more…
              </p>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function AdminOffersPagePanel() {
  const [loading, setLoading] = useState(true);
  const [savingSettings, setSavingSettings] = useState(false);
  const [savingItem, setSavingItem] = useState(false);
  const [settings, setSettings] = useState<OffersPageSettings>(DEFAULT_SETTINGS);
  const [items, setItems] = useState<OffersPageItem[]>([]);
  const [events, setEvents] = useState<EventOption[]>([]);
  const [editingItemId, setEditingItemId] = useState<number | null>(null);
  const [itemForm, setItemForm] = useState(EMPTY_ITEM_FORM);
  const [offerTab, setOfferTab] = useState<OfferFormTab>("default");

  const loadEvents = useCallback(async () => {
    try {
      const eventsRes = await API.get("/get-all-events");
      const eventRows = Array.isArray(eventsRes.data?.events) ? eventsRes.data.events : [];
      setEvents(
        eventRows
          .map((e: Record<string, unknown>) => ({
            id: Number(e.id),
            title: String(e.title ?? ""),
            category: String(e.category ?? ""),
            status: String(e.status ?? ""),
            price:
              e.price != null && e.price !== "" && Number.isFinite(Number(e.price))
                ? Number(e.price)
                : null,
            originalPrice:
              e.originalPrice != null &&
              e.originalPrice !== "" &&
              Number.isFinite(Number(e.originalPrice))
                ? Number(e.originalPrice)
                : null,
          }))
          .filter((e: EventOption) => Number.isFinite(e.id) && e.id > 0)
          .sort((a: EventOption, b: EventOption) => a.title.localeCompare(b.title)),
      );
    } catch {
      setEvents([]);
    }
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const pageRes = await API.get("/offers-page-admin");
      const nextSettings = pageRes.data?.settings;
      if (nextSettings) {
        setSettings({
          ...DEFAULT_SETTINGS,
          ...nextSettings,
          is_active: Boolean(nextSettings.is_active),
        });
      }
      setItems(Array.isArray(pageRes.data?.items) ? pageRes.data.items : []);
      await loadEvents();
    } catch (err: unknown) {
      const ax = err as { response?: { data?: { message?: string } } };
      toast.error(ax.response?.data?.message || "Could not load offers page");
    } finally {
      setLoading(false);
    }
  }, [loadEvents]);

  useEffect(() => {
    load();
  }, [load]);

  const saveSettings = async () => {
    setSavingSettings(true);
    try {
      const res = await API.put("/offers-page-admin/settings", settings);
      if (res.data?.settings) {
        setSettings({
          ...DEFAULT_SETTINGS,
          ...res.data.settings,
          is_active: Boolean(res.data.settings.is_active),
        });
      }
      toast.success("Offers page settings saved");
    } catch (err: unknown) {
      const ax = err as { response?: { data?: { message?: string } } };
      toast.error(ax.response?.data?.message || "Could not save settings");
    } finally {
      setSavingSettings(false);
    }
  };

  const resetItemForm = () => {
    setEditingItemId(null);
    setItemForm(EMPTY_ITEM_FORM);
    setOfferTab("default");
  };

  const startEditItem = (row: OffersPageItem) => {
    setEditingItemId(row.id);
    setOfferTab(itemHasCustomOverrides(row) ? "custom" : "default");
    setItemForm({
      event_id: String(row.event_id),
      title_override: row.title_override || "",
      description_override: row.description_override || "",
      discount_label: row.discount_label || "",
      validity_text: row.validity_text || "",
      badge: row.badge || "",
      promo_code: row.promo_code || "",
      sort_order: String(row.sort_order ?? 0),
      is_active: row.is_active,
    });
  };

  const buildItemPayload = (mode: OfferFormTab) => {
    const event_id = Number(itemForm.event_id);
    const base = {
      event_id,
      sort_order: Number(itemForm.sort_order) || 0,
      is_active: itemForm.is_active,
    };

    if (mode === "default") {
      return {
        ...base,
        title_override: null,
        description_override: null,
        discount_label: null,
        original_price_override: null,
        price_override: null,
        validity_text: null,
        badge: null,
        promo_code: null,
      };
    }

    return {
      ...base,
      title_override: itemForm.title_override.trim() || null,
      description_override: itemForm.description_override.trim() || null,
      discount_label: itemForm.discount_label.trim() || null,
      original_price_override: null,
      price_override: null,
      validity_text: itemForm.validity_text.trim() || null,
      badge: itemForm.badge.trim() || null,
      promo_code: itemForm.promo_code.trim() || null,
    };
  };

  const saveItem = async () => {
    const event_id = Number(itemForm.event_id);
    if (!Number.isFinite(event_id) || event_id < 1) {
      toast.error("Select an event");
      return;
    }
    setSavingItem(true);
    try {
      const payload = buildItemPayload(offerTab);
      if (editingItemId) {
        await API.put(`/offers-page-admin/items/${editingItemId}`, payload);
        toast.success("Offer updated");
      } else {
        await API.post("/offers-page-admin/items", payload);
        toast.success(
          offerTab === "default"
            ? "Event added with original details"
            : "Custom offer added",
        );
      }
      resetItemForm();
      await load();
    } catch (err: unknown) {
      const ax = err as { response?: { data?: { message?: string } } };
      toast.error(ax.response?.data?.message || "Could not save offer");
    } finally {
      setSavingItem(false);
    }
  };

  const deleteItem = async (id: number) => {
    if (!window.confirm("Remove this offer from the /offers page?")) return;
    try {
      await API.delete(`/offers-page-admin/items/${id}`);
      toast.success("Offer removed");
      if (editingItemId === id) resetItemForm();
      await load();
    } catch (err: unknown) {
      const ax = err as { response?: { data?: { message?: string } } };
      toast.error(ax.response?.data?.message || "Could not delete offer");
    }
  };

  const selectedEvent = useMemo(
    () => events.find((e) => String(e.id) === itemForm.event_id) ?? null,
    [events, itemForm.event_id],
  );

  if (loading) {
    return (
      <div className="bg-card rounded-xl border border-border/60 p-8 text-[0.875rem] text-muted-foreground">
        Loading offers page…
      </div>
    );
  }

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      <div className="bg-card rounded-xl border border-border/60 p-5">
        <h3 className="text-[1rem] text-foreground mb-1" style={{ fontWeight: 700 }}>
          Offers page hero & labels
        </h3>
        <p className="text-[0.75rem] text-muted-foreground mb-4">
          Controls the banner, stat chips and bottom section on{" "}
          <span className="font-mono">/offers</span>. Stat 1 count is auto (number of active offers).
        </p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {[
            ["hero_badge", "Hero badge", "EXCLUSIVE DEALS"],
            ["hero_title_prefix", "Title prefix", "Unbeatable"],
            ["hero_title_highlight", "Title highlight", "Offers"],
            ["hero_title_suffix", "Title suffix", "& Deals"],
            ["stat_1_suffix", "Stat 1 suffix", "Active Offers"],
            ["stat_2_label", "Stat 2 label", "Up to 40% Off"],
            ["stat_3_label", "Stat 3 label", "Instant Apply"],
            ["bottom_title", "Bottom title", "Don't Miss Out!"],
            ["notify_button_label", "Notify button", "Notify Me"],
          ].map(([key, label, placeholder]) => (
            <div key={key}>
              <label className="text-[0.6875rem] text-muted-foreground mb-1 block uppercase tracking-wider" style={{ fontWeight: 600 }}>
                {label}
              </label>
              <input
                type="text"
                value={settings[key as keyof OffersPageSettings] as string}
                onChange={(e) =>
                  setSettings((p) => ({ ...p, [key]: e.target.value }))
                }
                placeholder={placeholder}
                className="w-full px-3 py-2 bg-card border border-border/60 rounded-lg text-[0.8125rem] outline-none focus:border-primary/50"
              />
            </div>
          ))}
        </div>
        <div className="mt-3 space-y-3">
          <div>
            <label className="text-[0.6875rem] text-muted-foreground mb-1 block uppercase tracking-wider" style={{ fontWeight: 600 }}>
              Hero subtitle
            </label>
            <textarea
              value={settings.hero_subtitle}
              onChange={(e) => setSettings((p) => ({ ...p, hero_subtitle: e.target.value }))}
              className="w-full px-3 py-2 bg-card border border-border/60 rounded-lg text-[0.8125rem] outline-none min-h-[72px]"
            />
          </div>
          <div>
            <label className="text-[0.6875rem] text-muted-foreground mb-1 block uppercase tracking-wider" style={{ fontWeight: 600 }}>
              Bottom subtitle
            </label>
            <textarea
              value={settings.bottom_subtitle}
              onChange={(e) => setSettings((p) => ({ ...p, bottom_subtitle: e.target.value }))}
              className="w-full px-3 py-2 bg-card border border-border/60 rounded-lg text-[0.8125rem] outline-none min-h-[72px]"
            />
          </div>
        </div>
        <label className="flex items-center gap-2 text-[0.8125rem] cursor-pointer mt-4">
          <input
            type="checkbox"
            checked={settings.is_active}
            onChange={(e) => setSettings((p) => ({ ...p, is_active: e.target.checked }))}
            className="rounded border-border"
          />
          Page active (show on /offers)
        </label>
        <button
          type="button"
          onClick={saveSettings}
          disabled={savingSettings}
          className="mt-4 px-4 py-2 bg-primary text-white rounded-lg text-[0.75rem] hover:bg-primary/90 disabled:opacity-60"
          style={{ fontWeight: 600 }}
        >
          {savingSettings ? "Saving…" : "Save page settings"}
        </button>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[420px_1fr] gap-6">
        <div className="bg-card rounded-xl border border-border/60 p-5">
          <h3 className="text-[0.9375rem] text-foreground mb-1" style={{ fontWeight: 700 }}>
            {editingItemId ? "Edit offer event" : "Add event to offers"}
          </h3>

          <div className="flex rounded-lg border border-border/60 p-0.5 mb-4 bg-secondary/30">
            {(
              [
                ["default", "Default offer"],
                ["custom", "Custom offer"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setOfferTab(id)}
                className={`flex-1 px-3 py-2 rounded-md text-[0.75rem] transition-colors ${
                  offerTab === id
                    ? "bg-primary text-white shadow-sm"
                    : "text-muted-foreground hover:text-foreground hover:bg-card/80"
                }`}
                style={{ fontWeight: 600 }}
              >
                {label}
              </button>
            ))}
          </div>

          <p className="text-[0.75rem] text-muted-foreground mb-4">
            {offerTab === "default"
              ? "Pick an event and add — title, description, price & discount come from the event automatically."
              : "Fill only the fields you want to override. Empty fields use the event values."}
          </p>

          <div className="space-y-3">
            <div>
              <label className="text-[0.6875rem] text-muted-foreground mb-1 block uppercase tracking-wider" style={{ fontWeight: 600 }}>
                Event *
              </label>
              <AdminEventSearchPicker
                events={events}
                value={itemForm.event_id}
                onChange={(id) => setItemForm((p) => ({ ...p, event_id: id }))}
              />
            </div>

            {offerTab === "default" && selectedEvent ? (
              <div className="rounded-lg border border-border/50 bg-secondary/20 px-3 py-2.5 text-[0.75rem] text-muted-foreground space-y-1">
                <p>
                  <span className="text-foreground" style={{ fontWeight: 600 }}>{selectedEvent.title}</span>
                </p>
                <p>
                  Price: ₹{Number(selectedEvent.price ?? 0).toLocaleString()}
                  {selectedEvent.originalPrice != null
                    ? ` · Original: ₹${Number(selectedEvent.originalPrice).toLocaleString()}`
                    : ""}
                </p>
                <p className="text-[0.6875rem]">Event data will show as-is on /offers</p>
              </div>
            ) : null}

            {offerTab === "custom" ? (
              <>
                {[
                  ["title_override", "Title override", "Leave empty = event title"],
                  ["discount_label", "Discount label", "40% OFF"],
                  ["badge", "Badge", "Best Seller"],
                  ["promo_code", "Promo code", "SPLASH40"],
                  ["validity_text", "Validity", "Valid for 30 days"],
                ].map(([key, label, placeholder]) => (
                  <div key={key}>
                    <label className="text-[0.6875rem] text-muted-foreground mb-1 block uppercase tracking-wider" style={{ fontWeight: 600 }}>
                      {label}
                    </label>
                    <input
                      type="text"
                      value={itemForm[key as keyof typeof itemForm] as string}
                      onChange={(e) =>
                        setItemForm((p) => ({ ...p, [key]: e.target.value }))
                      }
                      placeholder={placeholder}
                      className="w-full px-3 py-2 bg-card border border-border/60 rounded-lg text-[0.8125rem] outline-none"
                    />
                  </div>
                ))}
                <div>
                  <label className="text-[0.6875rem] text-muted-foreground mb-1 block uppercase tracking-wider" style={{ fontWeight: 600 }}>
                    Description override
                  </label>
                  <textarea
                    value={itemForm.description_override}
                    onChange={(e) =>
                      setItemForm((p) => ({ ...p, description_override: e.target.value }))
                    }
                    className="w-full px-3 py-2 bg-card border border-border/60 rounded-lg text-[0.8125rem] outline-none min-h-[72px]"
                    placeholder="Leave empty = event description"
                  />
                </div>
              </>
            ) : null}

            <div>
              <label className="text-[0.6875rem] text-muted-foreground mb-1 block uppercase tracking-wider" style={{ fontWeight: 600 }}>
                Sort order
              </label>
              <input
                type="number"
                value={itemForm.sort_order}
                onChange={(e) => setItemForm((p) => ({ ...p, sort_order: e.target.value }))}
                className="w-full px-3 py-2 bg-card border border-border/60 rounded-lg text-[0.8125rem] outline-none"
              />
            </div>
            <label className="flex items-center gap-2 text-[0.8125rem] cursor-pointer">
              <input
                type="checkbox"
                checked={itemForm.is_active}
                onChange={(e) => setItemForm((p) => ({ ...p, is_active: e.target.checked }))}
                className="rounded border-border"
              />
              Active on /offers page
            </label>
            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={saveItem}
                disabled={savingItem}
                className="px-4 py-2 bg-primary text-white rounded-lg text-[0.75rem] hover:bg-primary/90 disabled:opacity-60"
                style={{ fontWeight: 600 }}
              >
                {savingItem
                  ? "Saving…"
                  : editingItemId
                    ? "Update"
                    : offerTab === "default"
                      ? "Add event"
                      : "Add custom offer"}
              </button>
              {editingItemId != null && (
                <button
                  type="button"
                  onClick={resetItemForm}
                  className="px-4 py-2 border border-border/60 rounded-lg text-[0.75rem] hover:bg-secondary"
                  style={{ fontWeight: 600 }}
                >
                  Cancel
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="bg-card rounded-xl border border-border/60 overflow-hidden">
          <div className="p-4 border-b border-border/60">
            <span className="text-[0.8125rem] text-muted-foreground">
              {items.length} offer{items.length === 1 ? "" : "s"} on page
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border/60">
                  {["Order", "Event", "Type", "Discount", "Badge", "Code", "Active", "Actions"].map((h) => (
                    <th
                      key={h}
                      className="text-left px-4 py-2.5 text-[0.6875rem] text-muted-foreground uppercase tracking-wider"
                      style={{ fontWeight: 600 }}
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {items.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-8 text-[0.8125rem] text-muted-foreground">
                      No events added yet. Pick an event on the left.
                    </td>
                  </tr>
                ) : (
                  items.map((row) => (
                    <tr key={row.id} className="border-b border-border/40 last:border-0 hover:bg-secondary/30">
                      <td className="px-4 py-2.5 text-[0.8125rem]">{row.sort_order}</td>
                      <td className="px-4 py-2.5 text-[0.8125rem] max-w-[180px]">
                        <span style={{ fontWeight: 600 }}>{row.event_title || `#${row.event_id}`}</span>
                        <span className="block text-[0.6875rem] text-muted-foreground truncate">
                          {row.event_category}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-[0.6875rem]">
                        {itemHasCustomOverrides(row) ? "Custom" : "Default"}
                      </td>
                      <td className="px-4 py-2.5 text-[0.75rem]">{row.discount_label || "—"}</td>
                      <td className="px-4 py-2.5 text-[0.75rem]">{row.badge || "—"}</td>
                      <td className="px-4 py-2.5 text-[0.75rem] font-mono">{row.promo_code || "—"}</td>
                      <td className="px-4 py-2.5 text-[0.75rem]">{row.is_active ? "Yes" : "No"}</td>
                      <td className="px-4 py-2.5">
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => startEditItem(row)}
                            className="p-1.5 border border-border rounded-md hover:bg-secondary"
                            aria-label="Edit"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteItem(row.id)}
                            className="p-1.5 border border-border rounded-md hover:bg-destructive/10 text-destructive"
                            aria-label="Delete"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
