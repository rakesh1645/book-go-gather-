import { useCallback, useEffect, useState } from "react";
import { Plus, Trash2, GripVertical } from "lucide-react";
import { toast } from "sonner";
import API from "../../api/api";
import { getApiOrigin } from "../utils/poolEvents";

type FooterLinkRow = {
  id?: number;
  section: "company" | "legal" | "auth" | "social";
  label: string;
  url: string;
  icon: string;
  sort_order: number;
  is_active: boolean;
};

type FooterSettingsForm = {
  brand_description: string;
  logo_url: string;
  email: string;
  phone: string;
  corporate_office_label: string;
  corporate_office_address: string;
  branch_office_label: string;
  branch_office_address: string;
  copyright_text: string;
  developer_name: string;
  developer_url: string;
  show_explore_categories: boolean;
};

const EMPTY_SETTINGS: FooterSettingsForm = {
  brand_description: "",
  logo_url: "",
  email: "",
  phone: "",
  corporate_office_label: "Corporate Office",
  corporate_office_address: "",
  branch_office_label: "Branch & Operational Office",
  branch_office_address: "",
  copyright_text: "",
  developer_name: "",
  developer_url: "",
  show_explore_categories: true,
};

const SOCIAL_ICONS = ["instagram", "youtube", "linkedin", "threads", "pinterest", "facebook", "twitter"];

function newLink(section: FooterLinkRow["section"], sortOrder: number): FooterLinkRow {
  return {
    section,
    label: "",
    url: section === "social" ? "https://" : "/",
    icon: section === "social" ? "instagram" : "",
    sort_order: sortOrder,
    is_active: true,
  };
}

