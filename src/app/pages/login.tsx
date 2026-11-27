import React, { useState, useEffect } from "react";
import { Link, useNavigate, useLocation, useParams } from "react-router";
import { motion, AnimatePresence } from "motion/react";
import { toast } from "sonner";
import API from "../../api/api";
import { getStoredUserRole } from "../utils/auth";
import { useOtpResendCooldown } from "../utils/useOtpResendCooldown";
import { GoogleAuthButton } from "../components/google-auth-button";
import {
  Eye,
  EyeOff,
  ArrowRight,
  ArrowLeft,
  Loader2,
  Mail,
  ChevronDown,
} from "lucide-react";
import logo from "../../assests/gogatherhub-book-footer-logo.svg";

function IndiaFlag({ className }: { className?: string }) {
  return (
    <span
      className={`inline-flex overflow-hidden rounded-[2px] ${className ?? ""}`}
      aria-hidden="true"
    >
      <svg width="20" height="14" viewBox="0 0 20 14">
        <rect width="20" height="14" fill="#FF9933" />
        <rect y="4.67" width="20" height="4.66" fill="#fff" />
        <rect y="9.33" width="20" height="4.67" fill="#138808" />
        <circle cx="10" cy="7" r="1.6" fill="#000080" />
      </svg>
    </span>
  );
}

