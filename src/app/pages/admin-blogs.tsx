import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router";
import { toast } from "sonner";
import { ArrowLeft, Pencil, PlusCircle, Trash2 } from "lucide-react";
import API from "../../api/api";
import { getStoredUserRole } from "../utils/auth";

type BlogRow = {
  id: number;
  title: string;
  slug: string;
  status: "active" | "inactive";
  createdAt: string;
};

export function AdminBlogsPage() {
  const navigate = useNavigate();
  const [rows, setRows] = useState<BlogRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [actionKey, setActionKey] = useState<string | null>(null);

  const loadBlogs = async () => {
    setLoading(true);
    try {
      const res = await API.get("/blogs-admin");
      const list = Array.isArray(res.data?.blogs) ? res.data.blogs : [];
      const mapped: BlogRow[] = list.map((row: Record<string, unknown>) => ({
        id: Number(row.id ?? 0),
        title: String(row.title ?? ""),
        slug: String(row.slug ?? ""),
        status:
          String(row.status ?? "").toLowerCase() === "inactive" ? "inactive" : "active",
        createdAt: row.createdAt
          ? new Date(String(row.createdAt)).toLocaleDateString()
          : "—",
      }));
      setRows(mapped.filter((r) => Number.isFinite(r.id) && r.id > 0));
    } catch (err: unknown) {
      const ax = err as { response?: { data?: { message?: string } } };
      toast.error(ax.response?.data?.message || "Could not load blogs");
      setRows([]);
    } finally {
      setLoading(false);
    }
  };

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
    loadBlogs();
  }, [navigate]);

  const deleteBlog = async (id: number) => {
    if (!window.confirm("Delete this blog?")) return;
    setActionKey(`delete-${id}`);
    try {
      await API.delete(`/blogs-admin/${id}`);
      setRows((prev) => prev.filter((r) => r.id !== id));
      toast.success("Blog deleted");
    } catch (err: unknown) {
      const ax = err as { response?: { data?: { message?: string } } };
      toast.error(ax.response?.data?.message || "Could not delete blog");
    } finally {
      setActionKey(null);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigate("/admin/dashboard")}
              className="px-3 py-2 border border-border/60 rounded-lg text-[0.75rem] hover:bg-secondary transition-colors"
              style={{ fontWeight: 600 }}
            >
              <ArrowLeft className="w-4 h-4 inline mr-1" />
              Back
            </button>
            <h1 className="text-[1.25rem] text-foreground" style={{ fontWeight: 700 }}>
              Blog Manager
            </h1>
          </div>
          <Link
            to="/admin/blogs/new"
            className="px-4 py-2.5 bg-primary text-white rounded-lg text-[0.75rem] hover:bg-primary/90 transition-colors"
            style={{ fontWeight: 600 }}
          >
            <PlusCircle className="w-4 h-4 inline mr-1" />
            Add Blog
          </Link>
        </div>

        <div className="bg-card rounded-xl border border-border/60 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border/60">
                  {["Title", "Slug", "Status", "Created", "Actions"].map((h) => (
                    <th key={h} className="text-left px-5 py-3 text-[0.6875rem] text-muted-foreground uppercase tracking-wider" style={{ fontWeight: 600 }}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td className="px-5 py-8 text-[0.8125rem] text-muted-foreground" colSpan={5}>
                      Loading blogs...
                    </td>
                  </tr>
                ) : rows.length === 0 ? (
                  <tr>
                    <td className="px-5 py-8 text-[0.8125rem] text-muted-foreground" colSpan={5}>
                      No blogs found
                    </td>
                  </tr>
                ) : (
                  rows.map((row) => (
                    <tr key={row.id} className="border-b border-border/40 last:border-0 hover:bg-secondary/30 transition-colors">
                      <td className="px-5 py-3.5 text-[0.8125rem] text-foreground" style={{ fontWeight: 600 }}>
                        {row.title}
                      </td>
                      <td className="px-5 py-3.5 text-[0.75rem] text-primary">/{row.slug}</td>
                      <td className="px-5 py-3.5 text-[0.75rem]">
                        <span className={`px-2 py-1 rounded border ${row.status === "active" ? "bg-green-500/8 text-green-600 border-green-500/20" : "bg-amber-500/8 text-amber-700 border-amber-500/20"}`} style={{ fontWeight: 600 }}>
                          {row.status === "active" ? "Active" : "Inactive"}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-[0.8125rem] text-muted-foreground">{row.createdAt}</td>
                      <td className="px-5 py-3.5">
                        <div className="flex gap-2">
                          <Link
                            to={`/admin/blogs/${row.id}/edit`}
                            className="px-2.5 py-1 border border-border/60 rounded-md text-[0.6875rem] hover:bg-secondary transition-colors"
                            style={{ fontWeight: 600 }}
                          >
                            <Pencil className="w-3.5 h-3.5 inline mr-1" />
                            Edit
                          </Link>
                          <button
                            type="button"
                            onClick={() => void deleteBlog(row.id)}
                            disabled={actionKey === `delete-${row.id}`}
                            className="px-2.5 py-1 border border-red-500/20 text-red-600 rounded-md text-[0.6875rem] hover:bg-red-500/10 transition-colors disabled:opacity-60"
                            style={{ fontWeight: 600 }}
                          >
                            <Trash2 className="w-3.5 h-3.5 inline mr-1" />
                            {actionKey === `delete-${row.id}` ? "Deleting..." : "Delete"}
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
    </div>
  );
}
