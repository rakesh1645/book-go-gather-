import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router";
import {
  LayoutDashboard,
  Users,
  Building2,
  Calendar,
  FolderTree,
  MessageSquare,
  BarChart3,
  LogOut,
  Menu,
  X,
  ChevronDown,
  Upload,
  Plus,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import API from "../../api/api";
import { getStoredUserRole } from "../utils/auth";
import { getApiOrigin } from "../utils/poolEvents";
import { slugifyCategoryName } from "../utils/categoriesApi";
import logo from "../../assests/book-ggh-logo.png";
import { updateAdminEvent } from "../utils/adminEventsApi";
import type { IncludedExcludedValue } from "../components/IncludedExcludedEditor";
import { IncludedExcludedEditor } from "../components/IncludedExcludedEditor";

const MAX_EVENT_IMAGES = 5;

type TicketInput = {
  type: string;
  price: string;
  capacity: string;
};

type FormState = {
  title: string;
  category: string;
  description: string;
  location: string;
  googleMapLink: string;
  youtubeLink: string;
  city: string;
  state: string;
  country: string;
  meetupPoint: string;
  date: string;
  endDate: string;
  time: string;
  duration: string;
  totalCapacity: string;
  price: string;
  originalPrice: string;
  tickets: TicketInput[];
};

type CategoryDynamicField = {
  key: string;
  label: string;
  type: "text" | "number" | "textarea" | "option";
  placeholder?: string;
  options?: string[];
};

type CityOption = {
  id: number;
  city_name: string;
  state: string;
  country: string;
};

function parseImageObject(raw: unknown): string[] {
  let value = raw;
  if (typeof value === "string") {
    try {
      value = JSON.parse(value);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(value)) return [];
  const out: string[] = [];
  for (const item of value) {
    const url = String(item ?? "").trim();
    if (!url) continue;
    if (!out.includes(url)) out.push(url);
    if (out.length >= MAX_EVENT_IMAGES) break;
  }
  return out;
}

function normalizeEventImages(primary: string | null, raw: unknown): string[] {
  const fromObject = parseImageObject(raw);
  const p = String(primary ?? "").trim();
  const merged = p ? [p, ...fromObject.filter((u) => u !== p)] : fromObject;
  return merged.slice(0, MAX_EVENT_IMAGES);
}

function parseCategoryDynamicFields(raw: unknown): CategoryDynamicField[] {
  let value = raw;
  if (typeof value === "string") {
    try {
      value = JSON.parse(value);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(value)) return [];
  return value
    .filter((item) => item && typeof item === "object")
    .map((item) => {
      const row = item as Record<string, unknown>;
      const type = String(row.type || "text").toLowerCase() as CategoryDynamicField["type"];
      const safeType: CategoryDynamicField["type"] = ["text", "number", "textarea", "option"].includes(type)
        ? type
        : "text";
      return {
        key: String(row.key || "").trim(),
        label: String(row.label || "").trim(),
        type: safeType,
        placeholder: (() => {
          if (row.placeholder == null) return undefined;
          const ph = String(row.placeholder).trim();
          return ph || undefined;
        })(),
        options: Array.isArray(row.options)
          ? row.options.map((o) => String(o)).filter(Boolean)
          : typeof row.options === "string"
            ? row.options.split(",").map((o) => o.trim()).filter(Boolean)
            : [],
      };
    })
    .filter((row) => row.key && row.label);
}

function parseDynamicInputsFromApi(raw: unknown): Record<string, string> {
  if (raw == null) return {};
  let obj: unknown = raw;
  if (typeof raw === "string") {
    try {
      obj = JSON.parse(raw);
    } catch {
      return {};
    }
  }
  if (typeof obj !== "object" || obj === null || Array.isArray(obj)) {
    return {};
  }
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
    if (v == null) continue;
    if (typeof v === "object" && !Array.isArray(v)) {
      const row = v as { value?: unknown };
      if (row.value == null) continue;
      out[String(k)] = String(row.value);
      continue;
    }
    out[String(k)] = String(v);
  }
  return out;
}

const initialFormState: FormState = {
  title: "",
  category: "",
  description: "",
  location: "",
  googleMapLink: "",
  youtubeLink: "",
  city: "",
  state: "",
  country: "",
  meetupPoint: "",
  date: "",
  endDate: "",
  time: "",
  duration: "",
  totalCapacity: "",
  price: "",
  originalPrice: "",
  tickets: [] as TicketInput[],
};

const sidebarItems = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "users", label: "User Management", icon: Users },
  { id: "vendors", label: "Vendor Management", icon: Building2 },
  { id: "events", label: "Event Control", icon: Calendar },
  { id: "categories", label: "Categories", icon: FolderTree },
  { id: "support", label: "Support & Issues", icon: MessageSquare },
  { id: "reports", label: "Reports & Analytics", icon: BarChart3 },
];

