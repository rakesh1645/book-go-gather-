import { useCallback, useEffect, useRef, useState, type ChangeEvent } from "react";
import { toast } from "sonner";
import adminApi from "../../api/adminApi";
import API from "../../api/api";
import { Pencil, Plus, Trash2, Layers, ChevronRight, X } from "lucide-react";
import { getApiOrigin } from "../utils/poolEvents";
import { slugifyCategoryName } from "../utils/categoriesApi";

export type DynamicFieldType = "text" | "number" | "textarea" | "option";

export interface DynamicFieldRow {
  key: string;
  label: string;
  type: DynamicFieldType;
  /** Hint text inside vendor form inputs (text, number, textarea). */
  placeholder?: string;
  options?: string[];
}

interface CategoryRow {
  id: number;
  name: string;
  slug?: string | null;
  description?: string | null;
  content?: string | null;
  icon?: string | null;
  og_image?: string | null;
  meta_title?: string | null;
  meta_desc?: string | null;
  meta_keywords?: string | null;
  meta_author?: string | null;
  explore_by?: boolean | number | null;
  /** Service charge percent, digits only in DB (e.g. "5" → show as 5%). */
  service_charges?: string | null;
  parent_id?: number | null;
  status: string;
  input_object?: DynamicFieldRow[] | null;
  parent?: { id: number; name: string; parent_id?: number | null } | null;
}

const FIELD_TYPES: DynamicFieldType[] = ["text", "number", "textarea", "option"];

function depthPrefix(cat: CategoryRow, byId: Map<number, CategoryRow>): number {
  let d = 0;
  let pid = cat.parent_id ?? null;
  let guard = 0;
  while (pid != null && guard++ < 64) {
    d++;
    const p = byId.get(pid);
    if (!p) break;
    pid = p.parent_id ?? null;
  }
  return d;
}

/** All descendant categories (direct + nested) under `parentId`, excluding `parentId`. */
function descendantsOf(parentId: number, rows: CategoryRow[]): CategoryRow[] {
  const out: CategoryRow[] = [];
  const queue = rows.filter((r) => r.parent_id === parentId);
  while (queue.length) {
    const c = queue.shift()!;
    out.push(c);
    queue.push(...rows.filter((r) => r.parent_id === c.id));
  }
  return out;
}

const emptyField = (): DynamicFieldRow => ({
  key: "",
  label: "",
  type: "text",
  placeholder: "",
  options: [],
});

/** Whole-number percent only: strip % and non-digits, max 3 digits (0–100). */
function parsePercentDigitsInput(raw: unknown): string {
  return String(raw ?? "")
    .replace(/%/g, "")
    .replace(/\D/g, "")
    .slice(0, 3);
}

function formatServiceChargesPercent(raw: unknown): string | null {
  const d = parsePercentDigitsInput(raw);
  if (d === "") return null;
  const n = parseInt(d, 10);
  if (!Number.isFinite(n) || n < 0) return null;
  return String(Math.min(n, 100));
}