export function LoginPage() {
  const { type } = useParams();
  const location = useLocation();
  const navigate = useNavigate();

  const [showPassword, setShowPassword] = useState(false);
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [customerLoginMode, setCustomerLoginMode] = useState<"otp" | "password">("otp");
  const [otpVia, setOtpVia] = useState<"phone" | "email">("phone");
  const [loginStep, setLoginStep] = useState<"credentials" | "otp">("credentials");
  const [loginOtp, setLoginOtp] = useState("");
  const [otpChannel, setOtpChannel] = useState<"whatsapp" | "email">("whatsapp");
  const [sendingOtp, setSendingOtp] = useState(false);
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [passwordLoading, setPasswordLoading] = useState(false);

  // Google Profile Completion state (identical to auth-modal.tsx)
  const [googleProfileStep, setGoogleProfileStep] = useState(false);
  const [googlePhone, setGooglePhone] = useState("");
  const [googleCity, setGoogleCity] = useState("");
  const [googleProfileSaving, setGoogleProfileSaving] = useState(false);
  const [cities, setCities] = useState<string[]>([]);

  const loginOtpResend = useOtpResendCooldown();

  const isEmailInput = (val: string) => /[a-zA-Z@]/.test(val.trim());

  /** Which portal this URL is for — admin and vendor logins stay separate. */
  const loginKind =
    type === "admin" ? "admin" : type === "customer" ? "customer" : "vendor";

  const getRedirectDestination = () => {
    const stateRedirect = location.state?.redirectTo as string | undefined;
    const searchRedirect = new URLSearchParams(location.search).get("redirectTo");
    const target = stateRedirect || searchRedirect;
    if (
      target &&
      target !== "/" &&
      !target.startsWith("/login") &&
      !target.startsWith("/register")
    ) {
      return target;
    }
    return loginKind === "vendor"
      ? "/vendor/dashboard"
      : loginKind === "admin"
        ? "/admin"
        : "/profile";
  };

  useEffect(() => {
    if (location.state?.message) {
      toast.error(location.state.message);
    }

    const token = localStorage.getItem("token");
    if (!token) return;

    const role = getStoredUserRole();
    if (loginKind === "admin" && role === "admin") {
      navigate("/admin", { replace: true });
      return;
    }
    if (loginKind === "vendor" && role === "vendor") {
      navigate("/vendor/dashboard", { replace: true });
      return;
    }
    if (loginKind === "customer" && role === "customer") {
      navigate(getRedirectDestination(), { replace: true });
    }
  }, [location.state, navigate, loginKind]);

  // Load cities for Google Profile Completion step
  useEffect(() => {
    if (!googleProfileStep || cities.length > 0) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await API.get("/cities");
        const rows = Array.isArray(res.data?.cities) ? res.data.cities : [];
        const names: string[] = Array.from(
          new Set(
            rows
              .map((r: { city_name?: unknown }) =>
                typeof r.city_name === "string" ? r.city_name.trim() : ""
              )
              .filter((n: string) => n !== "")
          )
        );
        if (!cancelled) {
          setCities(names);
          if (names.length > 0 && !googleCity) {
            setGoogleCity(names[0]);
          }
        }
      } catch {
        if (!cancelled) setCities([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [googleProfileStep, cities.length, googleCity]);

  const persistCustomerSession = (data: { token: string; user: object }) => {
    localStorage.setItem("token", data.token);
    localStorage.setItem("user", JSON.stringify(data.user));
    window.dispatchEvent(new Event("auth-change"));
    navigate(getRedirectDestination());
  };

  const sendCustomerLoginOtp = async (preferChannel?: "email", isResend = false) => {
    if (isResend && !loginOtpResend.canResend) return;

    const raw = (identifier || email || phone).trim();
    if (!raw) {
      toast.error("Please enter your mobile number or email");
      return;
    }

    const looksLikeEmail = isEmailInput(raw);

    if (looksLikeEmail) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(raw)) {
        toast.error("Please enter a valid email address (e.g. name@example.com)");
        return;
      }

      const emailNorm = raw.toLowerCase();
      setEmail(emailNorm);
      setIdentifier(emailNorm);
      setOtpVia("email");
      setSendingOtp(true);
      try {
        const payload = { email: emailNorm, preferChannel: "email" as const };
        const res = await API.post("/customer-login/send-otp", payload);
        const channel = (res.data?.channel as "whatsapp" | "email") || "email";
        setOtpChannel(channel);
        setLoginOtp("");
        setLoginStep("otp");
        loginOtpResend.startCooldown();
        toast.success(res.data?.message || `Verification code sent to ${emailNorm}`);
      } catch (err: unknown) {
        const msg = (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message;
        toast.error(msg || "Could not send verification code");
      } finally {
        setSendingOtp(false);
      }
    } else {
      const cleanPhone = raw.replace(/\D/g, "");
      if (cleanPhone.length !== 10) {
        toast.error("Please enter a valid 10-digit mobile number");
        return;
      }

      setPhone(cleanPhone);
      setIdentifier(cleanPhone);
      setOtpVia("phone");
      setSendingOtp(true);
      try {
        const payload = {
          phone: cleanPhone,
          ...(preferChannel ? { preferChannel } : {}),
        };
        const res = await API.post("/customer-login/send-otp", payload);
        const channel = (res.data?.channel as "whatsapp" | "email") || "whatsapp";
        setOtpChannel(channel);
        setLoginOtp("");
        setLoginStep("otp");
        loginOtpResend.startCooldown();
        toast.success(res.data?.message || `Verification code sent to +91 ${cleanPhone}`);
      } catch (err: unknown) {
        const msg = (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message;
        toast.error(msg || "Could not send verification code");
      } finally {
        setSendingOtp(false);
      }
    }
  };

  const handleCustomerPasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const raw = (identifier || email || phone).trim();
    if (!raw) {
      toast.error("Please enter your mobile number or email");
      return;
    }
    if (!password.trim()) {
      toast.error("Please enter your password");
      return;
    }

    const looksLikeEmail = isEmailInput(raw);
    if (looksLikeEmail) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(raw)) {
        toast.error("Please enter a valid email address (e.g. name@example.com)");
        return;
      }
    } else {
      const cleanPhone = raw.replace(/\D/g, "");
      if (cleanPhone.length !== 10) {
        toast.error("Please enter a valid 10-digit mobile number");
        return;
      }
    }

    setPasswordLoading(true);
    try {
      const res = await API.post("/customer-login", { email: raw, password });
      persistCustomerSession(res.data);
      toast.success("Logged in successfully!");
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data
        ?.message;
      toast.error(msg || "Login failed. Check your credentials.");
    } finally {
      setPasswordLoading(false);
    }
  };

  const handleVendorOrAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const endpoint = loginKind === "admin" ? "/admin-login" : "/vendor-login";

    setPasswordLoading(true);
    try {
      const res = await API.post(endpoint, { email, password });
      const { token, user } = res.data;

      localStorage.setItem("token", token);
      localStorage.setItem("user", JSON.stringify(user));
      window.dispatchEvent(new Event("auth-change"));

      if (user.role === "vendor") {
        navigate("/vendor/dashboard");
      } else if (user.role === "admin") {
        navigate("/admin");
      } else {
        navigate("/");
      }
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Login failed. Check your credentials.");
    } finally {
      setPasswordLoading(false);
    }
  };

  const handleGoogleCompleteProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (googleProfileSaving) return;
    if (googlePhone.trim().length !== 10) {
      toast.error("Please enter a valid 10-digit mobile number");
      return;
    }
    setGoogleProfileSaving(true);
    try {
      const res = await API.post("/customer-google-complete-profile", {
        phone: googlePhone,
        city: googleCity,
      });
      const { token, user } = res.data || {};
      if (!token || !user) {
        toast.error("Could not complete profile. Please try again.");
        return;
      }
      localStorage.setItem("token", token);
      localStorage.setItem("user", JSON.stringify(user));
      window.dispatchEvent(new Event("auth-change"));
      setGoogleProfileStep(false);
      toast.success("Profile saved! Welcome to GoGatherHub.");
      navigate(getRedirectDestination());
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data
        ?.message;
      toast.error(msg || "Could not save profile");
    } finally {
      setGoogleProfileSaving(false);
    }
  };

  const handleVerifyLoginOtp = async () => {
    if (verifyingOtp || loginOtp.trim().length !== 6) return;
    setVerifyingOtp(true);
    try {
      const target =
        otpVia === "email"
          ? { email: (email || identifier).trim().toLowerCase() }
          : { phone: (phone || identifier).replace(/\D/g, "") };
      const res = await API.post("/customer-login/verify", {
        ...target,
        otp: loginOtp.trim(),
      });
      persistCustomerSession(res.data);
      toast.success("Logged in successfully!");
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data
        ?.message;
      toast.error(msg || "Invalid code. Please try again.");
    } finally {
      setVerifyingOtp(false);
    }
  };

  return (
    <div className="min-h-screen bg-purple-deep flex">
      {/* Left decorative panel */}
      <div className="hidden lg:flex lg:w-1/2 relative overflow-hidden items-center justify-center">
        <div className="absolute inset-0 bg-gradient-to-br from-purple-deep via-purple-mid to-primary" />
        <div className="absolute top-20 left-20 w-96 h-96 bg-primary/15 rounded-full blur-[100px]" />
        <div className="absolute bottom-20 right-20 w-80 h-80 bg-purple-glow/10 rounded-full blur-[80px]" />
        <div className="relative z-10 text-center px-12">
          <div className="flex items-center justify-center gap-3 mb-10">
            <img
              src={logo}
              alt="GoGatherHub Logo"
              width={200}
              loading="lazy"
              className="h-10 w-auto object-contain"
            />
          </div>
          <h1
            className="text-[2.5rem] text-white mb-4 leading-[1.15]"
            style={{ fontWeight: 300, fontFamily: "'Playfair Display', serif" }}
          >
            Discover Extraordinary
            <br />
            <span className="text-purple-glow" style={{ fontWeight: 600 }}>
              Local Experiences
            </span>
          </h1>
          <p className="text-white/40 text-[0.9375rem] max-w-md mx-auto leading-relaxed">
            Join 50,000+ explorers booking premium activities, events, and adventures in their city.
          </p>

          {/* Stats */}
          <div className="flex items-center justify-center gap-10 mt-12">
            {[
              { value: "600+", label: "Experiences" },
              { value: "50K+", label: "Users" },
              { value: "4.8", label: "Avg Rating" },
            ].map((stat) => (
              <div key={stat.label}>
                <p className="text-[1.5rem] text-purple-glow" style={{ fontWeight: 700 }}>
                  {stat.value}
                </p>
                <p
                  className="text-[0.6875rem] text-white/30 uppercase tracking-wider mt-0.5"
                  style={{ fontWeight: 500 }}
                >
                  {stat.label}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Right login form */}
      <div className="flex-1 flex items-center justify-center p-6 bg-background relative">
        {/* Back to Home button */}
        <button
          onClick={() => navigate("/")}
          className="absolute top-6 left-6 flex items-center gap-2 text-muted-foreground hover:text-foreground text-[0.8125rem] transition-colors px-3 py-2 rounded-lg hover:bg-secondary cursor-pointer"
          style={{ fontWeight: 500 }}
        >
          <ArrowLeft className="w-4 h-4" /> Back to Home
        </button>

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="w-full max-w-md"
        >
          {/* Mobile branding */}
          <div className="flex lg:hidden items-center justify-center mb-6">
            <img
              src={logo}
              alt="GoGatherHub Logo"
              width={170}
              loading="lazy"
              className="h-8 w-auto object-contain"
            />
          </div>

          <AnimatePresence mode="wait">
            {googleProfileStep ? (
              /* Google Complete Profile Step (Identical to auth-modal.tsx) */
              <motion.form
                key="google-profile"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2 }}
                onSubmit={handleGoogleCompleteProfile}
                className="space-y-4"
              >
                <div className="text-center mb-4">
                  <h2
                    className="text-[1.625rem] text-foreground tracking-tight"
                    style={{ fontWeight: 700 }}
                  >
                    Complete Your Profile
                  </h2>
                  <p className="text-[0.875rem] text-muted-foreground mt-1">
                    Add your mobile number and city to finish Google sign-in
                  </p>
                </div>

                <div>
                  <label
                    className="text-[0.75rem] text-muted-foreground mb-2 block uppercase tracking-wider"
                    style={{ fontWeight: 600 }}
                  >
                    Mobile Number
                  </label>
                  <div className="flex items-stretch rounded-xl border border-border bg-card focus-within:border-primary/50 focus-within:ring-2 focus-within:ring-primary/10 overflow-hidden transition-all">
                    <div
                      className="flex items-center gap-1.5 px-3 border-r border-border bg-secondary/40 text-[0.875rem] text-foreground shrink-0 select-none"
                      style={{ fontWeight: 500 }}
                    >
                      <IndiaFlag />
                      <span className="pl-0.5 text-xs">+91</span>
                    </div>
                    <input
                      type="tel"
                      required
                      value={googlePhone}
                      onChange={(e) =>
                        setGooglePhone(e.target.value.replace(/\D/g, "").slice(0, 10))
                      }
                      placeholder="Enter 10-digit mobile number"
                      className="flex-1 px-3 py-3 text-[0.875rem] outline-none bg-transparent placeholder:text-muted-foreground/60"
                    />
                  </div>
                </div>

                <div>
                  <label
                    className="text-[0.75rem] text-muted-foreground mb-2 block uppercase tracking-wider"
                    style={{ fontWeight: 600 }}
                  >
                    City
                  </label>
                  {cities.length > 0 ? (
                    <select
                      required
                      value={googleCity}
                      onChange={(e) => setGoogleCity(e.target.value)}
                      className="w-full px-4 py-3 bg-card border border-border rounded-xl text-[0.875rem] outline-none focus:border-primary/50 focus:ring-2 focus:ring-primary/10 transition-all text-foreground"
                    >
                      {cities.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="text"
                      required
                      value={googleCity}
                      onChange={(e) => setGoogleCity(e.target.value)}
                      placeholder="Your city (e.g. Jaipur)"
                      className="w-full px-4 py-3 bg-card border border-border rounded-xl text-[0.875rem] outline-none focus:border-primary/50 focus:ring-2 focus:ring-primary/10 transition-all text-foreground"
                    />
                  )}
                </div>

                <button
                  type="submit"
                  disabled={googleProfileSaving}
                  className="w-full bg-gradient-to-r from-primary to-purple-glow text-white py-3.5 rounded-xl text-[0.9375rem] hover:shadow-lg hover:shadow-primary/25 transition-all flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer shadow-sm font-semibold mt-2"
                >
                  {googleProfileSaving ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" /> Saving profile…
                    </>
                  ) : (
                    <>
                      Continue <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </motion.form>
            ) : (
              <div key="standard-login">
                <h2
                  className="text-[1.75rem] text-foreground mb-1 text-center"
                  style={{ fontWeight: 700 }}
                >
                  {loginKind === "admin"
                    ? "Admin Sign In"
                    : loginKind === "customer"
                      ? "Welcome to GoGatherHub"
                      : "Vendor Sign In"}
                </h2>
                <p className="text-[0.875rem] text-muted-foreground mb-6 text-center mt-2">
                  {loginKind === "customer"
                    ? loginStep === "otp"
                      ? `Enter the code sent to your ${otpVia === "email" ? "email" : "mobile"}`
                      : "Sign in with your mobile number or email"
                    : "Sign in to manage your events & bookings"}
                </p>

                {/* Customer vs Vendor Tabs Switcher */}
                {loginKind !== "admin" && (
                  <div className="flex bg-secondary rounded-xl p-1 gap-1 mb-6">
                    <button
                      type="button"
                      onClick={() => {
                        setLoginStep("credentials");
                        setLoginOtp("");
                        navigate("/login/customer");
                      }}
                      className={`flex-1 py-2.5 rounded-lg text-xs sm:text-sm font-semibold transition-all duration-200 cursor-pointer ${loginKind === "customer"
                        ? "bg-primary text-primary-foreground shadow-sm font-bold"
                        : "text-muted-foreground hover:text-foreground"
                        }`}
                    >
                      Login as Customer
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setLoginStep("credentials");
                        setLoginOtp("");
                        navigate("/login/vendor");
                      }}
                      className={`flex-1 py-2.5 rounded-lg text-xs sm:text-sm font-semibold transition-all duration-200 cursor-pointer ${loginKind === "vendor"
                        ? "bg-primary text-primary-foreground shadow-sm font-bold"
                        : "text-muted-foreground hover:text-foreground"
                        }`}
                    >
                      Login as Vendor
                    </button>
                  </div>
                )}

                {/* Customer Login: OTP Verification Step */}
                {loginKind === "customer" && loginStep === "otp" ? (
                  <div className="space-y-5">
                    <div className="rounded-xl border border-border bg-card/60 px-4 py-3 text-[0.8125rem] text-muted-foreground">
                      <p style={{ fontWeight: 600 }} className="text-foreground mb-1">
                        OTP sent to
                      </p>
                      <p>
                        {otpVia === "email"
                          ? identifier || email
                          : `+91 ${(identifier || phone).replace(/\D/g, "")}`}
                      </p>
                    </div>
                    <div>
                      <label
                        className="text-[0.75rem] text-muted-foreground mb-2 block uppercase tracking-wider"
                        style={{ fontWeight: 600 }}
                      >
                        Enter 6-Digit OTP
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        maxLength={6}
                        value={loginOtp}
                        onChange={(e) => setLoginOtp(e.target.value.replace(/\D/g, ""))}
                        placeholder="••••••"
                        className="w-full px-4 py-3 bg-card border border-border rounded-xl outline-none focus:border-primary/50 focus:ring-2 focus:ring-primary/10 transition-all tracking-widest text-center text-[1.125rem] text-foreground font-mono"
                      />
                    </div>
                    <button
                      type="button"
                      disabled={verifyingOtp || loginOtp.trim().length !== 6}
                      onClick={() => void handleVerifyLoginOtp()}
                      className="w-full bg-gradient-to-r from-primary to-purple-glow text-white py-3.5 rounded-xl text-[0.9375rem] hover:shadow-lg hover:shadow-primary/25 transition-all flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer font-semibold shadow-sm"
                    >
                      {verifyingOtp ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" /> Verifying…
                        </>
                      ) : (
                        <>
                          Verify & sign in <ArrowRight className="w-4 h-4" />
                        </>
                      )}
                    </button>
                    <div className="flex flex-col sm:flex-row gap-2 sm:gap-3">
                      <button
                        type="button"
                        disabled={sendingOtp || !loginOtpResend.canResend}
                        onClick={() => void sendCustomerLoginOtp(undefined, true)}
                        className="flex-1 py-2.5 rounded-xl border border-border text-[0.8125rem] text-foreground hover:bg-secondary transition-colors disabled:opacity-50 cursor-pointer font-semibold"
                      >
                        {loginOtpResend.resendLabel(sendingOtp)}
                      </button>
                      <button
                        type="button"
                        disabled={sendingOtp || verifyingOtp}
                        onClick={() => {
                          setLoginStep("credentials");
                          setLoginOtp("");
                          loginOtpResend.resetCooldown();
                        }}
                        className="flex-1 py-2.5 rounded-xl border border-border text-[0.8125rem] text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors disabled:opacity-50 cursor-pointer font-semibold"
                      >
                        Change {otpVia === "email" ? "Email" : "Number"}
                      </button>
                    </div>
                  </div>
                ) : loginKind === "customer" && customerLoginMode === "password" ? (
                  /* Customer Login: Password Form */
                  <form onSubmit={handleCustomerPasswordLogin} className="space-y-4">
                    {/* Google Login Button */}
                    <GoogleAuthButton
                      mode="login"
                      role="customer"
                      onNeedsProfile={() => setGoogleProfileStep(true)}
                      onSuccess={({ needsProfile }) => {
                        if (needsProfile) {
                          setGoogleProfileStep(true);
                          return;
                        }
                        toast.success("Signed in with Google");
                        navigate(getRedirectDestination(), { replace: true });
                      }}
                    />

                    <div className="relative my-3">
                      <div className="absolute inset-0 flex items-center">
                        <div className="w-full border-t border-border" />
                      </div>
                      <div className="relative flex justify-center text-[0.72rem] uppercase">
                        <span className="bg-background px-3 text-muted-foreground font-bold tracking-wider">
                          OR
                        </span>
                      </div>
                    </div>

                    <div>
                      <label
                        className="text-[0.75rem] text-muted-foreground mb-2 block uppercase tracking-wider"
                        style={{ fontWeight: 600 }}
                      >
                        Mobile Number or Email
                      </label>
                      <div className="flex items-center h-12 px-3 bg-card border border-border rounded-xl focus-within:border-primary/50 focus-within:ring-2 focus-within:ring-primary/10 transition-all">
                        {isEmailInput(identifier || email) ? (
                          <div className="flex items-center pr-2 text-primary select-none">
                            <Mail className="w-4 h-4 text-primary" />
                          </div>
                        ) : (
                          <div className="flex items-center gap-1.5 pr-2 select-none">
                            <IndiaFlag />
                            <span className="text-foreground text-xs font-semibold">+91</span>
                          </div>
                        )}
                        <div className="h-5 w-[1px] bg-border mx-1.5" />
                        <input
                          type={isEmailInput(identifier || email) ? "email" : "text"}
                          required
                          value={identifier || email}
                          onChange={(e) => {
                            const val = e.target.value;
                            setIdentifier(val);
                            if (isEmailInput(val)) {
                              setEmail(val);
                              setPhone("");
                            } else {
                              setPhone(val);
                              setEmail("");
                            }
                          }}
                          placeholder="Enter mobile number or email"
                          className="flex-1 bg-transparent text-[0.875rem] text-foreground outline-none placeholder:text-muted-foreground/60"
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        className="text-[0.75rem] text-muted-foreground mb-2 block uppercase tracking-wider"
                        style={{ fontWeight: 600 }}
                      >
                        Password
                      </label>
                      <div className="relative">
                        <input
                          type={showPassword ? "text" : "password"}
                          required
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="Enter your password"
                          className="w-full px-4 py-3 bg-card border border-border rounded-xl text-[0.875rem] text-foreground outline-none focus:border-primary/50 focus:ring-2 focus:ring-primary/10 transition-all pr-11"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          className="absolute right-3.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                        >
                          {showPassword ? (
                            <EyeOff className="w-4 h-4" />
                          ) : (
                            <Eye className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                      <div className="flex justify-end mt-2">
                        <Link
                          to="/forgot-password/customer"
                          className="text-[0.8125rem] text-primary hover:underline font-medium"
                        >
                          Forgot password?
                        </Link>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={passwordLoading}
                      className="w-full bg-gradient-to-r from-primary to-purple-glow text-white py-3.5 rounded-xl text-[0.9375rem] hover:shadow-lg hover:shadow-primary/25 transition-all flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer font-semibold shadow-sm"
                    >
                      {passwordLoading ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" /> Signing in…
                        </>
                      ) : (
                        <>
                          Login with Password <ArrowRight className="w-4 h-4" />
                        </>
                      )}
                    </button>

                    <p className="text-center text-[0.8125rem] text-muted-foreground pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setCustomerLoginMode("otp");
                          setPassword("");
                        }}
                        className="text-primary hover:underline cursor-pointer font-semibold"
                      >
                        Login with OTP instead
                      </button>
                    </p>
                  </form>
                ) : loginKind === "customer" ? (
                  /* Customer Login: OTP Form (Default) */
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void sendCustomerLoginOtp();
                    }}
                    className="space-y-4"
                  >
                    {/* Google Login Button */}
                    <GoogleAuthButton
                      mode="login"
                      role="customer"
                      onNeedsProfile={() => setGoogleProfileStep(true)}
                      onSuccess={({ needsProfile }) => {
                        if (needsProfile) {
                          setGoogleProfileStep(true);
                          return;
                        }
                        toast.success("Signed in with Google");
                        navigate(getRedirectDestination(), { replace: true });
                      }}
                    />

                    <div className="relative my-3">
                      <div className="absolute inset-0 flex items-center">
                        <div className="w-full border-t border-border" />
                      </div>
                      <div className="relative flex justify-center text-[0.72rem] uppercase">
                        <span className="bg-background px-3 text-muted-foreground font-bold tracking-wider">
                          OR
                        </span>
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <label
                          className="text-[0.75rem] text-muted-foreground block uppercase tracking-wider"
                          style={{ fontWeight: 600 }}
                        >
                          {otpVia === "email" ? "Email Address" : "Mobile Number"}
                        </label>
                        <button
                          type="button"
                          onClick={() => setOtpVia(otpVia === "email" ? "phone" : "email")}
                          className="text-[0.75rem] text-primary hover:underline cursor-pointer font-medium"
                        >
                          {otpVia === "email" ? "Use mobile number" : "Use email address"}
                        </button>
                      </div>

                      {otpVia === "email" ? (
                        <input
                          type="email"
                          required
                          value={identifier || email}
                          onChange={(e) => {
                            setIdentifier(e.target.value);
                            setEmail(e.target.value);
                          }}
                          placeholder="you@example.com"
                          className="w-full px-4 py-3 bg-card border border-border rounded-xl text-[0.875rem] text-foreground outline-none focus:border-primary/50 focus:ring-2 focus:ring-primary/10 transition-all placeholder:text-muted-foreground/60"
                        />
                      ) : (
                        <div className="flex items-center h-12 px-3 bg-card border border-border rounded-xl focus-within:border-primary/50 focus-within:ring-2 focus-within:ring-primary/10 transition-all">
                          <div className="flex items-center gap-1.5 pr-2 select-none">
                            <IndiaFlag />
                            <span className="text-foreground text-xs font-semibold">+91</span>
                          </div>
                          <div className="h-5 w-[1px] bg-border mx-1.5" />
                          <input
                            type="tel"
                            required
                            value={identifier || phone}
                            onChange={(e) => {
                              const clean = e.target.value.replace(/\D/g, "").slice(0, 10);
                              setIdentifier(clean);
                              setPhone(clean);
                            }}
                            placeholder="Enter 10-digit mobile number"
                            className="flex-1 bg-transparent text-[0.875rem] text-foreground outline-none placeholder:text-muted-foreground/60"
                          />
                        </div>
                      )}
                    </div>

                    <button
                      type="submit"
                      disabled={sendingOtp}
                      className="w-full bg-gradient-to-r from-primary to-purple-glow text-white py-3.5 rounded-xl text-[0.9375rem] hover:shadow-lg hover:shadow-primary/25 transition-all flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer font-semibold shadow-sm"
                    >
                      {sendingOtp ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" /> Sending OTP…
                        </>
                      ) : (
                        <>
                          Send OTP <ArrowRight className="w-4 h-4" />
                        </>
                      )}
                    </button>

                    <p className="text-center text-[0.8125rem] text-muted-foreground pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setCustomerLoginMode("password");
                          setLoginStep("credentials");
                        }}
                        className="text-primary hover:underline cursor-pointer font-semibold"
                      >
                        Login with password instead
                      </button>
                    </p>
                  </form>
                ) : (
                  /* Vendor or Admin Login Form */
                  <form onSubmit={handleVendorOrAdminLogin} className="space-y-4">
                    <div>
                      <label
                        className="text-[0.75rem] text-muted-foreground mb-2 block uppercase tracking-wider"
                        style={{ fontWeight: 600 }}
                      >
                        Email or Phone
                      </label>
                      <input
                        type="text"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="w-full px-4 py-3 bg-card border border-border rounded-xl text-[0.875rem] text-foreground outline-none focus:border-primary/50 focus:ring-2 focus:ring-primary/10 transition-all placeholder:text-muted-foreground/60"
                      />
                    </div>

                    <div>
                      <label
                        className="text-[0.75rem] text-muted-foreground mb-2 block uppercase tracking-wider"
                        style={{ fontWeight: 600 }}
                      >
                        Password
                      </label>
                      <div className="relative">
                        <input
                          type={showPassword ? "text" : "password"}
                          required
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="Enter your password"
                          className="w-full px-4 py-3 bg-card border border-border rounded-xl text-[0.875rem] text-foreground outline-none focus:border-primary/50 focus:ring-2 focus:ring-primary/10 transition-all pr-11 placeholder:text-muted-foreground/60"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          className="absolute right-3.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                        >
                          {showPassword ? (
                            <EyeOff className="w-4 h-4" />
                          ) : (
                            <Eye className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                      {loginKind === "vendor" && (
                        <div className="flex justify-end mt-2">
                          <Link
                            to="/forgot-password/vendor"
                            className="text-[0.8125rem] text-primary hover:underline font-medium"
                          >
                            Forgot password?
                          </Link>
                        </div>
                      )}
                    </div>

                    <button
                      type="submit"
                      disabled={passwordLoading}
                      className="w-full bg-gradient-to-r from-primary to-purple-glow text-white py-3.5 rounded-xl text-[0.9375rem] hover:shadow-lg hover:shadow-primary/25 transition-all flex items-center justify-center gap-2 font-semibold shadow-sm cursor-pointer disabled:opacity-60"
                    >
                      {passwordLoading ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" /> Signing in…
                        </>
                      ) : (
                        <>
                          Sign In <ArrowRight className="w-4 h-4" />
                        </>
                      )}
                    </button>
                  </form>
                )}

                <p className="text-center text-[0.8125rem] text-muted-foreground mt-6">
                  Don't have an account?{" "}
                  <Link
                    to={loginKind === "customer" ? "/register/customer" : "/register/vendor"}
                    className="text-primary hover:underline font-semibold"
                  >
                    Create one
                  </Link>
                </p>
              </div>
            )}
          </AnimatePresence>
        </motion.div>
      </div>
    </div>
  );
}

export default LoginPage;
