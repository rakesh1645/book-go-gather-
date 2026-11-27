/** Pool REST API base (no trailing slash). Safe for SSR + browser. */
export function getPoolApiBase(): string {
  const raw = String(import.meta.env.VITE_API_URL ?? "").trim();
  if (raw) return raw.replace(/\/+$/, "");
  if (import.meta.env.DEV) return "http://localhost:5001/api/pool";
  return "";
}
