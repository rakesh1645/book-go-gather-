import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { useNavigate, useParams } from "react-router";
import { toast } from "sonner";
import { ArrowLeft, Upload } from "lucide-react";
import API from "../../api/api";
import { getStoredUserRole } from "../utils/auth";
import { BlogRichTextEditor } from "../components/blog-rich-text-editor";

type BlogForm = {
  title: string;
  slug: string;
  image: string;
  metaTitle: string;
  metaDesc: string;
  metaKeywords: string;
  metaAuthor: string;
  contentHtml: string;
  status: "active" | "inactive";
};

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function plainLinesToHtml(text: string): string {
  if (!text.trim()) return "";
  const lines = text.split(/\n/);
  return `<p>${lines.map((line) => (line.trim() ? escapeHtml(line) : "<br>")).join("</p><p>")}</p>`;
}

function htmlToPlainText(html: string): string {
  if (typeof document === "undefined") {
    return html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  }
  const div = document.createElement("div");
  div.innerHTML = html;
  return (div.textContent || div.innerText || "").replace(/\u00a0/g, " ").trim();
}

function isEditorEmpty(html: string): boolean {
  const plain = htmlToPlainText(html);
  return plain.length === 0;
}

const initialForm: BlogForm = {
  title: "",
  slug: "",
  image: "",
  metaTitle: "",
  metaDesc: "",
  metaKeywords: "",
  metaAuthor: "",
  contentHtml: "",
  status: "active",
};

type AdminBlogEditorProps = {
  embedded?: boolean;
  forcedBlogId?: string | null;
};

