import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Pencil, Plus, Trash2, X } from "lucide-react";
import adminApi from "../../api/adminApi";

type CityRow = {
  id: number;
  city_name: string;
  state: string;
  country: string;
  /** From DB categories_json: [1,2,3] or legacy [{ id, ... }, ...] */
  categoryIds: number[];
};

type AdminCategoryOption = {
  id: number;
  name: string;
  slug?: string | null;
  status: string;
};

/** DB JSON: id array and/or legacy objects with id; preserves order, dedupes. */
function parseCategoryIdsFromJson(raw: unknown): number[] {
  if (raw == null) return [];
  let v: unknown = raw;
  if (typeof raw === "string") {
    try {
      v = JSON.parse(raw);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(v)) return [];
  const out: number[] = [];
  const seen = new Set<number>();
  for (const x of v) {
    let n: number;
    if (x != null && typeof x === "object" && !Array.isArray(x) && "id" in x) {
      n = Number((x as { id: unknown }).id);
    } else {
      n = Number(x);
    }
    if (Number.isFinite(n) && n > 0 && !seen.has(n)) {
      seen.add(n);
      out.push(n);
    }
  }
  return out;
}

const MAX_CATEGORY_NAMES_IN_CELL = 2;

function formatCategoriesCellLabel(names: string[]): {
  label: string;
  title?: string;
} {
  const clean = names.map((n) => n.trim()).filter(Boolean);
  if (clean.length === 0) return { label: "—" };
  if (clean.length <= MAX_CATEGORY_NAMES_IN_CELL) {
    return { label: clean.join(", ") };
  }
  return {
    label: `${clean.slice(0, MAX_CATEGORY_NAMES_IN_CELL).join(", ")} ...`,
    title: clean.join(", "),
  };
}

export function AdminCitiesPanel() {
  const [rows, setRows] = useState<CityRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [cityName, setCityName] = useState("");
  const [stateName, setStateName] = useState("");
  const [countryName, setCountryName] = useState("");
  const [allCategories, setAllCategories] = useState<AdminCategoryOption[]>([]);
  const [selectedCategoryIds, setSelectedCategoryIds] = useState<number[]>([]);

  const loadCategories = useCallback(async () => {
    try {
      const res = await adminApi.get("/category-list");
      const data = res.data?.data;
      const list = Array.isArray(data) ? data : [];
      const mapped: AdminCategoryOption[] = list
        .map((c: { id: unknown; name?: unknown; slug?: unknown; status?: unknown }) => ({
          id: Number(c.id),
          name: String(c.name ?? ""),
          slug: c.slug != null ? String(c.slug) : null,
          status: String(c.status ?? "active"),
        }))
        .filter((c) => Number.isFinite(c.id) && c.id > 0 && c.name);
      mapped.sort((a, b) => a.name.localeCompare(b.name));
      setAllCategories(mapped);
    } catch {
      setAllCategories([]);
    }
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApi.get("/city-list");
      const data = res.data?.data;
      const list = Array.isArray(data) ? data : [];
      setRows(
        list.map((r: Record<string, unknown>) => ({
          id: Number(r.id),
          city_name: String(r.city_name ?? ""),
          state: String(r.state ?? ""),
          country: String(r.country ?? ""),
          categoryIds: parseCategoryIdsFromJson(r.categories_json),
        })),
      );
    } catch (e: unknown) {
      const err = e as { response?: { data?: { error?: string; message?: string } } };
      toast.error(
        err.response?.data?.error ||
          err.response?.data?.message ||
          "Failed to load cities",
      );
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    loadCategories();
  }, [load, loadCategories]);

  const openCreate = () => {
    setEditingId(null);
    setCityName("");
    setStateName("");
    setCountryName("");
    setSelectedCategoryIds([]);
    setModalOpen(true);
  };

  const openEdit = (row: CityRow) => {
    setEditingId(row.id);
    setCityName(row.city_name);
    setStateName(row.state);
    setCountryName(row.country);
    setSelectedCategoryIds([...row.categoryIds]);
    setModalOpen(true);
  };

  const toggleCategoryId = (id: number) => {
    setSelectedCategoryIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const city_name = cityName.trim();
    const state = stateName.trim();
    const country = countryName.trim();

    if (!city_name || !state || !country) {
      toast.error("City, state and country are required");
      return;
    }

    try {
      if (editingId != null) {
        await adminApi.put(`/city/${editingId}`, {
          city_name,
          state,
          country,
          category_ids: selectedCategoryIds,
        });
        toast.success("City updated");
      } else {
        await adminApi.post("/create-city", {
          city_name,
          state,
          country,
          category_ids: selectedCategoryIds,
        });
        toast.success("City created");
      }
      setModalOpen(false);
      load();
    } catch (e: unknown) {
      const err = e as {
        response?: { data?: { error?: string; message?: string } };
      };
      toast.error(
        err.response?.data?.error || err.response?.data?.message || "Save failed",
      );
    }
  };

  const categoryNameById = useMemo(() => {
    const m = new Map<number, string>();
    for (const c of allCategories) {
      m.set(c.id, c.name);
    }
    return m;
  }, [allCategories]);

  const activeCategories = useMemo(
    () => allCategories.filter((c) => c.status === "active"),
    [allCategories],
  );

  const allActiveCategoryIds = useMemo(
    () => activeCategories.map((c) => c.id),
    [activeCategories],
  );

  const areAllActiveSelected = useMemo(
    () =>
      allActiveCategoryIds.length > 0 &&
      allActiveCategoryIds.every((id) => selectedCategoryIds.includes(id)),
    [allActiveCategoryIds, selectedCategoryIds],
  );

  const toggleSelectAllActiveCategories = () => {
    setSelectedCategoryIds((prev) => {
      if (allActiveCategoryIds.length === 0) return prev;
      if (allActiveCategoryIds.every((id) => prev.includes(id))) {
        return prev.filter((id) => !allActiveCategoryIds.includes(id));
      }
      return Array.from(new Set([...prev, ...allActiveCategoryIds]));
    });
  };

  const remove = async (row: CityRow) => {
    if (!confirm(`Delete city "${row.city_name}"?`)) return;
    try {
      await adminApi.delete(`/city/${row.id}`);
      toast.success("City deleted");
      load();
    } catch (e: unknown) {
      const err = e as { response?: { data?: { error?: string } } };
      toast.error(err.response?.data?.error || "Delete failed");
    }
  };

  return (
    <div>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <p className="text-[0.8125rem] text-muted-foreground max-w-xl">
          Manage serviceable cities for admin controls. Add city name with state
          and country, then edit or delete anytime.
        </p>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-primary text-white text-[0.8125rem] hover:opacity-95 transition-opacity shrink-0"
          style={{ fontWeight: 600 }}
        >
          <Plus className="w-4 h-4" /> Add city
        </button>
      </div>

      <div className="bg-card rounded-xl border border-border/60 overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-[0.8125rem] text-muted-foreground">
            Loading...
          </div>
        ) : rows.length === 0 ? (
          <div className="p-10 text-center text-[0.8125rem] text-muted-foreground">
            No cities yet. Create your first city.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border/60">
                  {["City", "State", "Country", "Categories", ""].map((h) => (
                    <th
                      key={h}
                      className="text-left px-5 py-3 text-[0.6875rem] text-muted-foreground uppercase tracking-wider"
                      style={{ fontWeight: 600 }}
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr
                    key={row.id}
                    className="border-b border-border/40 last:border-0 hover:bg-secondary/30 transition-colors"
                  >
                    <td className="px-5 py-3.5 text-[0.8125rem] text-foreground" style={{ fontWeight: 600 }}>
                      {row.city_name}
                    </td>
                    <td className="px-5 py-3.5 text-[0.8125rem] text-muted-foreground">
                      {row.state}
                    </td>
                    <td className="px-5 py-3.5 text-[0.8125rem] text-muted-foreground">
                      {row.country}
                    </td>
                    <td className="px-5 py-3.5 text-[0.8125rem] max-w-[220px]">
                      {(() => {
                        const names = row.categoryIds.map(
                          (id) => categoryNameById.get(id) ?? `Category #${id}`,
                        );
                        const { label, title } = formatCategoriesCellLabel(names);
                        return (
                          <button
                            type="button"
                            onClick={() => openEdit(row)}
                            className="w-full max-w-full text-left rounded-md px-1 py-0.5 -mx-1 text-muted-foreground hover:bg-primary/8 hover:text-primary transition-colors cursor-pointer truncate"
                            style={{ fontWeight: 500 }}
                            title={title}
                            aria-label={
                              names.length
                                ? `Categories: ${names.join(", ")}. Edit city`
                                : "No categories. Edit city"
                            }
                          >
                            {label}
                          </button>
                        );
                      })()}
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex gap-1.5 justify-end">
                        <button
                          type="button"
                          onClick={() => openEdit(row)}
                          className="p-2 rounded-md hover:bg-secondary transition-colors"
                          title="Edit"
                        >
                          <Pencil className="w-4 h-4 text-muted-foreground" />
                        </button>
                        <button
                          type="button"
                          onClick={() => remove(row)}
                          className="p-2 rounded-md hover:bg-red-500/10 transition-colors"
                          title="Delete"
                        >
                          <Trash2 className="w-4 h-4 text-red-500/80" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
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
            className="absolute right-0 top-0 h-full w-full sm:w-[28rem] bg-card border-l border-border/60 shadow-2xl overflow-y-auto"
            role="dialog"
            aria-modal="true"
          >
            <form onSubmit={save} className="p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3
                  className="text-[1rem] text-foreground"
                  style={{ fontWeight: 700 }}
                >
                  {editingId != null ? "Edit city" : "New city"}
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
                <label
                  className="text-[0.6875rem] text-muted-foreground uppercase tracking-wider block mb-1.5"
                  style={{ fontWeight: 600 }}
                >
                  City name
                </label>
                <input
                  value={cityName}
                  onChange={(e) => setCityName(e.target.value)}
                  className="w-full px-3 py-2.5 bg-background border border-border rounded-lg text-[0.8125rem] outline-none focus:border-primary/50"
                  required
                />
              </div>

              <div>
                <label
                  className="text-[0.6875rem] text-muted-foreground uppercase tracking-wider block mb-1.5"
                  style={{ fontWeight: 600 }}
                >
                  State
                </label>
                <input
                  value={stateName}
                  onChange={(e) => setStateName(e.target.value)}
                  className="w-full px-3 py-2.5 bg-background border border-border rounded-lg text-[0.8125rem] outline-none focus:border-primary/50"
                  required
                />
              </div>

              <div>
                <label
                  className="text-[0.6875rem] text-muted-foreground uppercase tracking-wider block mb-1.5"
                  style={{ fontWeight: 600 }}
                >
                  Country
                </label>
                <input
                  value={countryName}
                  onChange={(e) => setCountryName(e.target.value)}
                  className="w-full px-3 py-2.5 bg-background border border-border rounded-lg text-[0.8125rem] outline-none focus:border-primary/50"
                  required
                />
              </div>

              <div>
                <label
                  className="text-[0.6875rem] text-muted-foreground uppercase tracking-wider block mb-1.5"
                  style={{ fontWeight: 600 }}
                >
                  Categories (multi-select)
                </label>
                <p className="text-[0.6875rem] text-muted-foreground mb-2">
                  Only category IDs are saved on the city (JSON array). Names here come from
                  your category list.
                </p>
                {activeCategories.length === 0 ? (
                  <p className="text-[0.8125rem] text-muted-foreground py-2">
                    No active categories found. Add categories first.
                  </p>
                ) : (
                  <>
                    <div className="mb-2">
                      <button
                        type="button"
                        onClick={toggleSelectAllActiveCategories}
                        className="text-[0.75rem] text-primary hover:underline"
                        style={{ fontWeight: 600 }}
                      >
                        {areAllActiveSelected ? "Clear all" : "Select all"}
                      </button>
                    </div>
                    <div className="max-h-52 overflow-y-auto rounded-lg border border-border/60 bg-background/50 p-2 space-y-1">
                      {activeCategories.map((cat) => {
                      const checked = selectedCategoryIds.includes(cat.id);
                      return (
                        <label
                          key={cat.id}
                          className={`flex items-start gap-2.5 px-2 py-2 rounded-md cursor-pointer text-[0.8125rem] transition-colors ${
                            checked ? "bg-primary/10 border border-primary/20" : "hover:bg-secondary/80 border border-transparent"
                          }`}
                        >
                          <input
                            type="checkbox"
                            className="mt-0.5 rounded border-border"
                            checked={checked}
                            onChange={() => toggleCategoryId(cat.id)}
                          />
                          <span className="min-w-0">
                            <span className="text-foreground" style={{ fontWeight: 600 }}>
                              {cat.name}
                            </span>
                            {cat.slug ? (
                              <span className="block text-[0.6875rem] text-muted-foreground truncate">
                                /{cat.slug}
                              </span>
                            ) : null}
                          </span>
                        </label>
                      );
                    })}
                    </div>
                  </>
                )}
                <p className="text-[0.6875rem] text-muted-foreground mt-1.5">
                  {selectedCategoryIds.length} selected
                </p>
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
    </div>
  );
}