export function AdminEditEventPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { eventId } = useParams<{ eventId: string }>();
  const [formData, setFormData] = useState<FormState>(initialFormState);
  const [editingEventId, setEditingEventId] = useState<number | null>(null);
  const [eventStatus, setEventStatus] = useState("draft");
  const [eventImageObject, setEventImageObject] = useState<string[]>([]);
  const [categories, setCategories] = useState<Array<{ id: string; name: string }>>(
    [],
  );
  const [cities, setCities] = useState<CityOption[]>([]);
  const [categoryDynamicFieldsMap, setCategoryDynamicFieldsMap] = useState<
    Record<string, CategoryDynamicField[]>
  >({});
  const [eventFormData, setEventFormData] = useState<Record<string, string>>({});
  const [dynamicInputsByCategory, setDynamicInputsByCategory] = useState<
    Record<string, Record<string, string>>
  >({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [eventImageUploading, setEventImageUploading] = useState(false);
  const [mentionImgObject, setMentionImgObject] = useState<IncludedExcludedValue>({
    included: [],
    excluded: [],
  });
  const eventImageInputRef = useRef<HTMLInputElement>(null);
  const apiOrigin = getApiOrigin();

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) {
      toast.error("Session expired, please login!");
      navigate("/login/admin", { replace: true });
      return;
    }

    const role = getStoredUserRole();
    if (role !== "admin") {
      navigate("/login/admin", { replace: true });
      return;
    }
  }, [navigate]);

  useEffect(() => {
    (async () => {
      try {
        const res = await API.get("/categories");
        const rows = Array.isArray(res.data?.categories) ? res.data.categories : [];
        const dynamicMap: Record<string, CategoryDynamicField[]> = {};
        const mapped = rows.map((row: { name: string; slug?: unknown; input_object?: unknown }) => {
          const name = String(row.name || "").trim();
          const byNameSlug = slugifyCategoryName(name);
          const byDbSlug =
            typeof row.slug === "string" && row.slug.trim() !== ""
              ? row.slug.trim().toLowerCase()
              : byNameSlug;
          const fields = parseCategoryDynamicFields(row.input_object);
          dynamicMap[byDbSlug] = fields;
          dynamicMap[byNameSlug] = fields;
          if (name) {
            dynamicMap[name] = fields;
            dynamicMap[name.toLowerCase()] = fields;
          }
          return { id: byDbSlug, name };
        });
        setCategories(mapped);
        setCategoryDynamicFieldsMap(dynamicMap);
      } catch {
        setCategories([]);
        setCategoryDynamicFieldsMap({});
      }
    })();
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const res = await API.get("/cities");
        const rows = Array.isArray(res.data?.cities) ? res.data.cities : [];
        setCities(rows);
      } catch {
        setCities([]);
      }
    })();
  }, []);

  useEffect(() => {
    const id = Number(eventId);
    if (!Number.isFinite(id) || id < 1) {
      navigate("/admin/events", { replace: true });
      return;
    }

    setLoading(true);
    (async () => {
      try {
        let eventRow: Record<string, unknown> | null = null;
        let ticketRows: Array<Record<string, unknown>> = [];

        try {
          const detailRes = await API.get(`/vendor-event/${id}`);
          eventRow = detailRes.data?.event ?? null;
          ticketRows = Array.isArray(detailRes.data?.tickets)
            ? detailRes.data.tickets
            : [];
        } catch {
          const listRes = await API.get("/get-all-events");
          const rows = Array.isArray(listRes.data?.events) ? listRes.data.events : [];
          eventRow = rows.find((e: Record<string, unknown>) => Number(e.id) === id) ?? null;
        }

        if (!eventRow) {
          toast.error("Event not found");
          navigate("/admin/events", { replace: true });
          return;
        }

        setEditingEventId(id);
        setEventStatus(String(eventRow.status ?? "draft"));
        setEventImageObject(
          normalizeEventImages(
            (eventRow.image as string | null) || null,
            (eventRow as { img_object?: unknown }).img_object,
          ),
        );
        try {
          const rawMentions = (eventRow as { mention_img_object?: unknown }).mention_img_object;
          const parsed =
            typeof rawMentions === "string" ? JSON.parse(rawMentions) : rawMentions;
          const included = Array.isArray((parsed as any)?.included) ? (parsed as any).included : [];
          const excluded = Array.isArray((parsed as any)?.excluded) ? (parsed as any).excluded : [];
          setMentionImgObject({
            included: included.map((x: any) => String(x ?? "").trim()).filter(Boolean),
            excluded: excluded.map((x: any) => String(x ?? "").trim()).filter(Boolean),
          });
        } catch {
          setMentionImgObject({ included: [], excluded: [] });
        }
        const parsedInputs = parseDynamicInputsFromApi(eventRow.dynamic_inputs);
        const loadedCategory = String(eventRow.category ?? "").trim();
        setEventFormData(parsedInputs);
        setDynamicInputsByCategory(
          loadedCategory ? { [loadedCategory]: parsedInputs } : {},
        );
        setFormData({
          title: String(eventRow.title ?? ""),
          category: String(eventRow.category ?? ""),
          description: String(eventRow.description ?? ""),
          location: String(eventRow.location ?? ""),
          googleMapLink: String(eventRow.google_map_link ?? ""),
          youtubeLink: String(eventRow.youtube_link ?? ""),
          city: String(eventRow.city ?? ""),
          state: String(eventRow.state ?? ""),
          country: String(eventRow.country ?? ""),
          meetupPoint: String(eventRow.meetup_point ?? eventRow.meetupPoint ?? ""),
          date: String(eventRow.event_date ?? eventRow.date ?? ""),
          endDate: String(eventRow.event_end_date ?? eventRow.endDate ?? ""),
          time: eventRow.event_time ? String(eventRow.event_time).slice(0, 5) : "",
          duration: String(eventRow.duration ?? ""),
          totalCapacity: String(
            eventRow.total_capacity ?? eventRow.totalCapacity ?? "",
          ),
          price:
            eventRow.price != null && eventRow.price !== ""
              ? String(Number(eventRow.price))
              : "",
          originalPrice:
            eventRow.originalPrice != null && eventRow.originalPrice !== ""
              ? String(Number(eventRow.originalPrice))
              : "",
          tickets:
            ticketRows.length > 0
              ? ticketRows.map((t) => ({
                  type: String(t.type ?? "Adult"),
                  price:
                    t.price != null && t.price !== "" ? String(Number(t.price)) : "",
                  capacity:
                    t.capacity != null && t.capacity !== ""
                      ? String(Number(t.capacity))
                      : "",
                }))
              : initialFormState.tickets,
        });
      } catch (err: unknown) {
        const ax = err as { response?: { data?: { message?: string } } };
        toast.error(ax.response?.data?.message || "Could not load event");
        navigate("/admin/events", { replace: true });
      } finally {
        setLoading(false);
      }
    })();
  }, [eventId, navigate, apiOrigin]);

  useEffect(() => {
    const current = formData.category?.trim();
    if (!current || categories.length === 0) return;
    if (categories.some((c) => c.id === current)) return;
    const currentSlug = slugifyCategoryName(current);
    const match = categories.find(
      (c) =>
        c.id === current ||
        c.id === currentSlug ||
        slugifyCategoryName(c.name) === currentSlug ||
        c.name === current,
    );
    if (!match) return;
    setFormData((prev) => ({ ...prev, category: match.id }));
  }, [categories, formData.category]);

  const inputClass =
    "w-full px-3 py-2.5 bg-card border border-border/60 rounded-lg text-[0.8125rem] outline-none focus:border-primary/50 transition-all";

  const handleEventImageChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    const remainingSlots = MAX_EVENT_IMAGES - eventImageObject.length;
    if (remainingSlots <= 0) {
      toast.error(`You can upload maximum ${MAX_EVENT_IMAGES} images`);
      e.target.value = "";
      return;
    }
    if (files.length > remainingSlots) {
      toast.error(`Only ${remainingSlots} more image(s) allowed`);
      e.target.value = "";
      return;
    }
    for (const file of files) {
      if (file.size > 5 * 1024 * 1024) {
        toast.error(`"${file.name}" is larger than 5MB`);
        e.target.value = "";
        return;
      }
    }

    setEventImageUploading(true);
    try {
      const uploaded: string[] = [];
      for (const file of files) {
        const fd = new FormData();
        fd.append("image", file);
        const res = await API.post("/upload-event-image", fd);
        const url = res.data?.url as string | undefined;
        if (url) uploaded.push(url);
      }
      if (uploaded.length > 0) {
        const next = [...eventImageObject, ...uploaded].slice(0, MAX_EVENT_IMAGES);
        setEventImageObject(next);
        toast.success(`${uploaded.length} image(s) uploaded`);
      }
    } catch (err: unknown) {
      const ax = err as { response?: { data?: { message?: string } } };
      toast.error(ax.response?.data?.message || "Image upload failed");
    } finally {
      setEventImageUploading(false);
      e.target.value = "";
    }
  };

  const removeEventImage = (index: number) => {
    setEventImageObject((prev) => prev.filter((_, i) => i !== index));
  };

  const handleCategoryChange = (nextCategory: string) => {
    const currentCategory = formData.category?.trim();
    const nextCache = { ...dynamicInputsByCategory };
    if (currentCategory) {
      nextCache[currentCategory] = eventFormData;
    }
    setDynamicInputsByCategory(nextCache);
    setFormData((prev) => ({ ...prev, category: nextCategory }));
    setEventFormData(nextCache[nextCategory] || {});
  };

  const updateDynamicFieldValue = (fieldKey: string, value: string) => {
    setEventFormData((prev) => {
      const next = { ...prev, [fieldKey]: value };
      const currentCategory = formData.category?.trim();
      if (currentCategory) {
        setDynamicInputsByCategory((cache) => ({
          ...cache,
          [currentCategory]: next,
        }));
      }
      return next;
    });
  };

  const handleSave = async (status: "published" | "draft") => {
    if (saving) return;
    if (!editingEventId) return;
    if (!formData.title.trim()) {
      toast.error("Title is required");
      return;
    }
    if (formData.date && formData.endDate && formData.endDate < formData.date) {
      toast.error("End Date cannot be before Start Date");
      return;
    }
    if (eventImageObject.length < 1) {
      toast.error("At least 1 event image is required");
      return;
    }
    if (eventImageObject.length > MAX_EVENT_IMAGES) {
      toast.error(`Maximum ${MAX_EVENT_IMAGES} images allowed`);
      return;
    }
    setSaving(true);
    try {
      const selectedCategoryDynamicFields =
        categoryDynamicFieldsMap[formData.category] || [];
      const labelByKey = Object.fromEntries(
        selectedCategoryDynamicFields.map((f) => [f.key, f.label]),
      );
      const dynamicInputsPayload = Object.fromEntries(
        Object.entries(eventFormData)
          .filter(([, v]) => v != null && String(v).trim() !== "")
          .map(([key, value]) => [
            key,
            {
              label: labelByKey[key] || key,
              value: String(value),
            },
          ]),
      );
      const payload = {
        title: formData.title.trim(),
        category: formData.category,
        description: formData.description,
        location: formData.location,
        googleMapLink: formData.googleMapLink.trim(),
        youtubeLink: formData.youtubeLink.trim(),
        city: formData.city,
        state: formData.state,
        country: formData.country,
        meetupPoint: formData.meetupPoint,
        date: formData.date,
        endDate: formData.endDate || null,
        time: formData.time,
        duration: formData.duration,
        totalCapacity: Number(formData.totalCapacity) || 0,
        price: formData.price === "" ? null : Number(formData.price),
        originalPrice:
          formData.originalPrice === "" ? null : Number(formData.originalPrice),
        tickets: (() => {
          const rows = formData.tickets
            .map((t) => ({
              type: String(t.type ?? "").trim(),
              price: Number(t.price) || 0,
              capacity: Number(t.capacity) || 0,
            }))
            .filter((t) => t.type);
          if (rows.length > 0) return rows;
          return [
            {
              type: "Adult",
              price: Number(formData.price) || 0,
              capacity: Number(formData.totalCapacity) || 0,
            },
          ];
        })(),
        dynamicInputs: dynamicInputsPayload,
        image: eventImageObject[0] || undefined,
        img_object: eventImageObject,
        mention_img_object: JSON.stringify(mentionImgObject),
        status,
      };
      await updateAdminEvent(editingEventId, payload);
      toast.success("Event updated");
      navigate("/admin/events", { replace: true });
    } catch (err: unknown) {
      const ax = err as { response?: { data?: { message?: string } } };
      const msg = ax.response?.data?.message || "Update failed";
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  const signOut = () => {
    localStorage.clear();
    window.location.href = "/";
  };

  const handleCityChange = (cityName: string) => {
    const selected = cities.find((c) => c.city_name === cityName);
    setFormData((prev) => ({
      ...prev,
      city: cityName,
      state: selected?.state || "",
      country: selected?.country || "",
    }));
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center text-[0.875rem] text-muted-foreground">
        Loading event...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex">
      <aside
        className={`fixed lg:static inset-y-0 left-0 z-50 w-64 bg-purple-deep transform transition-transform duration-300 lg:transform-none ${sidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"}`}
      >
        <div className="p-5 border-b border-white/8 flex items-center justify-between">
          <img src={logo} alt="GoGatherHub-Logo" width={200} loading="lazy" className="img-fluid" />
          <button className="lg:hidden p-1 text-white/60" onClick={() => setSidebarOpen(false)}>
            <X className="w-5 h-5" />
          </button>
        </div>
        <nav className="p-3 space-y-0.5">
          {sidebarItems.map((item) => {
            const isActive = item.id === "events" && location.pathname.includes("/admin/events");
            return (
              <Link
                key={item.id}
                to={`/admin/${item.id}`}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-[0.8125rem] transition-all duration-200 ${
                  isActive
                    ? "bg-primary/15 text-purple-glow border border-primary/20"
                    : "text-white/50 hover:bg-white/5 hover:text-white/80 border border-transparent"
                }`}
                style={{ fontWeight: isActive ? 600 : 400 }}
              >
                <item.icon className="w-4 h-4" />
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="absolute bottom-0 left-0 right-0 p-3 border-t border-white/8">
          <button
            onClick={signOut}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-[0.8125rem] text-white/40 hover:text-white/60 hover:bg-white/5 transition-all"
          >
            <LogOut className="w-4 h-4" /> Sign Out
          </button>
        </div>
      </aside>

      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <main className="flex-1 min-w-0">
        <div className="bg-card border-b border-border/60 px-4 sm:px-6 py-4 flex items-center gap-3">
          <button className="lg:hidden p-2.5 hover:bg-secondary rounded-lg transition-colors" onClick={() => setSidebarOpen(true)}>
            <Menu className="w-5 h-5" />
          </button>
          <h2 className="text-[1.25rem] text-foreground" style={{ fontWeight: 700 }}>
            Edit Event
          </h2>
        </div>

        <div className="p-4 sm:p-6 lg:p-8">
          <div className="bg-card rounded-xl border border-border/60 p-7">
            <h3 className="text-[1.125rem] text-foreground mb-7" style={{ fontWeight: 700 }}>
              Edit Event
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <label className="text-[0.6875rem] text-muted-foreground mb-2 block uppercase tracking-wider" style={{ fontWeight: 600 }}>
                  Event Title
                </label>
                <input
                  type="text"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  placeholder="Enter event title"
                  className={inputClass}
                />
              </div>
              <div>
                <label className="text-[0.6875rem] text-muted-foreground mb-2 block uppercase tracking-wider" style={{ fontWeight: 600 }}>
                  Category
                </label>
                <div className="relative">
                  <select
                    value={formData.category}
                    onChange={(e) => handleCategoryChange(e.target.value)}
                    className={`${inputClass} appearance-none cursor-pointer`}
                  >
                    <option value="">Select category</option>
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-muted-foreground" />
                </div>
              </div>
              <div className="flex flex-col h-full min-h-0">
                <label className="text-[0.6875rem] text-muted-foreground mb-2 block uppercase tracking-wider shrink-0" style={{ fontWeight: 600 }}>
                  Description
                </label>
                <textarea
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Describe your event..."
                  className={`${inputClass} resize-none flex-1 min-h-[100px] md:min-h-[110px]`}
                />
              </div>
              <div className="flex flex-col h-full min-h-0">
                <label className="text-[0.6875rem] text-muted-foreground mb-2 block uppercase tracking-wider shrink-0" style={{ fontWeight: 600 }}>
                  Images
                </label>
                <input
                  ref={eventImageInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={handleEventImageChange}
                />
                <button
                  type="button"
                  onClick={() => eventImageInputRef.current?.click()}
                  disabled={eventImageUploading}
                  className="w-full flex-1 min-h-[100px] md:min-h-[110px] border-2 border-dashed border-border/60 rounded-xl px-3 py-2 text-center hover:border-primary/30 transition-colors cursor-pointer bg-secondary/20 disabled:opacity-60 flex flex-col items-center justify-center gap-0.5"
                >
                  <Upload className="w-6 h-6 text-muted-foreground shrink-0" />
                  <p className="text-[0.8125rem] text-muted-foreground">
                    {eventImageUploading ? "Uploading..." : "Click to upload event images"}
                  </p>
                  <p className="text-[0.6875rem] text-muted-foreground">
                    Minimum 1, maximum 5 images (each max 5MB)
                  </p>
                </button>
                {eventImageObject.length > 0 && (
                  <div className="mt-3 shrink-0">
                    <p className="text-[0.6875rem] text-muted-foreground mb-1" style={{ fontWeight: 600 }}>
                      Preview ({eventImageObject.length}/{MAX_EVENT_IMAGES})
                    </p>
                    <div className="grid grid-cols-3 gap-2">
                      {eventImageObject.map((img, idx) => {
                        const src = img.startsWith("http") ? img : `${apiOrigin}${img}`;
                        return (
                          <div
                            key={`${img}-${idx}`}
                            className="relative rounded-lg overflow-hidden border border-border/60"
                          >
                            <img
                              src={src}
                              alt={`Event image ${idx + 1}`}
                              loading="lazy"
                              className="h-20 w-full object-cover"
                            />
                            <button
                              type="button"
                              onClick={() => removeEventImage(idx)}
                              className="absolute top-1 right-1 w-6 h-6 rounded-full bg-black/60 text-white text-xs"
                              aria-label="Remove image"
                            >
                              <X className="w-3.5 h-3.5 mx-auto" />
                            </button>
                            {idx === 0 ? (
                              <span className="absolute bottom-1 left-1 text-[0.625rem] px-1.5 py-0.5 rounded bg-primary text-white">
                                Primary
                              </span>
                            ) : null}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
              <div className="md:col-span-2">
                <label
                  className="text-[0.6875rem] text-muted-foreground mb-2 block uppercase tracking-wider"
                  style={{ fontWeight: 600 }}
                >
                  What&apos;s Included / Not Included
                </label>
                <IncludedExcludedEditor value={mentionImgObject} onChange={setMentionImgObject} />
              </div>
              <div className="md:col-span-2">
                <label className="text-[0.6875rem] text-muted-foreground mb-2 block uppercase tracking-wider" style={{ fontWeight: 600 }}>
                  Location
                </label>
                <input
                  type="text"
                  value={formData.location}
                  onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                  placeholder="Enter venue address"
                  className={inputClass}
                />
              </div>
              <div>
                <label className="text-[0.6875rem] text-muted-foreground mb-2 block uppercase tracking-wider" style={{ fontWeight: 600 }}>
                  Google map link
                </label>
                <input
                  type="url"
                  value={formData.googleMapLink}
                  onChange={(e) => setFormData({ ...formData, googleMapLink: e.target.value })}
                  placeholder="https://maps.google.com/..."
                  className={inputClass}
                />
              </div>
              <div>
                <label className="text-[0.6875rem] text-muted-foreground mb-2 block uppercase tracking-wider" style={{ fontWeight: 600 }}>
                  YouTube link
                </label>
                <input
                  type="url"
                  value={formData.youtubeLink}
                  onChange={(e) => setFormData({ ...formData, youtubeLink: e.target.value })}
                  placeholder="https://www.youtube.com/watch?v=..."
                  className={inputClass}
                />
              </div>
              <div className="md:col-span-2">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="text-[0.6875rem] text-muted-foreground mb-2 block uppercase tracking-wider" style={{ fontWeight: 600 }}>
                      City
                    </label>
                    <div className="relative">
                      <select
                        value={formData.city}
                        onChange={(e) => handleCityChange(e.target.value)}
                        className={`${inputClass} appearance-none cursor-pointer`}
                      >
                        <option value="">Select city</option>
                        {cities.map((city) => (
                          <option key={city.id} value={city.city_name}>
                            {city.city_name}
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-muted-foreground" />
                    </div>
                  </div>
                  <div>
                    <label className="text-[0.6875rem] text-muted-foreground mb-2 block uppercase tracking-wider" style={{ fontWeight: 600 }}>
                      State
                    </label>
                    <input
                      type="text"
                      value={formData.state}
                      disabled
                      placeholder="Auto from city"
                      className={`${inputClass} opacity-80 cursor-not-allowed`}
                    />
                  </div>
                  <div>
                    <label className="text-[0.6875rem] text-muted-foreground mb-2 block uppercase tracking-wider" style={{ fontWeight: 600 }}>
                      Country
                    </label>
                    <input
                      type="text"
                      value={formData.country}
                      disabled
                      placeholder="Auto from city"
                      className={`${inputClass} opacity-80 cursor-not-allowed`}
                    />
                  </div>
                </div>
              </div>
              <div className="md:col-span-2">
                <label className="text-[0.6875rem] text-muted-foreground mb-2 block uppercase tracking-wider" style={{ fontWeight: 600 }}>
                  Meetup Point
                </label>
                <input
                  type="text"
                  value={formData.meetupPoint}
                  onChange={(e) => setFormData({ ...formData, meetupPoint: e.target.value })}
                  placeholder="e.g. Main Gate, Bus Stand Exit 2 (optional)"
                  className={inputClass}
                />
              </div>
              <div className="md:col-span-2">
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                  <div>
                    <label className="text-[0.6875rem] text-muted-foreground mb-2 block uppercase tracking-wider" style={{ fontWeight: 600 }}>
                      Date
                    </label>
                    <input
                      type="date"
                      value={formData.date}
                      onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="text-[0.6875rem] text-muted-foreground mb-2 block uppercase tracking-wider" style={{ fontWeight: 600 }}>
                      End Date
                    </label>
                    <input
                      type="date"
                      value={formData.endDate}
                      min={formData.date || undefined}
                      onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="text-[0.6875rem] text-muted-foreground mb-2 block uppercase tracking-wider" style={{ fontWeight: 600 }}>
                      Time
                    </label>
                    <input
                      type="time"
                      value={formData.time}
                      onChange={(e) => setFormData({ ...formData, time: e.target.value })}
                      className={inputClass}
                    />
                  </div>
                </div>
              </div>
              <div className="md:col-span-2">
                <div className="flex items-center justify-between gap-3 mb-2">
                  <label className="text-[0.6875rem] text-muted-foreground uppercase tracking-wider" style={{ fontWeight: 600 }}>
                    Ticket price & capacity
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setFormData({
                        ...formData,
                        tickets: [...formData.tickets, { type: "", price: "", capacity: "" }],
                      })
                    }
                    className="inline-flex items-center gap-1.5 text-[0.8125rem] text-primary hover:text-primary/80"
                    style={{ fontWeight: 600 }}
                  >
                    <Plus className="w-3.5 h-3.5" /> Add
                  </button>
                </div>
                {formData.tickets.length === 0 ? (
                  <p className="text-[0.75rem] text-muted-foreground rounded-lg border border-dashed border-border/60 px-3 py-4">
                    No ticket types yet. Click <span style={{ fontWeight: 600 }}>Add</span> for Adult, Child, Couple, etc.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    {formData.tickets.map((ticket, index) => (
                      <div
                        key={`ticket-${index}`}
                        className="rounded-lg border border-border/60 p-3 bg-secondary/20 space-y-2 relative"
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setFormData({
                              ...formData,
                              tickets: formData.tickets.filter((_, i) => i !== index),
                            })
                          }
                          className="absolute top-2 right-2 w-7 h-7 rounded-md text-muted-foreground hover:text-destructive hover:bg-destructive/10 flex items-center justify-center"
                          aria-label="Remove ticket type"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                        <input
                          type="text"
                          placeholder="Category (e.g. Child)"
                          value={ticket.type}
                          onChange={(e) => {
                            const updated = [...formData.tickets];
                            updated[index] = { ...updated[index], type: e.target.value };
                            setFormData({ ...formData, tickets: updated });
                          }}
                          className={inputClass}
                        />
                        <input
                          type="number"
                          placeholder="Price"
                          value={ticket.price}
                          onChange={(e) => {
                            const updated = [...formData.tickets];
                            updated[index] = { ...updated[index], price: e.target.value };
                            setFormData({ ...formData, tickets: updated });
                          }}
                          className={inputClass}
                        />
                        <input
                          type="number"
                          placeholder="Capacity"
                          value={ticket.capacity}
                          onChange={(e) => {
                            const updated = [...formData.tickets];
                            updated[index] = { ...updated[index], capacity: e.target.value };
                            setFormData({ ...formData, tickets: updated });
                          }}
                          className={inputClass}
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <div className="md:col-span-2">
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  <div>
                    <label className="text-[0.6875rem] text-muted-foreground mb-2 block uppercase tracking-wider" style={{ fontWeight: 600 }}>
                      Duration
                    </label>
                    <input
                      type="text"
                      value={formData.duration}
                      onChange={(e) => setFormData({ ...formData, duration: e.target.value })}
                      placeholder="e.g. 2-3 Hours"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="text-[0.6875rem] text-muted-foreground mb-2 block uppercase tracking-wider" style={{ fontWeight: 600 }}>
                      Total Capacity
                    </label>
                    <input
                      type="text"
                      value={formData.totalCapacity}
                      onChange={(e) => setFormData({ ...formData, totalCapacity: e.target.value })}
                      placeholder="Total tickets"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="text-[0.6875rem] text-muted-foreground mb-2 block uppercase tracking-wider" style={{ fontWeight: 600 }}>
                      Base price (₹)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={formData.price}
                      onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                      placeholder="Optional"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="text-[0.6875rem] text-muted-foreground mb-2 block uppercase tracking-wider" style={{ fontWeight: 600 }}>
                      Original price (₹)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={formData.originalPrice}
                      onChange={(e) => setFormData({ ...formData, originalPrice: e.target.value })}
                      placeholder="Optional"
                      className={inputClass}
                    />
                  </div>
                </div>
              </div>
              {(categoryDynamicFieldsMap[formData.category] || []).length > 0 && (
                <div className="md:col-span-2 space-y-4 pt-2 border-t border-border/60">
                  <h4
                    className="text-[0.8125rem] text-foreground uppercase tracking-wider"
                    style={{ fontWeight: 700 }}
                  >
                    Category Specific Inputs
                  </h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {(categoryDynamicFieldsMap[formData.category] || []).map((field) => (
                      <div
                        key={field.key}
                        className={field.type === "textarea" ? "md:col-span-2" : ""}
                      >
                        <label
                          className="text-[0.6875rem] text-muted-foreground mb-2 block uppercase tracking-wider"
                          style={{ fontWeight: 600 }}
                        >
                          {field.label}
                        </label>
                        {field.type === "textarea" ? (
                          <textarea
                            rows={3}
                            value={eventFormData[field.key] || ""}
                            onChange={(e) =>
                              updateDynamicFieldValue(field.key, e.target.value)
                            }
                            placeholder={field.placeholder || undefined}
                            className={`${inputClass} resize-none`}
                          />
                        ) : field.type === "option" ? (
                          <div className="relative">
                            <select
                              value={eventFormData[field.key] || ""}
                              onChange={(e) =>
                                updateDynamicFieldValue(field.key, e.target.value)
                              }
                              className={`${inputClass} appearance-none cursor-pointer`}
                            >
                              <option value="">
                                {field.placeholder?.trim()
                                  ? field.placeholder
                                  : "Select option"}
                              </option>
                              {(field.options || []).map((opt) => (
                                <option key={opt} value={opt}>
                                  {opt}
                                </option>
                              ))}
                            </select>
                            <ChevronDown className="w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-muted-foreground" />
                          </div>
                        ) : (
                          <input
                            type={field.type === "number" ? "number" : "text"}
                            value={eventFormData[field.key] || ""}
                            onChange={(e) =>
                              updateDynamicFieldValue(field.key, e.target.value)
                            }
                            placeholder={field.placeholder || undefined}
                            className={inputClass}
                          />
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
              <div className="md:col-span-2 flex flex-wrap gap-3 pt-4">
                <button
                  onClick={(e) => {
                    e.preventDefault();
                    setEventStatus("published");
                    handleSave("published");
                  }}
                  disabled={saving}
                  className="flex-1 min-w-[8rem] bg-gradient-to-r from-primary to-purple-glow text-white py-3 rounded-lg text-[0.8125rem] hover:shadow-lg hover:shadow-primary/25 transition-all disabled:opacity-60"
                  style={{ fontWeight: 700 }}
                >
                  {saving && eventStatus === "published" ? "Saving..." : "Publish Event"}
                </button>
                <button
                  onClick={(e) => {
                    e.preventDefault();
                    setEventStatus("draft");
                    handleSave("draft");
                  }}
                  disabled={saving}
                  className="px-6 py-3 border border-border/60 rounded-lg text-[0.8125rem] text-muted-foreground hover:bg-secondary transition-colors disabled:opacity-60"
                  style={{ fontWeight: 500 }}
                >
                  {saving && eventStatus === "draft" ? "Saving..." : "Save Draft"}
                </button>
                <button
                  type="button"
                  onClick={() => navigate("/admin/events")}
                  className="px-6 py-3 border border-border/60 rounded-lg text-[0.8125rem] text-muted-foreground hover:bg-secondary transition-colors"
                  style={{ fontWeight: 500 }}
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
