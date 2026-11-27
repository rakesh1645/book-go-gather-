import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion } from "motion/react";
import {
  Boxes,
  Check,
  Image as ImageIcon,
  Pencil,
  Plus,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { toast } from "sonner";
import type { Category } from "../data";
import {
  createVendorPackage,
  deleteVendorPackage,
  fetchVendorPackages,
  packageImageUrl,
  toggleVendorPackageStatus,
  updateVendorPackage,
} from "../utils/vendorPackagesApi";
import {
  PackageRichTextEditor,
  hasRichTextContent,
  stripRichText,
} from "./package-rich-text-editor";

type TicketRow = { type: string; price: string; capacity: string };

type VendorPackageRow = {
  id: number;
  name: string;
  category: string;
  description: string;
  price: string;
  inclusions: string[];
  exclusions: string[];
  event_types: string[];
  images: string[];
  youtube_url?: string | null;
  youtube_urls?: string[];
  tickets?: { type: string; price: number; capacity: number }[];
  status: "active" | "inactive";
};

const EMPTY_FORM = {
  name: "",
  category: "",
  price: "",
  description: "",
  youtubeUrls: [""] as string[],
  inclusions: [] as string[],
  exclusions: [] as string[],
  tickets: [] as TicketRow[],
  status: "active" as "active" | "inactive",
};

function parseYoutubeUrls(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw.map((u) => String(u ?? "").trim()).filter(Boolean);
  }
  if (typeof raw === "string") {
    const value = raw.trim();
    if (!value) return [];
    try {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed)) {
        return parsed.map((u) => String(u ?? "").trim()).filter(Boolean);
      }
    } catch {
      // single legacy URL
    }
    return [value];
  }
  return [];
}

const MAX_IMAGES = 4;

function mergeTicketsFromApi(
  rows: { type: string; price: number; capacity: number }[] | undefined,
): TicketRow[] {
  if (!Array.isArray(rows) || rows.length === 0) return [];
  const out: TicketRow[] = [];
  const seen = new Set<string>();
  for (const row of rows) {
    const type = String(row?.type ?? "").trim();
    if (!type) continue;
    const key = type.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      type,
      price: row.price != null ? String(row.price) : "",
      capacity: row.capacity != null ? String(row.capacity) : "",
    });
  }
  return out;
}