function parseDynamicFields(raw: unknown): DynamicFieldRow[] {
  let parsed = raw;
  if (typeof parsed === "string") {
    try {
      parsed = JSON.parse(parsed);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(parsed)) return [];
  return parsed
    .filter((f) => f && typeof f === "object")
    .map((f) => {
      const row = f as Record<string, unknown>;
      const type = String(row.type || "text") as DynamicFieldType;
      return {
        key: String(row.key || ""),
        label: String(row.label || ""),
        type: FIELD_TYPES.includes(type) ? type : "text",
        placeholder:
          row.placeholder != null ? String(row.placeholder).trim() : "",
        options: Array.isArray(row.options)
          ? row.options.map((o) => String(o))
          : typeof row.options === "string"
            ? row.options.split(",").map((o) => o.trim()).filter(Boolean)
            : [],
      };
    })
    .filter((f) => f.key.trim() && f.label.trim());
}

export function AdminCategoriesPanel() {
  const apiOrigin = getApiOrigin();
  const [rows, setRows] = useState<CategoryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");
  const [content, setContent] = useState("");
  const [contentMode, setContentMode] = useState<"visual" | "html">("visual");
  const [metaTitle, setMetaTitle] = useState("");
  const [metaDesc, setMetaDesc] = useState("");
  const [metaKeywords, setMetaKeywords] = useState("");
  const [metaAuthor, setMetaAuthor] = useState("");
  const [icon, setIcon] = useState("");
  const [iconUploading, setIconUploading] = useState(false);
  const [ogImage, setOgImage] = useState("");
  const [ogImageUploading, setOgImageUploading] = useState(false);
  const [parentId, setParentId] = useState<string>("");
  const [status, setStatus] = useState<"active" | "inactive">("active");
  const [exploreBy, setExploreBy] = useState(false);
  const [serviceCharges, setServiceCharges] = useState("");
  const [fields, setFields] = useState<DynamicFieldRow[]>([]);
  const iconInputRef = useRef<HTMLInputElement>(null);
  const ogImageInputRef = useRef<HTMLInputElement>(null);
  const contentEditorRef = useRef<HTMLDivElement>(null);
  const [deleteCascadeDialog, setDeleteCascadeDialog] = useState<{
    category: CategoryRow;
    descendants: CategoryRow[];
  } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApi.get("/category-list");
      const data = res.data?.data;
      setRows(
        Array.isArray(data)
          ? data.map((r) => ({
              ...r,
              input_object: parseDynamicFields(r.input_object),
            }))
          : [],
      );
    } catch (e: unknown) {
      const err = e as { response?: { data?: { error?: string; message?: string } } };
      toast.error(
        err.response?.data?.error ||
          err.response?.data?.message ||
          "Failed to load categories",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (contentMode !== "visual") return;
    const editor = contentEditorRef.current;
    if (!editor) return;
    if (editor.innerHTML !== content) {
      editor.innerHTML = content || "";
    }
  }, [contentMode, content, modalOpen]);

  const byId = new Map(rows.map((r) => [r.id, r]));

  const resolveIconUrl = (value?: string | null) => {
    const raw = String(value || "");
    if (!raw) return "";
    if (raw.startsWith("http")) return raw;
    return `${apiOrigin}${raw}`;
  };

  const stripHtml = (html: string) =>
    html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();

  const applyEditorCommand = (command: string) => {
    if (contentMode !== "visual") return;
    const editor = contentEditorRef.current;
    if (!editor) return;
    editor.focus();
    document.execCommand(command);
    setContent(editor.innerHTML);
  };

  const insertEditorLink = () => {
    if (contentMode !== "visual") return;
    const editor = contentEditorRef.current;
    if (!editor) return;
    const url = window.prompt("Enter URL (https://...)");
    if (!url) return;
    editor.focus();
    document.execCommand("createLink", false, url);
    setContent(editor.innerHTML);
  };

  const openCreate = () => {
    setEditingId(null);
    setName("");
    setSlug("");
    setDescription("");
    setContent("");
    setContentMode("visual");
    setMetaTitle("");
    setMetaDesc("");
    setMetaKeywords("");
    setMetaAuthor("");
    setIcon("");
    setOgImage("");
    setParentId("");
    setStatus("active");
    setExploreBy(false);
    setServiceCharges("");
    setFields([]);
    setModalOpen(true);
  };

  const openEdit = (c: CategoryRow) => {
    setEditingId(c.id);
    setName(c.name);
    setSlug(c.slug ?? "");
    setDescription(c.description ?? "");
    setContent(c.content ?? "");
    setContentMode("visual");
    setMetaTitle(c.meta_title ?? "");
    setMetaDesc(c.meta_desc ?? "");
    setMetaKeywords(c.meta_keywords ?? "");
    setMetaAuthor(c.meta_author ?? "");
    setIcon(c.icon ?? "");
    setOgImage(c.og_image ?? "");
    setParentId(c.parent_id != null ? String(c.parent_id) : "");
    setStatus(c.status === "inactive" ? "inactive" : "active");
    setExploreBy(Boolean(Number(c.explore_by ?? 0)));
    setServiceCharges(parsePercentDigitsInput(c.service_charges));
    setFields(parseDynamicFields(c.input_object));
    setModalOpen(true);
  };

  const toggleExploreBy = async (row: CategoryRow, checked: boolean) => {
    try {
      await adminApi.put(`/category/${row.id}`, { explore_by: checked ? 1 : 0 });
      setRows((prev) =>
        prev.map((r) =>
          r.id === row.id ? { ...r, explore_by: checked ? 1 : 0 } : r,
        ),
      );
      toast.success(`Explore By set to ${checked ? 1 : 0}`);
    } catch (e: unknown) {
      const err = e as { response?: { data?: { error?: string; message?: string } } };
      toast.error(err.response?.data?.error || err.response?.data?.message || "Update failed");
    }
  };

  const handleIconChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Icon must be 5MB or smaller");
      return;
    }
    setIconUploading(true);
    try {
      const fd = new FormData();
      fd.append("image", file);
      const res = await API.post("/upload-event-image", fd);
      const url = res.data?.url as string | undefined;
      if (url) {
        setIcon(url);
        toast.success("Icon uploaded");
      }
    } catch (err: unknown) {
      const ax = err as { response?: { data?: { message?: string } } };
      toast.error(ax.response?.data?.message || "Icon upload failed");
    } finally {
      setIconUploading(false);
      e.target.value = "";
    }
  };

  const handleOgImageChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Image must be 5MB or smaller");
      return;
    }
    setOgImageUploading(true);
    try {
      const fd = new FormData();
      fd.append("image", file);
      const res = await API.post("/upload-event-image", fd);
      const url = res.data?.url as string | undefined;
      if (url) {
        setOgImage(url);
        toast.success("Share image uploaded");
      }
    } catch (err: unknown) {
      const ax = err as { response?: { data?: { message?: string } } };
      toast.error(ax.response?.data?.message || "Upload failed");
    } finally {
      setOgImageUploading(false);
      e.target.value = "";
    }
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error("Name is required");
      return;
    }
    const payload = {
      name: name.trim(),
      slug: slug.trim(),
      description: description.trim() || null,
      content: content.trim() || null,
      icon: icon || null,
      og_image: ogImage.trim() || null,
      meta_title: metaTitle.trim() || null,
      meta_desc: metaDesc.trim() || null,
      meta_keywords: metaKeywords.trim() || null,
      meta_author: metaAuthor.trim() || null,
      parent_id: parentId === "" ? null : Number(parentId),
      status,
      explore_by: exploreBy ? 1 : 0,
      service_charges: formatServiceChargesPercent(serviceCharges),
      input_object: fields.length ? fields : null,
    };
    try {
      if (editingId != null) {
        await adminApi.put(`/category/${editingId}`, payload);
        toast.success("Category updated");
      } else {
        await adminApi.post("/create-category", payload);
        toast.success("Category created");
      }
      setModalOpen(false);
      load();
    } catch (e: unknown) {
      const err = e as {
        response?: { data?: { error?: string; message?: string; details?: string } };
      };
      toast.error(
        err.response?.data?.error ||
          err.response?.data?.message ||
          "Save failed",
      );
    }
  };

  const performDelete = useCallback(
    async (id: number) => {
      try {
        await adminApi.delete(`/category/${id}`, {
          params: { cascade: "1" },
        });
        toast.success("Deleted");
        setDeleteCascadeDialog(null);
        load();
      } catch (e: unknown) {
        const err = e as { response?: { data?: { error?: string } } };
        toast.error(err.response?.data?.error || "Delete failed");
      }
    },
    [load],
  );

  const remove = async (c: CategoryRow) => {
    const desc = descendantsOf(c.id, rows);
    if (desc.length > 0) {
      const sorted = [...desc].sort(
        (a, b) => depthPrefix(a, byId) - depthPrefix(b, byId),
      );
      setDeleteCascadeDialog({ category: c, descendants: sorted });
      return;
    }
    if (
      !confirm(`Delete category "${c.name}"? This cannot be undone.`)
    ) {
      return;
    }
    await performDelete(c.id);
  };

  const parentOptions = rows.filter((r) => r.id !== editingId);

  return (
    <div>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <p className="text-[0.8125rem] text-muted-foreground max-w-xl">
          Manage categories with optional parent/child hierarchy. Dynamic fields
          are stored as JSON in <code className="text-primary">input_object</code>{" "}
          (text, number, textarea, option). Category content + SEO fields are
          also available for listing pages.
        </p>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-primary text-white text-[0.8125rem] hover:opacity-95 transition-opacity shrink-0"
          style={{ fontWeight: 600 }}
        >
          <Plus className="w-4 h-4" /> Add category
        </button>
      </div>

      <div className="bg-card rounded-xl border border-border/60 overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-[0.8125rem] text-muted-foreground">
            Loading…
          </div>
        ) : rows.length === 0 ? (
          <div className="p-10 text-center text-[0.8125rem] text-muted-foreground">
            No categories yet. Add one, or run the DB migration if the API errors
            (see <code className="text-primary">BACKEND/migrations</code>).
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border/60">
                  {[
                    "Category",
                    "Slug",
                    "SEO Title",
                    "Service charges",
                    "Icon",
                    "Parent",
                    "Status",
                    "Explore By",
                    "Dynamic fields",
                    "",
                  ].map(
                    (h) => (
                      <th
                        key={h}
                        className="text-left px-5 py-3 text-[0.6875rem] text-muted-foreground uppercase tracking-wider"
                        style={{ fontWeight: 600 }}
                      >
                        {h}
                      </th>
                    ),
                  )}
                </tr>
              </thead>
              <tbody>
                {rows.map((c) => {
                  const d = depthPrefix(c, byId);
                  const prefix = d > 0 ? "— ".repeat(d) : "";
                  const n = (c.input_object?.length ?? 0) || 0;
                  const svcPct = formatServiceChargesPercent(c.service_charges);
                  return (
                    <tr
                      key={c.id}
                      className="border-b border-border/40 last:border-0 hover:bg-secondary/30 transition-colors"
                    >
                      <td className="px-5 py-3.5">
                        <div className="flex items-start gap-1">
                          {d > 0 && (
                            <ChevronRight className="w-3.5 h-3.5 text-muted-foreground mt-0.5 shrink-0 opacity-60" />
                          )}
                          <div>
                            <p
                              className="text-[0.8125rem] text-foreground"
                              style={{ fontWeight: 600 }}
                            >
                              <span className="text-muted-foreground font-normal">
                                {prefix}
                              </span>
                              {c.name}
                            </p>
                            {c.description || c.content ? (
                              <p className="text-[0.6875rem] text-muted-foreground line-clamp-1">
                                {c.description || stripHtml(c.content ?? "")}
                              </p>
                            ) : null}
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3.5 align-top">
                        <code className="text-[0.6875rem] text-foreground/90 break-all">
                          {c.slug?.trim() || slugifyCategoryName(c.name)}
                        </code>
                      </td>
                      <td className="px-5 py-3.5">
                        <p className="text-[0.75rem] text-foreground line-clamp-1" style={{ fontWeight: 500 }}>
                          {c.meta_title || "—"}
                        </p>
                      </td>
                      <td className="px-5 py-3.5 align-top max-w-[100px]">
                        <p
                          className="text-[0.75rem] text-foreground tabular-nums"
                          style={{ fontWeight: 600 }}
                          title={svcPct ? `${svcPct}%` : undefined}
                        >
                          {svcPct ? `${svcPct}%` : "—"}
                        </p>
                      </td>
                      <td className="px-5 py-3.5">
                        {c.icon ? (
                          <img
                            src={resolveIconUrl(c.icon)}
                            alt={`${c.name} icon`}
                            loading="lazy"
                            className="w-10 h-10 rounded-md object-cover border border-border/60"
                          />
                        ) : (
                          <span className="text-[0.8125rem] text-muted-foreground">—</span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-[0.8125rem] text-muted-foreground">
                        {c.parent?.name ?? "—"}
                      </td>
                      <td className="px-5 py-3.5">
                        <span
                          className={`text-[0.6875rem] px-2 py-0.5 rounded-md border ${
                            c.status === "active"
                              ? "bg-green-500/8 text-green-600 border-green-500/15"
                              : "bg-secondary text-muted-foreground border-border"
                          }`}
                          style={{ fontWeight: 600 }}
                        >
                          {c.status}
                        </span>
                      </td>
                      <td className="px-5 py-3.5">
                        <label className="inline-flex items-center gap-2 text-[0.75rem] text-foreground">
                          <input
                            type="checkbox"
                            checked={Boolean(Number(c.explore_by ?? 0))}
                            onChange={(e) => toggleExploreBy(c, e.target.checked)}
                            className="w-4 h-4 accent-primary"
                          />
                          {Boolean(Number(c.explore_by ?? 0)) ? "1" : "0"}
                        </label>
                      </td>
                      <td className="px-5 py-3.5 text-[0.8125rem] text-foreground">
                        {n ? (
                          <span className="inline-flex items-center gap-1">
                            <Layers className="w-3.5 h-3.5 text-primary" />
                            {n} field{n !== 1 ? "s" : ""}
                          </span>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex gap-1.5 justify-end">
                          <button
                            type="button"
                            onClick={() => openEdit(c)}
                            className="p-2 rounded-md hover:bg-secondary transition-colors"
                            title="Edit"
                          >
                            <Pencil className="w-4 h-4 text-muted-foreground" />
                          </button>
                          <button
                            type="button"
                            onClick={() => remove(c)}
                            className="p-2 rounded-md hover:bg-red-500/10 transition-colors"
                            title="Delete"
                          >
                            <Trash2 className="w-4 h-4 text-red-500/80" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-[100]">
          <button
            type="button"
            aria-label="Close panel"
            onClick={() => setModalOpen(false)}
            className="absolute inset-0 bg-black/45 backdrop-blur-[1px]"
          />
          <aside
            className="absolute right-0 top-0 h-full w-full sm:w-[32rem] bg-card border-l border-border/60 shadow-2xl overflow-y-auto"
            role="dialog"
            aria-modal="true"
          >
            <form onSubmit={save} className="p-6 space-y-4">
              <div className="flex items-center justify-between">
              <h3
                className="text-[1rem] text-foreground mb-1"
                style={{ fontWeight: 700 }}
              >
                {editingId != null ? "Edit category" : "New category"}
              </h3>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="p-2 rounded-md hover:bg-secondary transition-colors"
                  title="Close"
                >
                  <X className="w-4 h-4 text-muted-foreground" />
                </button>
              </div>
              <div>
                <label className="text-[0.6875rem] text-muted-foreground uppercase tracking-wider block mb-1.5" style={{ fontWeight: 600 }}>
                  Name
                </label>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2.5 bg-background border border-border rounded-lg text-[0.8125rem] outline-none focus:border-primary/50"
                  required
                />
              </div>
              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label className="text-[0.6875rem] text-muted-foreground uppercase tracking-wider block" style={{ fontWeight: 600 }}>
                    URL slug
                  </label>
                  <button
                    type="button"
                    onClick={() => setSlug(slugifyCategoryName(name))}
                    className="text-[0.6875rem] text-primary hover:underline"
                    style={{ fontWeight: 600 }}
                  >
                    Generate from name
                  </button>
                </div>
                <input
                  value={slug}
                  onChange={(e) => setSlug(e.target.value)}
                  className="w-full px-3 py-2.5 bg-background border border-border rounded-lg text-[0.8125rem] outline-none focus:border-primary/50 font-mono"
                  placeholder="e.g. water-parks (optional — defaults from name)"
                  autoComplete="off"
                />
                <p className="text-[0.6875rem] text-muted-foreground mt-1">
                  Used in links like <code className="text-primary">/events?cat=…</code>. Leave empty to auto-generate from the name.
                </p>
              </div>
              <div>
                <label className="text-[0.6875rem] text-muted-foreground uppercase tracking-wider block mb-1.5" style={{ fontWeight: 600 }}>
                  Description
                </label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={2}
                  className="w-full px-3 py-2.5 bg-background border border-border rounded-lg text-[0.8125rem] outline-none focus:border-primary/50 resize-y"
                />
              </div>
              <div>
                <label
                  className="text-[0.6875rem] text-muted-foreground uppercase tracking-wider block mb-1.5"
                  style={{ fontWeight: 600 }}
                >
                  Service charges (%)
                </label>
                <div className="flex rounded-lg border border-border overflow-hidden focus-within:ring-2 focus-within:ring-primary/15 focus-within:border-primary/40">
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    autoComplete="off"
                    value={serviceCharges}
                    onChange={(e) => {
                      let next = parsePercentDigitsInput(e.target.value);
                      if (next !== "") {
                        const n = parseInt(next, 10);
                        if (Number.isFinite(n) && n > 100) next = "100";
                      }
                      setServiceCharges(next);
                    }}
                    placeholder="0"
                    className="min-w-0 flex-1 px-3 py-2.5 bg-background border-0 text-[0.8125rem] outline-none tabular-nums"
                    aria-label="Service charges percent value"
                  />
                  <span
                    className="flex items-center px-3 py-2.5 bg-muted/80 text-muted-foreground text-[0.8125rem] border-l border-border select-none shrink-0"
                    style={{ fontWeight: 700 }}
                    aria-hidden
                  >
                    %
                  </span>
                </div>
                <p className="text-[0.6875rem] text-muted-foreground mt-1">
                  Digits only (e.g. 5 for 5%). Optional — leave empty if not used.
                </p>
              </div>
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-[0.6875rem] text-muted-foreground uppercase tracking-wider block" style={{ fontWeight: 600 }}>
                    Category Content
                  </label>
                  <div className="inline-flex rounded-md border border-border overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setContentMode("visual")}
                      className={`px-2.5 py-1 text-[0.6875rem] ${contentMode === "visual" ? "bg-primary text-white" : "bg-background text-muted-foreground"}`}
                      style={{ fontWeight: 600 }}
                    >
                      Visual
                    </button>
                    <button
                      type="button"
                      onClick={() => setContentMode("html")}
                      className={`px-2.5 py-1 text-[0.6875rem] ${contentMode === "html" ? "bg-primary text-white" : "bg-background text-muted-foreground"}`}
                      style={{ fontWeight: 600 }}
                    >
                      HTML
                    </button>
                  </div>
                </div>
                {contentMode === "visual" ? (
                  <div className="border border-border rounded-lg overflow-hidden">
                    <div className="flex items-center gap-1 p-2 border-b border-border bg-secondary/30">
                      <button type="button" onClick={() => applyEditorCommand("bold")} className="px-2 py-1 text-[0.6875rem] rounded hover:bg-background border border-border/60">B</button>
                      <button type="button" onClick={() => applyEditorCommand("italic")} className="px-2 py-1 text-[0.6875rem] rounded hover:bg-background border border-border/60"><em>I</em></button>
                      <button type="button" onClick={() => applyEditorCommand("underline")} className="px-2 py-1 text-[0.6875rem] rounded hover:bg-background border border-border/60"><u>U</u></button>
                      <button type="button" onClick={() => applyEditorCommand("insertUnorderedList")} className="px-2 py-1 text-[0.6875rem] rounded hover:bg-background border border-border/60">• List</button>
                      <button type="button" onClick={insertEditorLink} className="px-2 py-1 text-[0.6875rem] rounded hover:bg-background border border-border/60">Link</button>
                    </div>
                    <div
                      ref={contentEditorRef}
                      contentEditable
                      suppressContentEditableWarning
                      onInput={(e) =>
                        setContent((e.target as HTMLDivElement).innerHTML)
                      }
                      className="min-h-[160px] p-3 bg-background text-[0.8125rem] outline-none"
                    />
                  </div>
                ) : (
                  <textarea
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                    rows={7}
                    className="w-full px-3 py-2.5 bg-background border border-border rounded-lg text-[0.8125rem] outline-none focus:border-primary/50 font-mono"
                    placeholder="<p>Category HTML content...</p>"
                  />
                )}
                <p className="text-[0.6875rem] text-muted-foreground mt-1.5">
                  Supports direct text in Visual mode and raw HTML in HTML mode.
                </p>
              </div>
              <div className="border border-border/60 rounded-lg p-3 space-y-3 bg-secondary/20">
                <p className="text-[0.75rem] text-foreground" style={{ fontWeight: 600 }}>
                  SEO Metadata
                </p>
                <div>
                  <label className="text-[0.6875rem] text-muted-foreground uppercase tracking-wider block mb-1.5" style={{ fontWeight: 600 }}>
                    Meta Title
                  </label>
                  <input
                    value={metaTitle}
                    onChange={(e) => setMetaTitle(e.target.value)}
                    className="w-full px-3 py-2.5 bg-background border border-border rounded-lg text-[0.8125rem] outline-none focus:border-primary/50"
                    placeholder="Best Trekking Experiences in Jaipur | GoGatherHub"
                  />
                </div>
                <div>
                  <label className="text-[0.6875rem] text-muted-foreground uppercase tracking-wider block mb-1.5" style={{ fontWeight: 600 }}>
                    Meta Description
                  </label>
                  <textarea
                    value={metaDesc}
                    onChange={(e) => setMetaDesc(e.target.value)}
                    rows={2}
                    className="w-full px-3 py-2.5 bg-background border border-border rounded-lg text-[0.8125rem] outline-none focus:border-primary/50 resize-y"
                    placeholder="Short SEO description for search engines..."
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[0.6875rem] text-muted-foreground uppercase tracking-wider block mb-1.5" style={{ fontWeight: 600 }}>
                      Meta Keywords
                    </label>
                    <input
                      value={metaKeywords}
                      onChange={(e) => setMetaKeywords(e.target.value)}
                      className="w-full px-3 py-2.5 bg-background border border-border rounded-lg text-[0.8125rem] outline-none focus:border-primary/50"
                      placeholder="trekking, jaipur, adventure"
                    />
                  </div>
                  <div>
                    <label className="text-[0.6875rem] text-muted-foreground uppercase tracking-wider block mb-1.5" style={{ fontWeight: 600 }}>
                      Meta Author
                    </label>
                    <input
                      value={metaAuthor}
                      onChange={(e) => setMetaAuthor(e.target.value)}
                      className="w-full px-3 py-2.5 bg-background border border-border rounded-lg text-[0.8125rem] outline-none focus:border-primary/50"
                      placeholder="GoGatherHub Team"
                    />
                  </div>
                </div>
              </div>
              <div>
                <label className="text-[0.6875rem] text-muted-foreground uppercase tracking-wider block mb-1.5" style={{ fontWeight: 600 }}>
                  Category icon
                </label>
                <input
                  ref={iconInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleIconChange}
                />
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => iconInputRef.current?.click()}
                    disabled={iconUploading}
                    className="px-3 py-2 border border-border rounded-lg text-[0.75rem] hover:bg-secondary disabled:opacity-60"
                    style={{ fontWeight: 600 }}
                  >
                    {iconUploading ? "Uploading..." : "Choose icon"}
                  </button>
                  {icon ? (
                    <img
                      src={resolveIconUrl(icon)}
                      alt="Category icon preview"
                      loading="lazy"
                      className="w-10 h-10 rounded-md object-cover border border-border/60"
                    />
                  ) : (
                    <span className="text-[0.75rem] text-muted-foreground">
                      No icon selected
                    </span>
                  )}
                </div>
              </div>
              <div>
                <label className="text-[0.6875rem] text-muted-foreground uppercase tracking-wider block mb-1.5" style={{ fontWeight: 600 }}>
                  OG / Twitter share image
                </label>
                <p className="text-[0.6875rem] text-muted-foreground mb-2">
                  Used for <code className="text-[0.65rem]">og:image</code> and{" "}
                  <code className="text-[0.65rem]">twitter:image</code> on category listing URLs (e.g.{" "}
                  <code className="text-[0.65rem]">/events/your-slug-city</code>). If empty, a real uploaded{" "}
                  <strong className="text-foreground">category icon</strong> path is used; otherwise the site logo.
                </p>
                <input
                  ref={ogImageInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleOgImageChange}
                />
                <div className="flex items-center gap-3 flex-wrap">
                  <button
                    type="button"
                    onClick={() => ogImageInputRef.current?.click()}
                    disabled={ogImageUploading}
                    className="px-3 py-2 border border-border rounded-lg text-[0.75rem] hover:bg-secondary disabled:opacity-60"
                    style={{ fontWeight: 600 }}
                  >
                    {ogImageUploading ? "Uploading..." : "Upload share image"}
                  </button>
                  {ogImage ? (
                    <img
                      src={resolveIconUrl(ogImage)}
                      alt="OG image preview"
                      loading="lazy"
                      className="h-14 w-auto max-w-[200px] rounded-md object-contain border border-border/60"
                    />
                  ) : (
                    <span className="text-[0.75rem] text-muted-foreground">Optional — 1200×630 recommended</span>
                  )}
                </div>
              </div>
              <div>
                <label className="text-[0.6875rem] text-muted-foreground uppercase tracking-wider block mb-1.5" style={{ fontWeight: 600 }}>
                  Parent category
                </label>
                <select
                  value={parentId}
                  onChange={(e) => setParentId(e.target.value)}
                  className="w-full px-3 py-2.5 bg-background border border-border rounded-lg text-[0.8125rem] outline-none focus:border-primary/50"
                >
                  <option value="">None (top level)</option>
                  {parentOptions.map((p) => (
                    <option key={p.id} value={p.id}>
                      {`${"— ".repeat(depthPrefix(p, byId))}${p.name}`}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[0.6875rem] text-muted-foreground uppercase tracking-wider block mb-1.5" style={{ fontWeight: 600 }}>
                  Status
                </label>
                <select
                  value={status}
                  onChange={(e) =>
                    setStatus(e.target.value as "active" | "inactive")
                  }
                  className="w-full px-3 py-2.5 bg-background border border-border rounded-lg text-[0.8125rem] outline-none focus:border-primary/50"
                >
                  <option value="active">active</option>
                  <option value="inactive">inactive</option>
                </select>
              </div>
              <div>
                <label className="text-[0.6875rem] text-muted-foreground uppercase tracking-wider block mb-1.5" style={{ fontWeight: 600 }}>
                  Explore By
                </label>
                <label className="inline-flex items-center gap-2 text-[0.8125rem] text-foreground">
                  <input
                    type="checkbox"
                    checked={exploreBy}
                    onChange={(e) => setExploreBy(e.target.checked)}
                    className="w-4 h-4 accent-primary"
                  />
                  {exploreBy ? "1" : "0"}
                </label>
              </div>

              <div className="border-t border-border/60 pt-4">
                <div className="flex items-center justify-between mb-2">
                  <span
                    className="text-[0.75rem] text-foreground"
                    style={{ fontWeight: 600 }}
                  >
                    Dynamic inputs
                  </span>
                  <button
                    type="button"
                    onClick={() => setFields((f) => [...f, emptyField()])}
                    className="text-[0.75rem] text-primary hover:underline"
                    style={{ fontWeight: 600 }}
                  >
                    + Add field
                  </button>
                </div>
                <p className="text-[0.6875rem] text-muted-foreground mb-3">
                  Stored in <code className="text-primary">input_object</code>.
                  Optional <code className="text-primary">placeholder</code> shows
                  inside vendor inputs. For type &quot;option&quot;, list choices
                  comma-separated.
                </p>
                <div className="space-y-3">
                  {fields.map((f, idx) => (
                    <div
                      key={idx}
                      className="p-3 rounded-lg bg-secondary/40 border border-border/50 space-y-2"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                          placeholder="Key (slug)"
                          value={f.key}
                          onChange={(e) => {
                            const next = [...fields];
                            next[idx] = { ...next[idx], key: e.target.value };
                            setFields(next);
                          }}
                          className="px-2 py-1.5 text-[0.75rem] bg-background border border-border rounded-md"
                        />
                        <input
                          placeholder="Label"
                          value={f.label}
                          onChange={(e) => {
                            const next = [...fields];
                            next[idx] = { ...next[idx], label: e.target.value };
                            setFields(next);
                          }}
                          className="px-2 py-1.5 text-[0.75rem] bg-background border border-border rounded-md"
                        />
                        <input
                          placeholder="Placeholder (vendor form hint)"
                          value={f.placeholder ?? ""}
                          onChange={(e) => {
                            const next = [...fields];
                            next[idx] = {
                              ...next[idx],
                              placeholder: e.target.value,
                            };
                            setFields(next);
                          }}
                          className="sm:col-span-2 px-2 py-1.5 text-[0.75rem] bg-background border border-border rounded-md"
                        />
                      </div>
                      <div className="flex flex-wrap gap-2 items-center">
                        <select
                          value={f.type}
                          onChange={(e) => {
                            const next = [...fields];
                            next[idx] = {
                              ...next[idx],
                              type: e.target.value as DynamicFieldType,
                              options:
                                e.target.value === "option" ? next[idx].options || [] : [],
                            };
                            setFields(next);
                          }}
                          className="px-2 py-1.5 text-[0.75rem] bg-background border border-border rounded-md"
                        >
                          {FIELD_TYPES.map((t) => (
                            <option key={t} value={t}>
                              {t}
                            </option>
                          ))}
                        </select>
                        {f.type === "option" && (
                          <input
                            placeholder="Options: a, b, c"
                            value={(f.options || []).join(", ")}
                            onChange={(e) => {
                              const next = [...fields];
                              next[idx] = {
                                ...next[idx],
                                options: e.target.value
                                  .split(",")
                                  .map((s) => s.trim())
                                  .filter(Boolean),
                              };
                              setFields(next);
                            }}
                            className="flex-1 min-w-[120px] px-2 py-1.5 text-[0.75rem] bg-background border border-border rounded-md"
                          />
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            setFields((rows) => rows.filter((_, i) => i !== idx))
                          }
                          className="text-[0.6875rem] text-red-500 ml-auto"
                          style={{ fontWeight: 600 }}
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex gap-2 justify-end pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-border text-[0.8125rem] hover:bg-secondary"
                  style={{ fontWeight: 600 }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-primary text-white text-[0.8125rem]"
                  style={{ fontWeight: 600 }}
                >
                  Save
                </button>
              </div>
            </form>
          </aside>
        </div>
      )}

      {deleteCascadeDialog && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
          <button
            type="button"
            aria-label="Close dialog"
            onClick={() => setDeleteCascadeDialog(null)}
            className="absolute inset-0 bg-black/50 backdrop-blur-[1px]"
          />
          <div
            role="dialog"
            aria-modal="true"
            className="relative w-full max-w-md rounded-xl border border-border/60 bg-card shadow-xl p-6 space-y-4"
          >
            <h3
              className="text-[1rem] text-foreground"
              style={{ fontWeight: 700 }}
            >
              Delete category and subcategories?
            </h3>
            <p className="text-[0.8125rem] text-muted-foreground leading-relaxed">
              <span className="text-foreground font-semibold">
                {deleteCascadeDialog.category.name}
              </span>{" "}
              has {deleteCascadeDialog.descendants.length} subcategor
              {deleteCascadeDialog.descendants.length === 1 ? "y" : "ies"} below.
              Continuing will permanently delete this category and all of them.
            </p>
            <ul className="max-h-40 overflow-y-auto rounded-lg border border-border/60 bg-muted/30 px-3 py-2 space-y-1.5 text-[0.8125rem]">
              {deleteCascadeDialog.descendants.map((d) => {
                const dp = depthPrefix(d, byId);
                const prefix = dp > 0 ? "— ".repeat(dp) : "";
                return (
                  <li key={d.id} className="text-foreground">
                    <span className="text-muted-foreground font-normal">
                      {prefix}
                    </span>
                    {d.name}
                  </li>
                );
              })}
            </ul>
            <div className="flex gap-2 justify-end pt-1">
              <button
                type="button"
                onClick={() => setDeleteCascadeDialog(null)}
                className="px-4 py-2 rounded-lg border border-border text-[0.8125rem] hover:bg-secondary transition-colors"
                style={{ fontWeight: 600 }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => performDelete(deleteCascadeDialog.category.id)}
                className="px-4 py-2 rounded-lg bg-red-600 text-white text-[0.8125rem] hover:bg-red-700 transition-colors"
                style={{ fontWeight: 600 }}
              >
                Delete all
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
