import axios from "axios";

function adminApiBaseUrl() {
  const raw = import.meta.env.VITE_ADMIN_API_URL;
  let base =
    typeof raw === "string" && raw.trim()
      ? raw.trim()
      : "http://localhost:5000/api/admin";
  if (!raw?.trim() && import.meta.env.DEV) {
    console.warn(
      "[adminApi] VITE_ADMIN_API_URL is empty; using dev default:",
      base,
    );
  }
  return base.replace(/\/+$/, "");
}

const adminApi = axios.create({
  baseURL: adminApiBaseUrl(),
});

adminApi.interceptors.request.use((req) => {
  const token =
    typeof window !== "undefined" && typeof window.localStorage !== "undefined"
      ? window.localStorage.getItem("token")
      : null;
  if (token) {
    req.headers.Authorization = `Bearer ${token}`;
  }
  return req;
});

export default adminApi;