function DynamicListInput({
  label,
  items,
  draft,
  onDraftChange,
  onAdd,
  onRemove,
}: {
  label: string;
  items: string[];
  draft: string;
  onDraftChange: (v: string) => void;
  onAdd: () => void;
  onRemove: (index: number) => void;
}) {
  return (
    <div>
      <label className="text-[0.6875rem] text-muted-foreground mb-1.5 block uppercase tracking-wider" style={{ fontWeight: 600 }}>
        {label}
      </label>
      <div className="flex gap-2 mb-2">
        <input
          type="text"
          value={draft}
          onChange={(e) => onDraftChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              onAdd();
            }
          }}
          placeholder={`Add ${label.toLowerCase().replace(/s$/, "")}...`}
          className="flex-1 px-3 py-2 bg-card border border-border/60 rounded-lg text-[0.8125rem] outline-none focus:border-primary/50"
        />
        <button
          type="button"
          onClick={onAdd}
          className="px-3 py-2 rounded-lg bg-primary text-white hover:bg-primary/90 shrink-0"
          title="Add"
        >
          <Plus className="w-4 h-4" />
        </button>
      </div>
      {items.length > 0 ? (
        <ul className="space-y-1.5">
          {items.map((item, i) => (
            <li
              key={`${label}-${i}`}
              className="flex items-center justify-between gap-2 text-[0.8125rem] bg-secondary/40 border border-border/50 rounded-lg px-3 py-2"
            >
              <span className="text-foreground">{item}</span>
              <button
                type="button"
                onClick={() => onRemove(i)}
                className="p-1 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

export function VendorPackagesPanel({
  categories,
  apiOrigin,
}: {
  categories: Category[];
  apiOrigin: string;
}) {
  const [rows, setRows] = useState<VendorPackageRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [panelOpen, setPanelOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [inclusionDraft, setInclusionDraft] = useState("");
  const [exclusionDraft, setExclusionDraft] = useState("");
  const [existingImages, setExistingImages] = useState<string[]>([]);
  const [newImageFiles, setNewImageFiles] = useState<File[]>([]);
  const [newImagePreviews, setNewImagePreviews] = useState<string[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const inputClass =
    "w-full px-3 py-2.5 bg-card border border-border/60 rounded-lg text-[0.8125rem] outline-none focus:border-primary/50 transition-all";

  const totalImageCount = existingImages.length + newImageFiles.length;
  const canAddMoreImages = totalImageCount < MAX_IMAGES;

  const categoryOptions = useMemo(() => {
    const names = categories.map((c) => c.name).filter(Boolean);
    return names.length ? names : ["Wedding", "Events", "Photography"];
  }, [categories]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchVendorPackages();
      setRows(Array.isArray(res?.data) ? res.data : []);
    } catch (err: unknown) {
      const ax = err as { response?: { data?: { message?: string } } };
      toast.error(ax.response?.data?.message || "Could not load packages");
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    return () => {
      newImagePreviews.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [newImagePreviews]);

  const resetPanel = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setInclusionDraft("");
    setExclusionDraft("");
    setExistingImages([]);
    setNewImageFiles([]);
    newImagePreviews.forEach((url) => URL.revokeObjectURL(url));
    setNewImagePreviews([]);
    setPanelOpen(false);
  };

  const openCreate = () => {
    resetPanel();
    setPanelOpen(true);
  };

  const openEdit = (row: VendorPackageRow) => {
    const urls = parseYoutubeUrls(
      row.youtube_urls ?? row.youtube_url ?? (row as { youtubeUrls?: unknown }).youtubeUrls,
    );
    setEditingId(row.id);
    setForm({
      name: row.name,
      category: row.category,
      price: row.price,
      description: row.description,
      youtubeUrls: urls.length ? urls : [""],
      inclusions: [...(row.inclusions || [])],
      exclusions: [...(row.exclusions || [])],
      tickets: mergeTicketsFromApi(row.tickets),
      status: row.status === "inactive" ? "inactive" : "active",
    });
    setExistingImages([...(row.images || [])]);
    setNewImageFiles([]);
    newImagePreviews.forEach((url) => URL.revokeObjectURL(url));
    setNewImagePreviews([]);
    setPanelOpen(true);
  };

  const onPickImages = (files: FileList | null) => {
    if (!files?.length) return;
    const slots = MAX_IMAGES - totalImageCount;
    if (slots <= 0) {
      toast.error(`Maximum ${MAX_IMAGES} photos allowed`);
      return;
    }
    const picked = Array.from(files).slice(0, slots);
    setNewImageFiles((prev) => [...prev, ...picked]);
    setNewImagePreviews((prev) => [
      ...prev,
      ...picked.map((f) => URL.createObjectURL(f)),
    ]);
  };

  const removeExistingImage = (index: number) => {
    setExistingImages((prev) => prev.filter((_, i) => i !== index));
  };

  const removeNewImage = (index: number) => {
    setNewImageFiles((prev) => prev.filter((_, i) => i !== index));
    setNewImagePreviews((prev) => {
      const url = prev[index];
      if (url) URL.revokeObjectURL(url);
      return prev.filter((_, i) => i !== index);
    });
  };

  const buildFormData = () => {
    const fd = new FormData();
    const youtubeUrls = form.youtubeUrls.map((u) => u.trim()).filter(Boolean);
    fd.append("name", form.name.trim());
    fd.append("category", form.category);
    fd.append("description", form.description);
    fd.append("price", form.price.trim());
    fd.append("status", form.status);
    fd.append("youtubeUrls", JSON.stringify(youtubeUrls));
    if (youtubeUrls[0]) {
      fd.append("youtubeUrl", youtubeUrls[0]);
    }
    fd.append("inclusions", JSON.stringify(form.inclusions));
    fd.append("exclusions", JSON.stringify(form.exclusions));
    fd.append("eventTypes", JSON.stringify([]));
    fd.append(
      "tickets",
      JSON.stringify(
        form.tickets
          .map((t) => ({
            type: String(t.type ?? "").trim(),
            price: Number(t.price) || 0,
            capacity: Number(t.capacity) || 0,
          }))
          .filter((t) => t.type),
      ),
    );
    if (editingId) {
      fd.append("existingImages", JSON.stringify(existingImages));
    }
    newImageFiles.forEach((file) => fd.append("images", file));
    return fd;
  };

  const savePackage = async () => {
    if (!form.name.trim() || !form.category || !hasRichTextContent(form.description) || !form.price.trim()) {
      toast.error("Package name, category, price and description are required");
      return;
    }
    const ticketRows = form.tickets
      .map((t) => ({
        type: String(t.type ?? "").trim(),
        price: Number(t.price) || 0,
        capacity: Number(t.capacity) || 0,
      }))
      .filter((t) => t.type);
    if (ticketRows.length === 0) {
      toast.error("Add at least one ticket type (name, price, capacity)");
      return;
    }
    if (ticketRows.some((t) => t.price < 0 || t.capacity < 0)) {
      toast.error("Ticket price and capacity must be 0 or more");
      return;
    }
    setSaving(true);
    try {
      const fd = buildFormData();
      if (editingId) {
        await updateVendorPackage(editingId, fd);
        toast.success("Package updated");
      } else {
        await createVendorPackage(fd);
        toast.success("Package added");
      }
      resetPanel();
      await load();
    } catch (err: unknown) {
      const ax = err as { response?: { data?: { message?: string } } };
      toast.error(ax.response?.data?.message || "Could not save package");
    } finally {
      setSaving(false);
    }
  };

  const removePackage = async (id: number) => {
    if (!window.confirm("Delete this package?")) return;
    try {
      await deleteVendorPackage(id);
      toast.success("Package deleted");
      await load();
    } catch (err: unknown) {
      const ax = err as { response?: { data?: { message?: string } } };
      toast.error(ax.response?.data?.message || "Could not delete package");
    }
  };

  const toggleStatus = async (id: number) => {
    try {
      await toggleVendorPackageStatus(id);
      await load();
    } catch (err: unknown) {
      const ax = err as { response?: { data?: { message?: string } } };
      toast.error(ax.response?.data?.message || "Could not update status");
    }
  };

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <p className="text-[0.8125rem] text-muted-foreground">
            {rows.length} package{rows.length === 1 ? "" : "s"} listed
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 bg-gradient-to-r from-primary to-purple-glow text-white px-5 py-2.5 rounded-lg text-[0.8125rem] hover:shadow-lg hover:shadow-primary/25 transition-all"
          style={{ fontWeight: 600 }}
        >
          <Plus className="w-4 h-4" /> Add Package
        </button>
      </div>

      {loading ? (
        <p className="text-[0.8125rem] text-muted-foreground p-8 text-center">Loading packages…</p>
      ) : rows.length === 0 ? (
        <div className="bg-card rounded-xl border border-border/60 border-dashed p-12 text-center">
          <Boxes className="w-12 h-12 text-muted-foreground/40 mx-auto mb-4" />
          <p className="text-[0.9375rem] text-foreground mb-1" style={{ fontWeight: 600 }}>
            No packages yet
          </p>
          <p className="text-[0.8125rem] text-muted-foreground max-w-sm mx-auto mb-6">
            Create service packages with photos, pricing, inclusions and ticket capacity.
          </p>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 bg-gradient-to-r from-primary to-purple-glow text-white px-5 py-2.5 rounded-lg text-[0.8125rem]"
            style={{ fontWeight: 600 }}
          >
            <Plus className="w-4 h-4" /> Add Package
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
          {rows.map((row) => {
            const cover = row.images?.[0]
              ? packageImageUrl(row.images[0], apiOrigin)
              : "";
            return (
              <div
                key={row.id}
                className={`bg-card rounded-xl border border-border/60 overflow-hidden transition-all ${
                  row.status === "inactive" ? "opacity-70" : "hover:shadow-lg hover:shadow-primary/5"
                }`}
              >
                <div className="relative h-40 bg-secondary/30">
                  {cover ? (
                    <img src={cover} alt={row.name} loading="lazy" className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-muted-foreground">
                      <ImageIcon className="w-10 h-10 opacity-40" />
                    </div>
                  )}
                  <span
                    className={`absolute top-2 right-2 px-2 py-0.5 rounded-full text-[0.625rem] ${
                      row.status === "active"
                        ? "bg-green-500/15 text-green-700"
                        : "bg-secondary text-muted-foreground"
                    }`}
                    style={{ fontWeight: 700 }}
                  >
                    {row.status === "active" ? "Active" : "Inactive"}
                  </span>
                </div>
                <div className="p-4">
                  <p className="text-[0.6875rem] text-primary uppercase tracking-wider" style={{ fontWeight: 600 }}>
                    {row.category}
                  </p>
                  <h3 className="text-[0.9375rem] text-foreground mt-0.5 mb-1" style={{ fontWeight: 700 }}>
                    {row.name}
                  </h3>
                  <p className="text-[0.8125rem] text-muted-foreground line-clamp-2 mb-3">
                    {stripRichText(row.description) || row.description}
                  </p>
                  <p className="text-[1rem] text-foreground mb-3" style={{ fontWeight: 700 }}>
                    ₹{row.price}
                  </p>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEdit(row)}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-border/60 text-[0.75rem] hover:bg-secondary"
                      style={{ fontWeight: 600 }}
                    >
                      <Pencil className="w-3.5 h-3.5" /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleStatus(row.id)}
                      className="px-3 py-2 rounded-lg border border-border/60 text-[0.75rem] hover:bg-secondary"
                    >
                      {row.status === "active" ? "Deactivate" : "Activate"}
                    </button>
                    <button
                      type="button"
                      onClick={() => removePackage(row.id)}
                      className="p-2 rounded-lg border border-destructive/20 text-destructive hover:bg-destructive/5"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {panelOpen ? (
        <div className="fixed inset-0 z-[60]">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={resetPanel} />
          <div className="absolute inset-y-0 right-0 w-full sm:w-1/2 bg-background border-l border-border/60 shadow-2xl flex flex-col">
            <div className="shrink-0 flex items-center justify-between px-6 py-4 border-b border-border/60 bg-background/95 backdrop-blur">
              <h2 className="text-[1.0625rem] text-foreground" style={{ fontWeight: 700 }}>
                {editingId ? "Edit Package" : "Add New Package"}
              </h2>
              <button
                type="button"
                onClick={resetPanel}
                className="w-9 h-9 rounded-lg flex items-center justify-center text-muted-foreground hover:bg-secondary"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
              <div>
                <label className="text-[0.6875rem] text-muted-foreground mb-1.5 block uppercase tracking-wider" style={{ fontWeight: 600 }}>
                  Package Name *
                </label>
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                  placeholder="e.g., Premium Wedding Photography"
                  className={inputClass}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-[0.6875rem] text-muted-foreground mb-1.5 block uppercase tracking-wider" style={{ fontWeight: 600 }}>
                    Category *
                  </label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
                    className={inputClass}
                  >
                    <option value="">Select category</option>
                    {categoryOptions.map((name) => (
                      <option key={name} value={name}>
                        {name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-[0.6875rem] text-muted-foreground mb-1.5 block uppercase tracking-wider" style={{ fontWeight: 600 }}>
                    Price *
                  </label>
                  <input
                    type="text"
                    value={form.price}
                    onChange={(e) => setForm((p) => ({ ...p, price: e.target.value }))}
                    placeholder="e.g., ₹75,000"
                    className={inputClass}
                  />
                </div>
              </div>

              <div>
                <label className="text-[0.6875rem] text-muted-foreground mb-1.5 block uppercase tracking-wider" style={{ fontWeight: 600 }}>
                  Description *
                </label>
                <PackageRichTextEditor
                  key={editingId ?? "new"}
                  instanceKey={editingId != null ? String(editingId) : "new"}
                  value={form.description}
                  onChange={(html) => setForm((p) => ({ ...p, description: html }))}
                  disabled={saving}
                />
              </div>

              <div>
                <label className="text-[0.6875rem] text-muted-foreground mb-1.5 block uppercase tracking-wider" style={{ fontWeight: 600 }}>
                  Photos (max {MAX_IMAGES})
                </label>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/jpg,image/webp"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    onPickImages(e.target.files);
                    e.target.value = "";
                  }}
                />
                <button
                  type="button"
                  disabled={!canAddMoreImages}
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full border-2 border-dashed border-border/70 rounded-xl p-6 text-center hover:border-primary/40 hover:bg-primary/5 transition-colors disabled:opacity-50"
                >
                  <Upload className="w-6 h-6 text-muted-foreground mx-auto mb-2" />
                  <p className="text-[0.8125rem] text-foreground" style={{ fontWeight: 600 }}>
                    Click to upload images
                  </p>
                  <p className="text-[0.6875rem] text-muted-foreground mt-1">
                    PNG, JPG (max {MAX_IMAGES} files per save)
                  </p>
                </button>
                {(existingImages.length > 0 || newImagePreviews.length > 0) && (
                  <div className="flex flex-wrap gap-2 mt-3">
                    {existingImages.map((img, i) => (
                      <div key={`ex-${i}`} className="relative w-20 h-20 rounded-lg overflow-hidden border border-border/60 shrink-0">
                        <img
                          src={packageImageUrl(img, apiOrigin)}
                          alt=""
                          className="w-full h-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => removeExistingImage(i)}
                          className="absolute top-1 right-1 w-6 h-6 rounded-full bg-black/60 text-white flex items-center justify-center"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                    {newImagePreviews.map((url, i) => (
                      <div key={`new-${i}`} className="relative w-20 h-20 rounded-lg overflow-hidden border border-border/60 shrink-0">
                        <img src={url} alt="" className="w-full h-full object-cover" />
                        <button
                          type="button"
                          onClick={() => removeNewImage(i)}
                          className="absolute top-1 right-1 w-6 h-6 rounded-full bg-black/60 text-white flex items-center justify-center"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <label className="text-[0.6875rem] text-muted-foreground mb-1.5 block uppercase tracking-wider" style={{ fontWeight: 600 }}>
                  YouTube video URLs (optional)
                </label>
                <div className="space-y-2">
                  {form.youtubeUrls.map((url, index) => (
                    <div key={`yt-${index}`} className="flex gap-2">
                      <input
                        type="url"
                        value={url}
                        onChange={(e) => {
                          const updated = [...form.youtubeUrls];
                          updated[index] = e.target.value;
                          setForm((p) => ({ ...p, youtubeUrls: updated }));
                        }}
                        placeholder="https://www.youtube.com/watch?v=... or https://youtu.be/..."
                        className={inputClass}
                      />
                      {form.youtubeUrls.length > 1 ? (
                        <button
                          type="button"
                          onClick={() =>
                            setForm((p) => ({
                              ...p,
                              youtubeUrls: p.youtubeUrls.filter((_, i) => i !== index),
                            }))
                          }
                          className="px-3 py-2 rounded-lg border border-border/60 text-muted-foreground hover:text-destructive hover:border-destructive/30 shrink-0"
                          title="Remove URL"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      ) : null}
                    </div>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => setForm((p) => ({ ...p, youtubeUrls: [...p.youtubeUrls, ""] }))}
                  className="mt-2 inline-flex items-center gap-1.5 text-[0.8125rem] text-primary hover:text-primary/80"
                  style={{ fontWeight: 600 }}
                >
                  <Plus className="w-3.5 h-3.5" /> Add more
                </button>
                <p className="text-[0.6875rem] text-muted-foreground mt-1">
                  Paste public YouTube links to show previews on your package.
                </p>
              </div>

              <DynamicListInput
                label="Inclusions"
                items={form.inclusions}
                draft={inclusionDraft}
                onDraftChange={setInclusionDraft}
                onAdd={() => {
                  const v = inclusionDraft.trim();
                  if (!v) return;
                  setForm((p) => ({ ...p, inclusions: [...p.inclusions, v] }));
                  setInclusionDraft("");
                }}
                onRemove={(i) =>
                  setForm((p) => ({ ...p, inclusions: p.inclusions.filter((_, idx) => idx !== i) }))
                }
              />

              <DynamicListInput
                label="Exclusions"
                items={form.exclusions}
                draft={exclusionDraft}
                onDraftChange={setExclusionDraft}
                onAdd={() => {
                  const v = exclusionDraft.trim();
                  if (!v) return;
                  setForm((p) => ({ ...p, exclusions: [...p.exclusions, v] }));
                  setExclusionDraft("");
                }}
                onRemove={(i) =>
                  setForm((p) => ({ ...p, exclusions: p.exclusions.filter((_, idx) => idx !== i) }))
                }
              />

              <div>
                <div className="flex items-center justify-between gap-3 mb-2">
                  <label className="text-[0.6875rem] text-muted-foreground uppercase tracking-wider" style={{ fontWeight: 600 }}>
                    Ticket price & capacity
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setForm((p) => ({
                        ...p,
                        tickets: [...p.tickets, { type: "", price: "", capacity: "" }],
                      }))
                    }
                    className="inline-flex items-center gap-1.5 text-[0.8125rem] text-primary hover:text-primary/80"
                    style={{ fontWeight: 600 }}
                  >
                    <Plus className="w-3.5 h-3.5" /> Add
                  </button>
                </div>
                {form.tickets.length === 0 ? (
                  <p className="text-[0.75rem] text-muted-foreground rounded-lg border border-dashed border-border/60 px-3 py-4">
                    No ticket types yet. Click <span style={{ fontWeight: 600 }}>Add</span> for Adult, Child, Couple, etc.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    {form.tickets.map((ticket, index) => (
                      <div
                        key={`ticket-${index}`}
                        className="rounded-lg border border-border/60 p-3 bg-secondary/20 space-y-2 relative"
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setForm((p) => ({
                              ...p,
                              tickets: p.tickets.filter((_, i) => i !== index),
                            }))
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
                            const updated = [...form.tickets];
                            updated[index] = { ...updated[index], type: e.target.value };
                            setForm({ ...form, tickets: updated });
                          }}
                          className={inputClass}
                        />
                        <input
                          type="number"
                          min={0}
                          placeholder="Price"
                          value={ticket.price}
                          onChange={(e) => {
                            const updated = [...form.tickets];
                            updated[index] = { ...updated[index], price: e.target.value };
                            const next = { ...form, tickets: updated };
                            if (
                              (!form.price.trim() ||
                                String(ticket.type).toLowerCase() === "adult") &&
                              e.target.value.trim() !== ""
                            ) {
                              next.price = e.target.value;
                            }
                            setForm(next);
                          }}
                          className={inputClass}
                        />
                        <input
                          type="number"
                          min={0}
                          placeholder="Capacity"
                          value={ticket.capacity}
                          onChange={(e) => {
                            const updated = [...form.tickets];
                            updated[index] = { ...updated[index], capacity: e.target.value };
                            setForm({ ...form, tickets: updated });
                          }}
                          className={inputClass}
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <label className="text-[0.6875rem] text-muted-foreground mb-2 block uppercase tracking-wider" style={{ fontWeight: 600 }}>
                  Status
                </label>
                <div className="flex gap-4">
                  {(["active", "inactive"] as const).map((s) => (
                    <label key={s} className="inline-flex items-center gap-2 text-[0.8125rem] cursor-pointer capitalize">
                      <input
                        type="radio"
                        name="package-status"
                        checked={form.status === s}
                        onChange={() => setForm((p) => ({ ...p, status: s }))}
                        className="accent-primary"
                      />
                      {s}
                    </label>
                  ))}
                </div>
              </div>
            </div>

            <div className="shrink-0 flex gap-3 px-6 py-4 border-t border-border/60 bg-background/95 backdrop-blur">
              <button
                type="button"
                onClick={resetPanel}
                className="flex-1 px-4 py-2.5 rounded-lg border border-border/60 text-[0.8125rem] hover:bg-secondary"
                style={{ fontWeight: 600 }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={savePackage}
                disabled={saving}
                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-primary text-white text-[0.8125rem] hover:bg-primary/90 disabled:opacity-60"
                style={{ fontWeight: 600 }}
              >
                <Check className="w-4 h-4" />
                {saving ? "Saving…" : editingId ? "Update Package" : "Add Package"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </motion.div>
  );
}
