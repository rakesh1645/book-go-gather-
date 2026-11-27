/** Session (tab) wins over localStorage so admin impersonation tabs do not affect the admin session. */
export function getAuthToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return sessionStorage.getItem("token") || localStorage.getItem("token");
  } catch {
    return localStorage.getItem("token");
  }
}

export function getStoredUserRaw(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return sessionStorage.getItem("user") || localStorage.getItem("user");
  } catch {
    return localStorage.getItem("user");
  }
}

/** Role from stored user (session first, then local). */
export function getStoredUserRole(): string | undefined {
  try {
    const raw = getStoredUserRaw();
    if (!raw) return undefined;
    const u = JSON.parse(raw) as { role?: string };
    return u.role;
  } catch {
    return undefined;
  }
}

export function isVendorImpersonationTab(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return sessionStorage.getItem("gg_vendor_impersonation") === "1";
  } catch {
    return false;
  }
}

export function setVendorImpersonationSession(token: string, user: Record<string, unknown>) {
  sessionStorage.setItem("token", token);
  sessionStorage.setItem("user", JSON.stringify(user));
  sessionStorage.setItem("gg_vendor_impersonation", "1");
}

/** Sign out vendor tab without touching another tab's localStorage (e.g. admin). */
export function clearVendorAuthSession() {
  if (isVendorImpersonationTab()) {
    sessionStorage.removeItem("token");
    sessionStorage.removeItem("user");
    sessionStorage.removeItem("gg_vendor_impersonation");
    return;
  }
  localStorage.removeItem("token");
  localStorage.removeItem("user");
}
