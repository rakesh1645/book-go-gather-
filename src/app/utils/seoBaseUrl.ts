/** Canonical public origin for meta / JSON-LD (production default when env unset). */
export function getSeoBaseUrl(): string {
  const raw = String(import.meta.env.VITE_SITE_URL ?? "").trim();
  if (raw) return raw.replace(/\/$/, "");
  return "https://book.gogatherhub.com";
}
