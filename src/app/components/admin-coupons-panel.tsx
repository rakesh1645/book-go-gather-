import { useCallback, useEffect, useState } from "react";
import { motion } from "motion/react";
import { Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import API from "../../api/api";

type CouponRow = {
  id: number;
  code: string;
  discount_type: "fixed" | "percent";
  discount_value: number;
  start_date: string;
  end_date: string;
  usage_limit: number;
  usage_count: number;
  is_active: boolean;
};

const EMPTY_FORM = {
  code: "",
  discount_type: "fixed" as "fixed" | "percent",
  discount_value: "",
  start_date: "",
  end_date: "",
  usage_limit: "10",
  is_active: true,
};

function formatDiscount(row: CouponRow) {
  if (row.discount_type === "percent") {
    return `${row.discount_value}% off`;
  }
  return `₹${Number(row.discount_value).toLocaleString()} off`;
}

function couponStatus(row: CouponRow) {
  if (!row.is_active) return "Expired / inactive";
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const end = new Date(String(row.end_date));
  end.setHours(23, 59, 59, 999);
  if (today > end) return "Expired";
  if (Number(row.usage_count) >= Number(row.usage_limit)) return "Limit reached";
  const start = new Date(String(row.start_date));
  start.setHours(0, 0, 0, 0);
  if (today < start) return "Scheduled";
  return "Active";
}

export function AdminCouponsPanel() {
  const [rows, setRows] = useState<CouponRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await API.get("/coupons-admin");
      setRows(Array.isArray(res.data?.coupons) ? res.data.coupons : []);
    } catch (err: unknown) {
      const ax = err as { response?: { data?: { message?: string } } };
      toast.error(ax.response?.data?.message || "Could not load coupons");
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const resetForm = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
  };

  const startEdit = (row: CouponRow) => {
    setEditingId(row.id);
    setForm({
      code: row.code,
      discount_type: row.discount_type,
      discount_value: String(row.discount_value),
      start_date: String(row.start_date).split("T")[0],
      end_date: String(row.end_date).split("T")[0],
      usage_limit: String(row.usage_limit),
      is_active: row.is_active,
    });
  };

  const save = async () => {
    const code = form.code.trim();
    const discount_value = Math.round(Number(form.discount_value) || 0);
    const usage_limit = Math.max(1, Math.round(Number(form.usage_limit) || 1));
    if (!code || !form.start_date || !form.end_date) {
      toast.error("Code, start date and end date are required");
      return;
    }
    if (discount_value <= 0) {
      toast.error("Enter a valid discount");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        code,
        discount_type: form.discount_type,
        discount_value,
        start_date: form.start_date,
        end_date: form.end_date,
        usage_limit,
        is_active: form.is_active,
      };
      if (editingId) {
        await API.put(`/coupons-admin/${editingId}`, payload);
        toast.success("Coupon updated");
      } else {
        await API.post("/coupons-admin", payload);
        toast.success("Coupon created");
      }
      resetForm();
      await load();
    } catch (err: unknown) {
      const ax = err as { response?: { data?: { message?: string } } };
      toast.error(ax.response?.data?.message || "Could not save coupon");
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id: number) => {
    if (!window.confirm("Delete this coupon?")) return;
    try {
      await API.delete(`/coupons-admin/${id}`);
      toast.success("Coupon deleted");
      if (editingId === id) resetForm();
      await load();
    } catch (err: unknown) {
      const ax = err as { response?: { data?: { message?: string } } };
      toast.error(ax.response?.data?.message || "Could not delete coupon");
    }
  };

  const inputClass =
    "w-full px-3 py-2 bg-card border border-border/60 rounded-lg text-[0.8125rem] outline-none focus:border-primary/50";

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
      <div className="grid grid-cols-1 xl:grid-cols-[380px_1fr] gap-6">
        <div className="bg-card rounded-xl border border-border/60 p-5">
          <h3 className="text-[0.9375rem] text-foreground mb-1" style={{ fontWeight: 700 }}>
            {editingId ? "Edit coupon" : "Add coupon"}
          </h3>
          <p className="text-[0.75rem] text-muted-foreground mb-4">
            Fixed ₹ or % discount. Expires by end date or when usage limit is reached.
          </p>
          <div className="space-y-3">
            <div>
              <label className="text-[0.6875rem] text-muted-foreground mb-1 block uppercase tracking-wider" style={{ fontWeight: 600 }}>
                Coupon code
              </label>
              <input
                type="text"
                value={form.code}
                onChange={(e) => setForm((p) => ({ ...p, code: e.target.value.toUpperCase() }))}
                className={`${inputClass} font-mono uppercase`}
                placeholder="SAVE10"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[0.6875rem] text-muted-foreground mb-1 block uppercase tracking-wider" style={{ fontWeight: 600 }}>
                  Discount type
                </label>
                <select
                  value={form.discount_type}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      discount_type: e.target.value === "percent" ? "percent" : "fixed",
                    }))
                  }
                  className={inputClass}
                >
                  <option value="fixed">Fixed (₹)</option>
                  <option value="percent">Percent (%)</option>
                </select>
              </div>
              <div>
                <label className="text-[0.6875rem] text-muted-foreground mb-1 block uppercase tracking-wider" style={{ fontWeight: 600 }}>
                  Discount value
                </label>
                <input
                  type="number"
                  min={1}
                  value={form.discount_value}
                  onChange={(e) => setForm((p) => ({ ...p, discount_value: e.target.value }))}
                  className={inputClass}
                  placeholder={form.discount_type === "percent" ? "10" : "500"}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[0.6875rem] text-muted-foreground mb-1 block uppercase tracking-wider" style={{ fontWeight: 600 }}>
                  Start date
                </label>
                <input
                  type="date"
                  value={form.start_date}
                  onChange={(e) => setForm((p) => ({ ...p, start_date: e.target.value }))}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="text-[0.6875rem] text-muted-foreground mb-1 block uppercase tracking-wider" style={{ fontWeight: 600 }}>
                  End date
                </label>
                <input
                  type="date"
                  value={form.end_date}
                  onChange={(e) => setForm((p) => ({ ...p, end_date: e.target.value }))}
                  className={inputClass}
                />
              </div>
            </div>
            <div>
              <label className="text-[0.6875rem] text-muted-foreground mb-1 block uppercase tracking-wider" style={{ fontWeight: 600 }}>
                Usage limit
              </label>
              <input
                type="number"
                min={1}
                value={form.usage_limit}
                onChange={(e) => setForm((p) => ({ ...p, usage_limit: e.target.value }))}
                className={inputClass}
                placeholder="10"
              />
              <p className="text-[0.6875rem] text-muted-foreground mt-1">
                How many successful bookings can use this code (e.g. 10–15).
              </p>
            </div>
            <label className="flex items-center gap-2 text-[0.8125rem] cursor-pointer">
              <input
                type="checkbox"
                checked={form.is_active}
                onChange={(e) => setForm((p) => ({ ...p, is_active: e.target.checked }))}
                className="rounded border-border"
              />
              Active
            </label>
            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={save}
                disabled={saving}
                className="flex-1 px-4 py-2.5 rounded-lg bg-primary text-white text-[0.8125rem] hover:bg-primary/90 disabled:opacity-60"
                style={{ fontWeight: 600 }}
              >
                {saving ? "Saving…" : editingId ? "Update" : "Add coupon"}
              </button>
              {editingId ? (
                <button
                  type="button"
                  onClick={resetForm}
                  className="px-4 py-2.5 rounded-lg border border-border/60 text-[0.8125rem] hover:bg-secondary"
                >
                  Cancel
                </button>
              ) : null}
            </div>
          </div>
        </div>

        <div className="bg-card rounded-xl border border-border/60 overflow-hidden">
          <div className="px-5 py-4 border-b border-border/60">
            <h3 className="text-[0.9375rem] text-foreground" style={{ fontWeight: 700 }}>
              All coupon codes
            </h3>
            <p className="text-[0.75rem] text-muted-foreground mt-0.5">
              {rows.length} coupon{rows.length === 1 ? "" : "s"}
            </p>
          </div>
          {loading ? (
            <p className="p-8 text-[0.8125rem] text-muted-foreground text-center">Loading…</p>
          ) : rows.length === 0 ? (
            <p className="p-8 text-[0.8125rem] text-muted-foreground text-center">No coupons yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-border/60">
                    {["Code", "Discount", "Dates", "Usage", "Status", "Actions"].map((h) => (
                      <th
                        key={h}
                        className="text-left px-4 py-3 text-[0.6875rem] text-muted-foreground uppercase tracking-wider"
                        style={{ fontWeight: 600 }}
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => {
                    const status = couponStatus(row);
                    const active = status === "Active";
                    return (
                      <tr key={row.id} className="border-b border-border/40 last:border-0 hover:bg-secondary/20">
                        <td className="px-4 py-3 font-mono text-[0.8125rem]" style={{ fontWeight: 700 }}>
                          {row.code}
                        </td>
                        <td className="px-4 py-3 text-[0.8125rem]">{formatDiscount(row)}</td>
                        <td className="px-4 py-3 text-[0.75rem] text-muted-foreground whitespace-nowrap">
                          {String(row.start_date).split("T")[0]} → {String(row.end_date).split("T")[0]}
                        </td>
                        <td className="px-4 py-3 text-[0.8125rem] tabular-nums">
                          {row.usage_count} / {row.usage_limit}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex px-2 py-0.5 rounded-full text-[0.6875rem] ${
                              active
                                ? "bg-green-500/10 text-green-700"
                                : "bg-secondary text-muted-foreground"
                            }`}
                            style={{ fontWeight: 600 }}
                          >
                            {status}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => startEdit(row)}
                              className="p-2 rounded-lg hover:bg-secondary text-muted-foreground hover:text-foreground"
                              title="Edit"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => remove(row.id)}
                              className="p-2 rounded-lg hover:bg-red-500/10 text-muted-foreground hover:text-red-600"
                              title="Delete"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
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
      </div>
    </motion.div>
  );
}