function LinkEditor({
  title,
  hint,
  section,
  links,
  onChange,
}: {
  title: string;
  hint: string;
  section: FooterLinkRow["section"];
  links: FooterLinkRow[];
  onChange: (next: FooterLinkRow[]) => void;
}) {
  const rows = links.filter((l) => l.section === section);

  const updateRow = (index: number, patch: Partial<FooterLinkRow>) => {
    const globalIdx = links.findIndex(
      (l, i) =>
        l.section === section &&
        links.filter((x) => x.section === section).indexOf(l) === index &&
        i === links.indexOf(l),
    );
    const sectionRows = links.filter((l) => l.section === section);
    const target = sectionRows[index];
    if (!target) return;
    const idx = links.indexOf(target);
    const next = links.map((l, i) => (i === idx ? { ...l, ...patch } : l));
    onChange(next);
  };

  const removeRow = (index: number) => {
    const sectionRows = links.filter((l) => l.section === section);
    const target = sectionRows[index];
    if (!target) return;
    onChange(links.filter((l) => l !== target));
  };

  const addRow = () => {
    onChange([...links, newLink(section, rows.length)]);
  };

  return (
    <div className="bg-card rounded-xl border border-border/60 p-5">
      <div className="flex items-start justify-between gap-3 mb-4">
        <div>
          <h3 className="text-[0.9375rem] text-foreground" style={{ fontWeight: 700 }}>
            {title}
          </h3>
          <p className="text-[0.75rem] text-muted-foreground mt-0.5">{hint}</p>
        </div>
        <button
          type="button"
          onClick={addRow}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border/60 text-[0.75rem] hover:bg-secondary transition-colors shrink-0"
        >
          <Plus className="w-3.5 h-3.5" /> Add
        </button>
      </div>
      {rows.length === 0 ? (
        <p className="text-[0.8125rem] text-muted-foreground">No links yet.</p>
      ) : (
        <div className="space-y-3">
          {rows.map((row, index) => (
            <div
              key={`${section}-${index}-${row.label}`}
              className="grid grid-cols-1 md:grid-cols-[1fr_1fr_auto] gap-2 p-3 rounded-lg bg-secondary/30 border border-border/40"
            >
              <div className="flex items-center gap-2 md:col-span-2">
                <GripVertical className="w-4 h-4 text-muted-foreground/50 shrink-0 hidden md:block" />
                <input
                  type="text"
                  value={row.label}
                  onChange={(e) => updateRow(index, { label: e.target.value })}
                  placeholder="Label"
                  className="flex-1 px-3 py-2 bg-card border border-border/60 rounded-lg text-[0.8125rem] outline-none focus:border-primary/50"
                />
                <input
                  type="text"
                  value={row.url}
                  onChange={(e) => updateRow(index, { url: e.target.value })}
                  placeholder={section === "social" ? "https://..." : "/path or #"}
                  className="flex-1 px-3 py-2 bg-card border border-border/60 rounded-lg text-[0.8125rem] outline-none focus:border-primary/50 font-mono"
                />
              </div>
              <div className="flex items-center gap-2 flex-wrap md:justify-end">
                {section === "social" && (
                  <select
                    value={row.icon || "instagram"}
                    onChange={(e) => updateRow(index, { icon: e.target.value })}
                    className="px-2 py-2 bg-card border border-border/60 rounded-lg text-[0.75rem] outline-none"
                  >
                    {SOCIAL_ICONS.map((ic) => (
                      <option key={ic} value={ic}>
                        {ic}
                      </option>
                    ))}
                  </select>
                )}
                <input
                  type="number"
                  value={row.sort_order}
                  onChange={(e) => updateRow(index, { sort_order: Number(e.target.value) || 0 })}
                  className="w-16 px-2 py-2 bg-card border border-border/60 rounded-lg text-[0.75rem] outline-none"
                  title="Sort order"
                />
                <label className="flex items-center gap-1 text-[0.75rem] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={row.is_active}
                    onChange={(e) => updateRow(index, { is_active: e.target.checked })}
                    className="rounded border-border"
                  />
                  On
                </label>
                <button
                  type="button"
                  onClick={() => removeRow(index)}
                  className="p-2 rounded-lg text-red-500 hover:bg-red-500/10 transition-colors"
                  aria-label="Remove link"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function AdminFooterSettingsPanel() {
  const [settings, setSettings] = useState<FooterSettingsForm>(EMPTY_SETTINGS);
  const [links, setLinks] = useState<FooterLinkRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [logoUploading, setLogoUploading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await API.get("/footer-settings-admin");
      if (!res.data?.success) throw new Error("Load failed");
      const s = res.data.settings ?? {};
      setSettings({
        brand_description: String(s.brand_description ?? ""),
        logo_url: String(s.logo_url ?? ""),
        email: String(s.email ?? ""),
        phone: String(s.phone ?? ""),
        corporate_office_label: String(s.corporate_office_label ?? "Corporate Office"),
        corporate_office_address: String(s.corporate_office_address ?? ""),
        branch_office_label: String(s.branch_office_label ?? "Branch & Operational Office"),
        branch_office_address: String(s.branch_office_address ?? ""),
        copyright_text: String(s.copyright_text ?? ""),
        developer_name: String(s.developer_name ?? ""),
        developer_url: String(s.developer_url ?? ""),
        show_explore_categories: Boolean(s.show_explore_categories),
      });
      const rows = Array.isArray(res.data.links) ? res.data.links : [];
      setLinks(
        rows.map((row: Record<string, unknown>, i: number) => ({
          id: Number(row.id ?? 0) || undefined,
          section: String(row.section ?? "company") as FooterLinkRow["section"],
          label: String(row.label ?? ""),
          url: String(row.url ?? ""),
          icon: String(row.icon ?? ""),
          sort_order: Number.isFinite(Number(row.sort_order)) ? Number(row.sort_order) : i,
          is_active: row.is_active !== false,
        })),
      );
    } catch (err: unknown) {
      const ax = err as { response?: { data?: { message?: string } } };
      toast.error(ax.response?.data?.message || "Could not load footer settings");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLogoUploading(true);
    try {
      const fd = new FormData();
      fd.append("image", file);
      const res = await API.post("/upload-event-image", fd);
      const url = String(res.data?.url ?? res.data?.imageUrl ?? "").trim();
      if (!url) throw new Error("Upload failed");
      setSettings((p) => ({ ...p, logo_url: url }));
      toast.success("Logo uploaded");
    } catch (err: unknown) {
      const ax = err as { response?: { data?: { message?: string } } };
      toast.error(ax.response?.data?.message || "Logo upload failed");
    } finally {
      setLogoUploading(false);
      e.target.value = "";
    }
  };

  const save = async () => {
    setSaving(true);
    try {
      const res = await API.put("/footer-settings", {
        settings: {
          ...settings,
          logo_url: settings.logo_url.trim() || null,
          developer_url: settings.developer_url.trim() || null,
        },
        links,
      });
      if (!res.data?.success) throw new Error("Save failed");
      toast.success("Footer settings saved");
      await load();
    } catch (err: unknown) {
      const ax = err as { response?: { data?: { message?: string } } };
      toast.error(ax.response?.data?.message || "Could not save footer settings");
    } finally {
      setSaving(false);
    }
  };

  const logoPreview = (() => {
    const raw = settings.logo_url.trim();
    if (!raw) return "";
    if (raw.startsWith("http")) return raw;
    return `${getApiOrigin()}${raw.startsWith("/") ? raw : `/${raw}`}`;
  })();

  if (loading) {
    return <p className="text-[0.875rem] text-muted-foreground py-8">Loading footer settings…</p>;
  }

  return (
    <div className="max-w-5xl space-y-6">
      <p className="text-[0.8125rem] text-muted-foreground leading-relaxed">
        Manage footer brand text, contact details, social links, company / legal links, and copyright.
        Explore categories still come from <strong className="text-foreground">Categories</strong> when enabled below.
      </p>

      <div className="bg-card rounded-xl border border-border/60 p-5 space-y-4">
        <h3 className="text-[0.9375rem] text-foreground" style={{ fontWeight: 700 }}>
          Brand &amp; logo
        </h3>
        <div>
          <label className="text-[0.6875rem] text-muted-foreground mb-1 block uppercase tracking-wider" style={{ fontWeight: 600 }}>
            Description
          </label>
          <textarea
            value={settings.brand_description}
            onChange={(e) => setSettings((p) => ({ ...p, brand_description: e.target.value }))}
            rows={3}
            className="w-full px-3 py-2 bg-card border border-border/60 rounded-lg text-[0.8125rem] outline-none focus:border-primary/50"
          />
        </div>
        <div>
          <label className="text-[0.6875rem] text-muted-foreground mb-1 block uppercase tracking-wider" style={{ fontWeight: 600 }}>
            Footer logo URL
          </label>
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              value={settings.logo_url}
              onChange={(e) => setSettings((p) => ({ ...p, logo_url: e.target.value }))}
              placeholder="/uploads/... or https://..."
              className="flex-1 px-3 py-2 bg-card border border-border/60 rounded-lg text-[0.8125rem] outline-none font-mono"
            />
            <label className="inline-flex items-center justify-center px-4 py-2 rounded-lg border border-border/60 text-[0.8125rem] cursor-pointer hover:bg-secondary transition-colors shrink-0">
              {logoUploading ? "Uploading…" : "Upload logo"}
              <input type="file" accept="image/*" className="hidden" onChange={handleLogoUpload} disabled={logoUploading} />
            </label>
          </div>
          {logoPreview ? (
            <img src={logoPreview} alt="Footer logo preview" loading="lazy" className="mt-3 h-14 w-auto object-contain rounded bg-white/5 p-2" />
          ) : null}
        </div>
        <label className="flex items-center gap-2 text-[0.8125rem] cursor-pointer">
          <input
            type="checkbox"
            checked={settings.show_explore_categories}
            onChange={(e) => setSettings((p) => ({ ...p, show_explore_categories: e.target.checked }))}
            className="rounded border-border"
          />
          Show Explore categories from API in footer
        </label>
      </div>

      <div className="bg-card rounded-xl border border-border/60 p-5 space-y-4">
        <h3 className="text-[0.9375rem] text-foreground" style={{ fontWeight: 700 }}>
          Get in Touch
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="text-[0.6875rem] text-muted-foreground mb-1 block uppercase tracking-wider" style={{ fontWeight: 600 }}>Email</label>
            <input type="email" value={settings.email} onChange={(e) => setSettings((p) => ({ ...p, email: e.target.value }))} className="w-full px-3 py-2 bg-card border border-border/60 rounded-lg text-[0.8125rem] outline-none" />
          </div>
          <div>
            <label className="text-[0.6875rem] text-muted-foreground mb-1 block uppercase tracking-wider" style={{ fontWeight: 600 }}>Phone</label>
            <input type="text" value={settings.phone} onChange={(e) => setSettings((p) => ({ ...p, phone: e.target.value }))} className="w-full px-3 py-2 bg-card border border-border/60 rounded-lg text-[0.8125rem] outline-none" />
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-2">
            <input type="text" value={settings.corporate_office_label} onChange={(e) => setSettings((p) => ({ ...p, corporate_office_label: e.target.value }))} className="w-full px-3 py-2 bg-card border border-border/60 rounded-lg text-[0.8125rem] outline-none" placeholder="Office label" />
            <textarea value={settings.corporate_office_address} onChange={(e) => setSettings((p) => ({ ...p, corporate_office_address: e.target.value }))} rows={2} className="w-full px-3 py-2 bg-card border border-border/60 rounded-lg text-[0.8125rem] outline-none" placeholder="Corporate address" />
          </div>
          <div className="space-y-2">
            <input type="text" value={settings.branch_office_label} onChange={(e) => setSettings((p) => ({ ...p, branch_office_label: e.target.value }))} className="w-full px-3 py-2 bg-card border border-border/60 rounded-lg text-[0.8125rem] outline-none" placeholder="Branch label" />
            <textarea value={settings.branch_office_address} onChange={(e) => setSettings((p) => ({ ...p, branch_office_address: e.target.value }))} rows={2} className="w-full px-3 py-2 bg-card border border-border/60 rounded-lg text-[0.8125rem] outline-none" placeholder="Branch address" />
          </div>
        </div>
      </div>

      <LinkEditor title="Social links" hint="Icon + external URL." section="social" links={links} onChange={setLinks} />
      <LinkEditor title="Company links" hint="Internal path (/about) or # for placeholder." section="company" links={links} onChange={setLinks} />
      <LinkEditor title="Login links" hint="Customer / vendor login paths." section="auth" links={links} onChange={setLinks} />
      <LinkEditor title="Legal links" hint="Privacy, terms, refund pages." section="legal" links={links} onChange={setLinks} />

      <div className="bg-card rounded-xl border border-border/60 p-5 space-y-3">
        <h3 className="text-[0.9375rem] text-foreground" style={{ fontWeight: 700 }}>
          Copyright &amp; developer
        </h3>
        <input type="text" value={settings.copyright_text} onChange={(e) => setSettings((p) => ({ ...p, copyright_text: e.target.value }))} className="w-full px-3 py-2 bg-card border border-border/60 rounded-lg text-[0.8125rem] outline-none" placeholder="© 2026 Go Gather Hub. All rights reserved." />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input type="text" value={settings.developer_name} onChange={(e) => setSettings((p) => ({ ...p, developer_name: e.target.value }))} className="w-full px-3 py-2 bg-card border border-border/60 rounded-lg text-[0.8125rem] outline-none" placeholder="Developer name" />
          <input type="text" value={settings.developer_url} onChange={(e) => setSettings((p) => ({ ...p, developer_url: e.target.value }))} className="w-full px-3 py-2 bg-card border border-border/60 rounded-lg text-[0.8125rem] outline-none font-mono" placeholder="Developer URL (optional)" />
        </div>
      </div>

      <button
        type="button"
        onClick={() => void save()}
        disabled={saving}
        className="px-6 py-2.5 rounded-lg bg-primary text-primary-foreground text-[0.8125rem] hover:opacity-95 disabled:opacity-50 transition-opacity"
        style={{ fontWeight: 600 }}
      >
        {saving ? "Saving…" : "Save footer settings"}
      </button>
    </div>
  );
}
