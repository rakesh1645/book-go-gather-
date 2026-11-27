import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { toast } from "sonner";
import { setVendorImpersonationSession } from "../utils/auth";

/**
 * Admin opens this in a new tab with `#payload=...` (token + user JSON).
 * Stores auth in sessionStorage only so the admin tab stays logged in.
 */
export function VendorImpersonatePage() {
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    try {
      const hash = window.location.hash.replace(/^#/, "").trim();
      if (!hash) {
        setError("Missing login token.");
        return;
      }

      const params = new URLSearchParams(hash);
      const encoded = params.get("payload");
      if (!encoded) {
        setError("Invalid login link.");
        return;
      }

      const parsed = JSON.parse(decodeURIComponent(encoded)) as {
        token?: string;
        user?: Record<string, unknown>;
      };

      const token = String(parsed.token ?? "").trim();
      const user = parsed.user;
      if (!token || !user || typeof user !== "object") {
        setError("Invalid vendor session.");
        return;
      }

      setVendorImpersonationSession(token, user);
      window.history.replaceState(null, "", "/vendor/impersonate");
      navigate("/vendor/dashboard", { replace: true });
    } catch {
      setError("Could not start vendor session.");
      toast.error("Vendor login link expired or invalid.");
    }
  }, [navigate]);

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background px-4">
        <p className="text-[0.875rem] text-muted-foreground">{error}</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-4">
      <p className="text-[0.875rem] text-muted-foreground">Opening vendor dashboard…</p>
    </div>
  );
}
