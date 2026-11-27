import axios from "axios";
import { getAuthToken } from "../app/utils/auth.ts";

/** Normalize pool API base; dev fallback if `VITE_API_URL` is missing. */
function poolApiBaseUrl() {
  const raw = import.meta.env.VITE_API_URL;
  let base = typeof raw === "string" ? raw.trim() : "";
  if (!base && import.meta.env.DEV) {
    base = "http://localhost:5000/api/pool";
    console.warn(
      "[api] VITE_API_URL is empty; using dev default:",
      base,
      "(set Ticketing/.env VITE_API_URL)",
    );
  }
  return base.replace(/\/+$/, "");
}

/** Never attach JWT on these pool routes (public auth / forgot flows). */
function isPublicPoolPath(url) {
  const path = String(url ?? "").replace(/\?.*$/, "");
  const prefixes = [
    "/vendor-forgot-password",
    "/customer-forgot-password",
    "/vendor-login",
    "/customer-login",
    "/customer-google-auth",
    "/admin-login",
    "/vendor-register",
    "/customer-register",
    "/public-ticket",
    // Only list/confirm are public; `/vendor-scan/token` must send vendor JWT.
    "/vendor-scan/tickets",
    "/vendor-scan/confirm",
  ];
  return prefixes.some((p) => path === p || path.startsWith(`${p}/`));
}

const API = axios.create({
  baseURL: poolApiBaseUrl(),
});

API.interceptors.request.use((req) => {
  const token =
    typeof window !== "undefined" ? getAuthToken() : null;
  if (token && !isPublicPoolPath(req.url)) {
    req.headers.Authorization = `Bearer ${token}`;
  }
  return req;
});

export default API;
