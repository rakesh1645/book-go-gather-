import { useState, useEffect } from "react";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import API from "../../api/api";
import {
  getGoogleClientId,
  loadGoogleIdentityScript,
  requestGoogleAccessToken,
} from "../utils/googleAuth";

export function GoogleIcon({ className = "w-5 h-5" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

export interface GoogleAuthButtonProps {
  /** "login" | "register" - determines intent and default label */
  mode?: "login" | "register";
  /** "customer" | "vendor" | "admin" - user role */
  role?: "customer" | "vendor" | "admin";
  /** Custom button text override (default: "Continue with Google") */
  text?: string;
  /** Whether to show the divider above/below the button (default: false) */
  showDivider?: boolean;
  /** Custom text for divider (default: "OR") */
  dividerText?: string;
  /** Position of divider relative to button: "above" | "below" (default: "above") */
  dividerPosition?: "above" | "below";
  /** Custom redirect destination after authentication */
  redirectTo?: string;
  /** Optional wrapper container class */
  className?: string;
  /** Optional button styling override */
  buttonClassName?: string;
  /** Optional callback fired when button is clicked */
  onClick?: () => void;
  /** Callback fired after successful Google token validation */
  onSuccess?: (data: { token: string; user: any; needsProfile: boolean }) => void;
  /** Optional callback when user needs to complete profile (phone/city) */
  onNeedsProfile?: (data: { token: string; user: any }) => void;
  /** Disable the button */
  disabled?: boolean;
}

export function GoogleAuthButton({
  mode = "login",
  role = "customer",
  text,
  showDivider = false,
  dividerText = "OR",
  dividerPosition = "above",
  redirectTo,
  className = "",
  buttonClassName = "",
  onClick,
  onSuccess,
  onNeedsProfile,
  disabled = false,
}: GoogleAuthButtonProps) {
  const [loading, setLoading] = useState(false);
  const googleEnabled = Boolean(getGoogleClientId());

  useEffect(() => {
    if (googleEnabled) {
      void loadGoogleIdentityScript().catch(() => {});
    }
  }, [googleEnabled]);

  const defaultLabel =
    text || (mode === "register" ? "Sign up with Google" : "Continue with Google");

  const handleGoogleAuth = async () => {
    if (loading || disabled) return;
    if (!googleEnabled) {
      toast.error("Google login is not configured yet. Please add VITE_GOOGLE_CLIENT_ID.");
      return;
    }

    setLoading(true);
    onClick?.();

    try {
      const accessToken = await requestGoogleAccessToken();
      const res = await API.post("/customer-google-auth", { accessToken });
      const { token, user, needsProfile } = res.data || {};

      if (!token || !user) {
        toast.error("Google sign-in failed. Please try again.");
        return;
      }

      // Persist session
      localStorage.setItem("token", token);
      localStorage.setItem("user", JSON.stringify(user));
      window.dispatchEvent(new Event("auth-change"));

      if (needsProfile && onNeedsProfile) {
        toast.success("Signed in with Google — please complete your profile");
        onNeedsProfile({ token, user });
        return;
      }

      if (onSuccess) {
        onSuccess({ token, user, needsProfile: Boolean(needsProfile) });
        return;
      }

      toast.success(res.data?.message || "Signed in successfully with Google");
      const target =
        redirectTo ||
        (user.role === "vendor" ? "/vendor/dashboard" : "/profile");
      window.location.href = target;
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } }; message?: string })
          ?.response?.data?.message || (err as { message?: string })?.message;

      if (msg && /cancel|popup|closed/i.test(msg)) {
        toast.message("Google sign-in cancelled");
      } else {
        toast.error(msg || "Failed to sign in with Google");
      }
    } finally {
      setLoading(false);
    }
  };

  const dividerElement = (
    <div className="relative my-4 w-full">
      <div className="absolute inset-0 flex items-center">
        <div className="w-full border-t border-border" />
      </div>
      <div className="relative flex justify-center text-[0.72rem] uppercase">
        <span className="bg-background px-3 text-muted-foreground font-bold tracking-wider">
          {dividerText}
        </span>
      </div>
    </div>
  );

  return (
    <div className={`w-full ${className}`}>
      {showDivider && dividerPosition === "above" && dividerElement}

      <button
        type="button"
        onClick={handleGoogleAuth}
        disabled={loading || disabled}
        aria-label={defaultLabel}
        className={`w-full py-3 px-4 bg-card hover:bg-secondary/70 border border-border/80 hover:border-foreground/20 rounded-xl text-[0.875rem] text-foreground font-semibold transition-all duration-200 flex items-center justify-center gap-3 shadow-xs active:scale-[0.99] disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer group ${buttonClassName}`}
      >
        {loading ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin text-primary" />
            <span>Connecting to Google…</span>
          </>
        ) : (
          <>
            <GoogleIcon className="w-5 h-5 flex-shrink-0 transition-transform duration-200 group-hover:scale-110" />
            <span>{defaultLabel}</span>
          </>
        )}
      </button>

      {showDivider && dividerPosition === "below" && dividerElement}
    </div>
  );
}

export default GoogleAuthButton;
