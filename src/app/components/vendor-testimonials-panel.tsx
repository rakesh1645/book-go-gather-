import { useCallback, useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import {
  Image as ImageIcon,
  MapPin,
  Pencil,
  Plus,
  Quote,
  Trash2,
  Upload,
  User,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  createVendorTestimonial,
  deleteVendorTestimonial,
  fetchVendorTestimonials,
  testimonialImageUrl,
  toggleVendorTestimonialStatus,
  updateVendorTestimonial,
} from "../utils/vendorTestimonialsApi";

type TestimonialRow = {
  id: number;
  name: string;
  place: string;
  text: string;
  image: string;
  status: "active" | "inactive";
  sortOrder: number;
};

const EMPTY_FORM = {
  name: "",
  place: "",
  text: "",
  status: "active" as "active" | "inactive",
};

export function VendorTestimonialsPanel({ apiOrigin }: { apiOrigin: string }) {
  const [rows, setRows] = useState<TestimonialRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [existingImage, setExistingImage] = useState("");
  const [imagePreview, setImagePreview] = useState("");
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const loadRows = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchVendorTestimonials();
      const data = Array.isArray(res.data) ? res.data : [];
      setRows(
        data.map((row: Record<string, unknown>) => ({
          id: Number(row.id ?? 0),
          name: String(row.name ?? ""),
          place: String(row.place ?? ""),
          text: String(row.text ?? ""),
          image: String(row.image ?? ""),
          status: row.status === "inactive" ? "inactive" : "active",
          sortOrder: Number(row.sortOrder ?? 0),
        })),
      );
    } catch {
      toast.error("Could not load testimonials");
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRows();
  }, [loadRows]);

  const resetModal = () => {
    setModalOpen(false);
    setEditingId(null);
    setForm(EMPTY_FORM);
    setImageFile(null);
    setExistingImage("");
    setImagePreview("");
    if (fileRef.current) fileRef.current.value = "";
  };

  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setImageFile(null);
    setExistingImage("");
    setImagePreview("");
    setModalOpen(true);
  };

  const openEdit = (row: TestimonialRow) => {
    setEditingId(row.id);
    setForm({
      name: row.name,
      place: row.place,
      text: row.text,
      status: row.status,
    });
    setImageFile(null);
    setExistingImage(row.image);
    setImagePreview(row.image ? testimonialImageUrl(row.image, apiOrigin) : "");
    setModalOpen(true);
  };

  const onPickImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
  };

  const handleSave = async () => {
    const name = form.name.trim();
    const place = form.place.trim();
    const text = form.text.trim();
    if (!name || !place || !text) {
      toast.error("Name, place and text are required");
      return;
    }
    if (!imageFile && !existingImage && editingId == null) {
      toast.error("Photo is required");
      return;
    }

    const fd = new FormData();
    fd.append("name", name);
    fd.append("place", place);
    fd.append("text", text);
    fd.append("status", form.status);
    if (imageFile) fd.append("image", imageFile);
    if (existingImage && !imageFile) fd.append("existingImage", existingImage);

    setSaving(true);
    try {
      if (editingId != null) {
        await updateVendorTestimonial(editingId, fd);
        toast.success("Testimonial updated");
      } else {
        await createVendorTestimonial(fd);
        toast.success("Testimonial added");
      }
      resetModal();
      await loadRows();
    } catch (err: unknown) {
      const ax = err as { response?: { data?: { message?: string } } };
      toast.error(ax.response?.data?.message || "Could not save testimonial");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm("Delete this testimonial?")) return;
    try {
      await deleteVendorTestimonial(id);
      toast.success("Testimonial deleted");
      await loadRows();
    } catch {
      toast.error("Could not delete testimonial");
    }
  };

  const handleToggle = async (id: number) => {
    try {
      await toggleVendorTestimonialStatus(id);
      await loadRows();
    } catch {
      toast.error("Could not update status");
    }
  };

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <p className="text-[0.8125rem] text-muted-foreground max-w-xl">
          Add customer testimonials (photo, name, place, text). They appear on all your event pages above reviews.
        </p>
        <button
          type="button"
          onClick={openCreate}
          className="flex items-center gap-2 bg-gradient-to-r from-primary to-purple-glow text-white px-5 py-2.5 rounded-lg text-[0.8125rem] hover:shadow-lg hover:shadow-primary/25 transition-all"
          style={{ fontWeight: 600 }}
        >
          <Plus className="w-4 h-4" /> Add Testimonial
        </button>
      </div>

      {loading ? (
        <p className="text-[0.8125rem] text-muted-foreground p-8 text-center">Loading testimonials...</p>
      ) : rows.length === 0 ? (
        <div className="bg-card rounded-xl border border-border/60 p-10 text-center">
          <Quote className="w-10 h-10 text-muted-foreground/40 mx-auto mb-3" />
          <p className="text-[0.875rem] text-foreground mb-1" style={{ fontWeight: 600 }}>
            No testimonials yet
          </p>
          <p className="text-[0.8125rem] text-muted-foreground">
            Add your first testimonial to build trust on event pages.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {rows.map((row) => {
            const img = row.image ? testimonialImageUrl(row.image, apiOrigin) : "";
            return (
              <div
                key={row.id}
                className="bg-card rounded-xl border border-border/60 p-5 flex gap-4"
              >
                <div className="w-16 h-16 rounded-full bg-secondary shrink-0 overflow-hidden border border-border/60">
                  {img ? (
                    <img src={img} alt="" className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <User className="w-7 h-7 text-muted-foreground" />
                    </div>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2 mb-1">
                    <div>
                      <p className="text-[0.875rem] text-foreground" style={{ fontWeight: 700 }}>
                        {row.name}
                      </p>
                      <p className="text-[0.75rem] text-muted-foreground flex items-center gap-1">
                        <MapPin className="w-3 h-3" /> {row.place}
                      </p>
                    </div>
                    <span
                      className={`text-[0.625rem] px-2 py-0.5 rounded uppercase shrink-0 ${
                        row.status === "active"
                          ? "bg-green-500/10 text-green-700"
                          : "bg-secondary text-muted-foreground"
                      }`}
                      style={{ fontWeight: 700 }}
                    >
                      {row.status}
                    </span>
                  </div>
                  <p className="text-[0.8125rem] text-foreground line-clamp-3 whitespace-pre-wrap">
                    {row.text}
                  </p>
                  <div className="flex flex-wrap gap-2 mt-3">
                    <button
                      type="button"
                      onClick={() => openEdit(row)}
                      className="px-2.5 py-1 rounded-md border border-border/60 text-[0.6875rem] hover:bg-secondary transition-colors"
                      style={{ fontWeight: 600 }}
                    >
                      <Pencil className="w-3 h-3 inline mr-1" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleToggle(row.id)}
                      className="px-2.5 py-1 rounded-md border border-border/60 text-[0.6875rem] hover:bg-secondary transition-colors"
                      style={{ fontWeight: 600 }}
                    >
                      {row.status === "active" ? "Hide" : "Show"}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDelete(row.id)}
                      className="px-2.5 py-1 rounded-md border border-red-500/20 text-red-600 text-[0.6875rem] hover:bg-red-500/5 transition-colors"
                      style={{ fontWeight: 600 }}
                    >
                      <Trash2 className="w-3 h-3 inline mr-1" />
                      Delete
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {modalOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/40" onClick={resetModal} />
          <div className="relative w-full max-w-lg bg-background rounded-xl border border-border/60 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="p-5 border-b border-border/60 flex items-center justify-between">
              <h3 className="text-[0.9375rem] text-foreground" style={{ fontWeight: 700 }}>
                {editingId != null ? "Edit Testimonial" : "Add Testimonial"}
              </h3>
              <button type="button" onClick={resetModal} className="p-1 rounded hover:bg-secondary">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div>
                <label className="text-[0.6875rem] text-muted-foreground mb-2 block uppercase tracking-wider" style={{ fontWeight: 600 }}>
                  Photo
                </label>
                <div className="flex items-center gap-4">
                  <div className="w-20 h-20 rounded-full bg-secondary overflow-hidden border border-border/60 shrink-0">
                    {imagePreview ? (
                      <img src={imagePreview} alt="" className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <ImageIcon className="w-8 h-8 text-muted-foreground" />
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="flex items-center gap-2 px-3 py-2 rounded-lg border border-border/60 text-[0.75rem] hover:bg-secondary"
                    style={{ fontWeight: 600 }}
                  >
                    <Upload className="w-4 h-4" /> Upload photo
                  </button>
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={onPickImage}
                  />
                </div>
              </div>
              <div>
                <label className="text-[0.6875rem] text-muted-foreground mb-2 block uppercase tracking-wider" style={{ fontWeight: 600 }}>
                  Name
                </label>
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Customer name"
                  className="w-full px-3 py-2 border border-border/60 rounded-lg bg-background text-[0.8125rem] outline-none focus:border-primary/50"
                />
              </div>
              <div>
                <label className="text-[0.6875rem] text-muted-foreground mb-2 block uppercase tracking-wider" style={{ fontWeight: 600 }}>
                  Place
                </label>
                <input
                  type="text"
                  value={form.place}
                  onChange={(e) => setForm({ ...form, place: e.target.value })}
                  placeholder="City or location"
                  className="w-full px-3 py-2 border border-border/60 rounded-lg bg-background text-[0.8125rem] outline-none focus:border-primary/50"
                />
              </div>
              <div>
                <label className="text-[0.6875rem] text-muted-foreground mb-2 block uppercase tracking-wider" style={{ fontWeight: 600 }}>
                  Text
                </label>
                <textarea
                  value={form.text}
                  onChange={(e) => setForm({ ...form, text: e.target.value })}
                  rows={4}
                  placeholder="What did they say about your experience?"
                  className="w-full px-3 py-2 border border-border/60 rounded-lg bg-background text-[0.8125rem] outline-none focus:border-primary/50 resize-y"
                />
              </div>
              <div>
                <label className="text-[0.6875rem] text-muted-foreground mb-2 block uppercase tracking-wider" style={{ fontWeight: 600 }}>
                  Status
                </label>
                <select
                  value={form.status}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      status: e.target.value === "inactive" ? "inactive" : "active",
                    })
                  }
                  className="w-full px-3 py-2 border border-border/60 rounded-lg bg-background text-[0.8125rem] outline-none focus:border-primary/50"
                >
                  <option value="active">Active (show on events)</option>
                  <option value="inactive">Hidden</option>
                </select>
              </div>
            </div>
            <div className="p-5 border-t border-border/60 flex gap-3 justify-end">
              <button
                type="button"
                onClick={resetModal}
                className="px-4 py-2 rounded-lg border border-border/60 text-[0.8125rem]"
                style={{ fontWeight: 600 }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleSave()}
                disabled={saving}
                className="px-4 py-2 rounded-lg bg-primary text-white text-[0.8125rem] disabled:opacity-60"
                style={{ fontWeight: 600 }}
              >
                {saving ? "Saving..." : "Save"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </motion.div>
  );
}
