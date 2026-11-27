import axios from "axios";
import { getAuthToken } from "../utils/auth";

function vendorPackagesBaseUrl() {
  const pool = String(import.meta.env.VITE_API_URL ?? "").trim();
  const origin = pool
    ? pool.replace(/\/api\/pool\/?$/, "")
    : import.meta.env.DEV
      ? "http://localhost:5000"
      : "";
  return `${origin}/api/vendor/packages`.replace(/([^:]\/)\/+/g, "$1");
}

function authConfig() {
  const token = typeof window !== "undefined" ? getAuthToken() : null;
  return token ? { headers: { Authorization: `Bearer ${token}` } } : {};
}

export async function fetchVendorPackages() {
  const res = await axios.get(vendorPackagesBaseUrl(), authConfig());
  return res.data;
}

export async function createVendorPackage(formData: FormData) {
  const res = await axios.post(vendorPackagesBaseUrl(), formData, authConfig());
  return res.data;
}

export async function updateVendorPackage(id: number, formData: FormData) {
  const res = await axios.put(`${vendorPackagesBaseUrl()}/${id}`, formData, authConfig());
  return res.data;
}

export async function deleteVendorPackage(id: number) {
  const res = await axios.delete(`${vendorPackagesBaseUrl()}/${id}`, authConfig());
  return res.data;
}

export async function toggleVendorPackageStatus(id: number) {
  const res = await axios.patch(`${vendorPackagesBaseUrl()}/${id}/status`, null, authConfig());
  return res.data;
}

export function packageImageUrl(path: string, apiOrigin: string) {
  const raw = String(path ?? "").trim();
  if (!raw) return "";
  if (/^https?:\/\//i.test(raw)) return raw;
  const base = apiOrigin.replace(/\/+$/, "");
  return `${base}${raw.startsWith("/") ? raw : `/${raw}`}`;
}