export function AdminBlogEditorPage({ embedded = false, forcedBlogId = null }: AdminBlogEditorProps) {
  const navigate = useNavigate();
  const { blogId: routeBlogId } = useParams();
  const blogId = forcedBlogId ?? routeBlogId ?? null;
  const isEdit = blogId != null && blogId !== "new";
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [form, setForm] = useState<BlogForm>(initialForm);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) {
      navigate("/login/admin", { replace: true });
      return;
    }
    if (getStoredUserRole() !== "admin") {
      navigate("/admin/dashboard", { replace: true });
      return;
    }
    if (!isEdit) return;
    const id = Number(blogId);
    if (!Number.isFinite(id) || id < 1) {
      navigate("/admin/blogs", { replace: true });
      return;
    }
    setLoading(true);
    (async () => {
      try {
        const res = await API.get(`/blogs-admin/${id}`);
        const row = res.data?.blog as Record<string, unknown> | undefined;
        if (!row) {
          toast.error("Blog not found");
          navigate("/admin/blogs", { replace: true });
          return;
        }
        const htmlRaw = String(row.content_html ?? "").trim();
        const textRaw = String(row.content_text ?? "").trim();
        const contentHtml = htmlRaw || (textRaw ? plainLinesToHtml(textRaw) : "");
        setForm({
          title: String(row.title ?? ""),
          slug: String(row.slug ?? ""),
          image: String(row.image ?? ""),
          metaTitle: String(row.meta_title ?? ""),
          metaDesc: String(row.meta_desc ?? ""),
          metaKeywords: String(row.meta_keywords ?? ""),
          metaAuthor: String(row.meta_author ?? ""),
          contentHtml,
          status:
            String(row.status ?? "").toLowerCase() === "inactive" ? "inactive" : "active",
        });
      } catch (err: unknown) {
        const ax = err as { response?: { data?: { message?: string } } };
        toast.error(ax.response?.data?.message || "Could not load blog");
        navigate("/admin/blogs", { replace: true });
      } finally {
        setLoading(false);
      }
    })();
  }, [blogId, isEdit, navigate]);

  const slugify = (value: string) =>
    value
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9\s-]/g, "")
      .replace(/\s+/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "");

  const uploadImage = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Image must be <= 5MB");
      e.target.value = "";
      return;
    }
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("image", file);
      const res = await API.post("/upload-event-image", fd);
      const url = String(res.data?.url || "").trim();
      if (!url) {
        toast.error("Upload failed");
        return;
      }
      setForm((prev) => ({ ...prev, image: url }));
      toast.success("Image uploaded");
    } catch (err: unknown) {
      const ax = err as { response?: { data?: { message?: string } } };
      toast.error(ax.response?.data?.message || "Image upload failed");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const save = async () => {
    const title = form.title.trim();
    const slug = slugify(form.slug || title);
    if (!title) {
      toast.error("Title is required");
      return;
    }
    if (isEditorEmpty(form.contentHtml)) {
      toast.error("Please add blog content");
      return;
    }

    setSaving(true);
    try {
      const plain = htmlToPlainText(form.contentHtml);
      const payload = {
        title,
        slug,
        image: form.image.trim() || null,
        meta_title: form.metaTitle.trim(),
        meta_desc: form.metaDesc.trim(),
        meta_keywords: form.metaKeywords.trim(),
        meta_author: form.metaAuthor.trim(),
        content_text: plain || null,
        content_html: form.contentHtml.trim() || null,
        status: form.status,
      };
      if (isEdit) {
        await API.put(`/blogs-admin/${Number(blogId)}`, payload);
        toast.success("Blog updated");
      } else {
        await API.post("/blogs-admin", payload);
        toast.success("Blog created");
      }
      navigate("/admin/blogs");
    } catch (err: unknown) {
      const ax = err as { response?: { data?: { message?: string } } };
      toast.error(ax.response?.data?.message || "Could not save blog");
    } finally {
      setSaving(false);
    }
  };

  const inputClass =
    "w-full px-4 py-2.5 bg-card border border-border/60 rounded-lg text-[0.8125rem] outline-none focus:border-primary/50 transition-all";

  return (
    <div className={embedded ? "w-full" : "min-h-screen bg-background"}>
      <div className={embedded ? "w-full" : "max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8"}>
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            {!embedded && (
              <button
                type="button"
                onClick={() => navigate("/admin/blogs")}
                className="px-3 py-2 border border-border/60 rounded-lg text-[0.75rem] hover:bg-secondary transition-colors"
                style={{ fontWeight: 600 }}
              >
                <ArrowLeft className="w-4 h-4 inline mr-1" />
                Back
              </button>
            )}
            <h1 className="text-[1.25rem] text-foreground" style={{ fontWeight: 700 }}>
              {isEdit ? "Edit Blog" : "Create Blog"}
            </h1>
          </div>
          <button
            type="button"
            onClick={save}
            disabled={saving || loading}
            className="px-4 py-2.5 bg-primary text-white rounded-lg text-[0.75rem] hover:bg-primary/90 transition-colors disabled:opacity-60"
            style={{ fontWeight: 600 }}
          >
            {saving ? "Saving..." : isEdit ? "Update Blog" : "Create Blog"}
          </button>
        </div>

        {loading ? (
          <div className="text-[0.875rem] text-muted-foreground">Loading blog...</div>
        ) : (
          <div className="bg-card rounded-xl border border-border/60 p-5 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-[0.6875rem] text-muted-foreground mb-1.5 block uppercase tracking-wider" style={{ fontWeight: 600 }}>Title</label>
                <input type="text" className={inputClass} value={form.title} onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))} />
              </div>
              <div>
                <label className="text-[0.6875rem] text-muted-foreground mb-1.5 block uppercase tracking-wider" style={{ fontWeight: 600 }}>Slug</label>
                <input type="text" className={inputClass} value={form.slug} onChange={(e) => setForm((p) => ({ ...p, slug: e.target.value }))} />
              </div>
            </div>

            <div>
              <label className="text-[0.6875rem] text-muted-foreground mb-1.5 block uppercase tracking-wider" style={{ fontWeight: 600 }}>Featured Image</label>
              <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={uploadImage} />
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  disabled={uploading}
                  className="px-3 py-2 border border-dashed border-border/60 rounded-lg text-[0.75rem] hover:border-primary/40 transition-colors disabled:opacity-60"
                  style={{ fontWeight: 600 }}
                >
                  <Upload className="w-4 h-4 inline mr-1" />
                  {uploading ? "Uploading..." : "Upload Image"}
                </button>
                {form.image && <span className="text-[0.75rem] text-muted-foreground truncate">{form.image}</span>}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-[0.6875rem] text-muted-foreground mb-1.5 block uppercase tracking-wider" style={{ fontWeight: 600 }}>Meta Title</label>
                <input type="text" className={inputClass} value={form.metaTitle} onChange={(e) => setForm((p) => ({ ...p, metaTitle: e.target.value }))} />
              </div>
              <div>
                <label className="text-[0.6875rem] text-muted-foreground mb-1.5 block uppercase tracking-wider" style={{ fontWeight: 600 }}>Meta Author</label>
                <input type="text" className={inputClass} value={form.metaAuthor} onChange={(e) => setForm((p) => ({ ...p, metaAuthor: e.target.value }))} />
              </div>
            </div>

            <div>
              <label className="text-[0.6875rem] text-muted-foreground mb-1.5 block uppercase tracking-wider" style={{ fontWeight: 600 }}>Meta Description</label>
              <textarea className={`${inputClass} min-h-[90px]`} value={form.metaDesc} onChange={(e) => setForm((p) => ({ ...p, metaDesc: e.target.value }))} />
            </div>

            <div>
              <label className="text-[0.6875rem] text-muted-foreground mb-1.5 block uppercase tracking-wider" style={{ fontWeight: 600 }}>Meta Keywords</label>
              <input type="text" className={inputClass} value={form.metaKeywords} onChange={(e) => setForm((p) => ({ ...p, metaKeywords: e.target.value }))} placeholder="keyword1, keyword2" />
            </div>

            <div>
              <label className="text-[0.6875rem] text-muted-foreground mb-1.5 block uppercase tracking-wider" style={{ fontWeight: 600 }}>
                Content
              </label>
              <p className="text-[0.75rem] text-muted-foreground mb-2">
                Rich text editor — headings, lists, colors, links, images &amp; video URL.
              </p>
              <BlogRichTextEditor
                instanceKey={isEdit ? `blog-${blogId}` : "blog-new"}
                value={form.contentHtml}
                disabled={loading}
                onChange={(html) => setForm((p) => ({ ...p, contentHtml: html }))}
              />
            </div>

            <div>
              <label className="text-[0.6875rem] text-muted-foreground mb-1.5 block uppercase tracking-wider" style={{ fontWeight: 600 }}>Status</label>
              <select className={inputClass} value={form.status} onChange={(e) => setForm((p) => ({ ...p, status: e.target.value === "inactive" ? "inactive" : "active" }))}>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
