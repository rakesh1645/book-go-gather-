import { useState, useEffect, useRef, useCallback } from "react";
import { Upload, Copy, Trash2, Check, ImageIcon, RefreshCw, X } from "lucide-react";
import { toast } from "sonner";
import adminApi from "../../api/adminApi";
import { getApiOrigin } from "../utils/poolEvents";

type MediaItem = {
  id: number;
  filename: string;
  original_name: string;
  url: string;
  full_url: string;
  mime_type: string;
  size: number;
  createdAt: string;
};

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function AdminMediaLibrary() {
  const [media, setMedia] = useState<MediaItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [selected, setSelected] = useState<MediaItem | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const limit = 20;

  const fetchMedia = useCallback(async (p = 1) => {
    setLoading(true);
    try {
      const res = await adminApi.get(`/media?page=${p}&limit=${limit}`);
      const apiOrigin = getApiOrigin();
      const rows: MediaItem[] = (res.data.media || []).map((m: MediaItem) => ({
        ...m,
        full_url: m.full_url.startsWith("http") ? m.full_url : `${apiOrigin}${m.url}`,
      }));
      setMedia(rows);
      setTotal(res.data.total || 0);
      setPage(p);
    } catch {
      toast.error("Failed to load media");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMedia(1);
  }, [fetchMedia]);

  const handleUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    let uploaded = 0;
    for (const file of Array.from(files)) {
      const formData = new FormData();
      formData.append("file", file);
      try {
        await adminApi.post("/media/upload", formData, {
          headers: { "Content-Type": "multipart/form-data" },
        });
        uploaded++;
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : "Upload failed";
        toast.error(`Failed: ${file.name} — ${msg}`);
      }
    }
    setUploading(false);
    if (uploaded > 0) {
      toast.success(`${uploaded} file${uploaded > 1 ? "s" : ""} uploaded`);
      fetchMedia(1);
    }
  };

  const copyUrl = (item: MediaItem) => {
    navigator.clipboard.writeText(item.full_url).then(() => {
      setCopiedId(item.id);
      toast.success("URL copied!");
      setTimeout(() => setCopiedId(null), 2000);
    });
  };

  const handleDelete = async (item: MediaItem) => {
    if (!confirm(`Delete "${item.original_name}"?`)) return;
    setDeletingId(item.id);
    try {
      await adminApi.delete(`/media/${item.id}`);
      toast.success("Deleted");
      if (selected?.id === item.id) setSelected(null);
      fetchMedia(page);
    } catch {
      toast.error("Delete failed");
    } finally {
      setDeletingId(null);
    }
  };

  const totalPages = Math.ceil(total / limit);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-[1.375rem] text-foreground" style={{ fontWeight: 700 }}>
            Media Library
          </h2>
          <p className="text-[0.8125rem] text-muted-foreground mt-0.5">
            {total} file{total !== 1 ? "s" : ""} uploaded
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => fetchMedia(page)}
            disabled={loading}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-border text-[0.8125rem] text-muted-foreground hover:bg-accent transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-[0.8125rem] hover:bg-primary/90 transition-colors disabled:opacity-60"
            style={{ fontWeight: 600 }}
          >
            <Upload className="w-4 h-4" />
            {uploading ? "Uploading…" : "Upload Images"}
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={(e) => handleUpload(e.target.files)}
          />
        </div>
      </div>

      {/* Drag & Drop Upload Zone */}
      <div
        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => { e.preventDefault(); setDragOver(false); handleUpload(e.dataTransfer.files); }}
        onClick={() => fileInputRef.current?.click()}
        className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all duration-200 ${
          dragOver
            ? "border-primary bg-primary/5 scale-[1.01]"
            : "border-border hover:border-primary/50 hover:bg-accent/40"
        }`}
      >
        <Upload className="w-8 h-8 mx-auto mb-2 text-muted-foreground" />
        <p className="text-[0.875rem] text-muted-foreground">
          <span className="text-primary font-medium">Click to upload</span> or drag &amp; drop images here
        </p>
        <p className="text-[0.75rem] text-muted-foreground/60 mt-1">
          JPG, PNG, WebP, GIF, SVG — max 10MB each
        </p>
      </div>

      {/* Grid */}
      {loading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
          {Array.from({ length: 10 }).map((_, i) => (
            <div key={i} className="aspect-square rounded-xl bg-muted animate-pulse" />
          ))}
        </div>
      ) : media.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
          <ImageIcon className="w-12 h-12 mb-3 opacity-30" />
          <p className="text-[0.9375rem]" style={{ fontWeight: 600 }}>No media yet</p>
          <p className="text-[0.8125rem] mt-1">Upload your first image above</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
          {media.map((item) => (
            <div
              key={item.id}
              onClick={() => setSelected(item)}
              className={`group relative aspect-square rounded-xl overflow-hidden border-2 cursor-pointer transition-all duration-200 ${
                selected?.id === item.id
                  ? "border-primary shadow-lg shadow-primary/20 scale-[1.02]"
                  : "border-transparent hover:border-primary/40"
              }`}
            >
              <img
                src={item.full_url}
                alt={item.original_name}
                className="w-full h-full object-cover"
                loading="lazy"
              />
              {/* Hover overlay */}
              <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex items-center justify-center gap-2">
                <button
                  onClick={(e) => { e.stopPropagation(); copyUrl(item); }}
                  className="w-8 h-8 rounded-lg bg-white/20 hover:bg-primary flex items-center justify-center transition-colors"
                  title="Copy URL"
                >
                  {copiedId === item.id ? (
                    <Check className="w-4 h-4 text-white" />
                  ) : (
                    <Copy className="w-4 h-4 text-white" />
                  )}
                </button>
                <button
                  onClick={(e) => { e.stopPropagation(); handleDelete(item); }}
                  disabled={deletingId === item.id}
                  className="w-8 h-8 rounded-lg bg-white/20 hover:bg-destructive flex items-center justify-center transition-colors"
                  title="Delete"
                >
                  <Trash2 className="w-4 h-4 text-white" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <button
            onClick={() => fetchMedia(page - 1)}
            disabled={page <= 1 || loading}
            className="px-3 py-1.5 rounded-lg border border-border text-[0.8125rem] disabled:opacity-40 hover:bg-accent transition-colors"
          >
            Previous
          </button>
          <span className="text-[0.8125rem] text-muted-foreground">
            Page {page} of {totalPages}
          </span>
          <button
            onClick={() => fetchMedia(page + 1)}
            disabled={page >= totalPages || loading}
            className="px-3 py-1.5 rounded-lg border border-border text-[0.8125rem] disabled:opacity-40 hover:bg-accent transition-colors"
          >
            Next
          </button>
        </div>
      )}

      {/* Selected Image Detail Panel */}
      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-background rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-border">
              <h3 className="text-[0.9375rem]" style={{ fontWeight: 700 }}>Image Details</h3>
              <button
                onClick={() => setSelected(null)}
                className="w-8 h-8 rounded-lg hover:bg-accent flex items-center justify-center transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div className="rounded-xl overflow-hidden bg-muted aspect-video flex items-center justify-center">
                <img
                  src={selected.full_url}
                  alt={selected.original_name}
                  loading="lazy"
                  className="max-h-64 object-contain"
                />
              </div>
              <div className="space-y-2 text-[0.8125rem]">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">File name</span>
                  <span className="text-foreground font-medium truncate max-w-[60%] text-right">{selected.original_name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Type</span>
                  <span className="text-foreground">{selected.mime_type}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Size</span>
                  <span className="text-foreground">{formatSize(selected.size)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Uploaded</span>
                  <span className="text-foreground">{new Date(selected.createdAt).toLocaleDateString("en-IN")}</span>
                </div>
              </div>

              {/* URL Box */}
              <div className="space-y-1.5">
                <label className="text-[0.75rem] text-muted-foreground font-medium uppercase tracking-wide">
                  Image URL
                </label>
                <div className="flex gap-2">
                  <input
                    readOnly
                    value={selected.full_url}
                    className="flex-1 text-[0.8125rem] px-3 py-2 rounded-lg border border-border bg-muted text-foreground truncate"
                  />
                  <button
                    onClick={() => copyUrl(selected)}
                    className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-[0.8125rem] font-medium transition-all ${
                      copiedId === selected.id
                        ? "bg-green-500 text-white"
                        : "bg-primary text-primary-foreground hover:bg-primary/90"
                    }`}
                  >
                    {copiedId === selected.id ? (
                      <><Check className="w-3.5 h-3.5" /> Copied!</>
                    ) : (
                      <><Copy className="w-3.5 h-3.5" /> Copy URL</>
                    )}
                  </button>
                </div>
              </div>

              <div className="flex gap-2 pt-1">
                <button
                  onClick={() => handleDelete(selected)}
                  disabled={deletingId === selected.id}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-destructive/10 text-destructive text-[0.8125rem] font-medium hover:bg-destructive/20 transition-colors disabled:opacity-60"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete
                </button>
                <button
                  onClick={() => setSelected(null)}
                  className="ml-auto px-4 py-2 rounded-lg border border-border text-[0.8125rem] hover:bg-accent transition-colors"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
