import axios from "axios";
import { getAuthToken } from "../utils/auth";

function vendorTestimonialsBaseUrl() {
  const pool = String(import.meta.env.VITE_API_URL ?? "").trim();
  const origin = pool
    ? pool.replace(/\/api\/pool\/?$/, "")
    : import.meta.env.DEV
      ? "http://localhost:5000"
      : "";
  return `${origin}/api/vendor/testimonials`.replace(/([^:]\/)\/+/g, "$1");
}

function authConfig() {
  const token = typeof window !== "undefined" ? getAuthToken() : null;
  return token ? { headers: { Authorization: `Bearer ${token}` } } : {};
}

export async function fetchVendorTestimonials() {
  const res = await axios.get(vendorTestimonialsBaseUrl(), authConfig());
  return res.data;
}

export async function createVendorTestimonial(formData: FormData) {
  const res = await axios.post(vendorTestimonialsBaseUrl(), formData, {
    ...authConfig(),
    headers: {
      ...authConfig().headers,
      "Content-Type": "multipart/form-data",
    },
  });
  return res.data;
}

export async function updateVendorTestimonial(id: number, formData: FormData) {
  const res = await axios.put(`${vendorTestimonialsBaseUrl()}/${id}`, formData, {
    ...authConfig(),
    headers: {
      ...authConfig().headers,
      "Content-Type": "multipart/form-data",
    },
  });
  return res.data;
}

export async function deleteVendorTestimonial(id: number) {
  const res = await axios.delete(`${vendorTestimonialsBaseUrl()}/${id}`, authConfig());
  return res.data;
}

export async function toggleVendorTestimonialStatus(id: number) {
  const res = await axios.patch(`${vendorTestimonialsBaseUrl()}/${id}/status`, null, authConfig());
  return res.data;
}

export function testimonialImageUrl(path: string, apiOrigin: string) {
  const raw = String(path ?? "").trim();
  if (!raw) return "";
  if (/^https?:\/\//i.test(raw)) return raw;
  const base = apiOrigin.replace(/\/+$/, "");
  return `${base}${raw.startsWith("/") ? raw : `/${raw}`}`;
}
