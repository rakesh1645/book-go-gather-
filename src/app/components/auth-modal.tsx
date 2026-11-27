import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { toast } from "sonner";
import { X, Eye, EyeOff, ArrowRight, Loader2, ChevronDown } from "lucide-react";
import API from "../../api/api";
import logo from "../../assests/book-ggh-logo.png";
import { useOtpResendCooldown } from "../utils/useOtpResendCooldown";
import {
  getGoogleClientId,
  loadGoogleIdentityScript,
  requestGoogleAccessToken,
} from "../utils/googleAuth";

function GoogleIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
    </svg>
  );
}

function IndiaFlag({ className }: { className?: string }) {
  return (
    <span className={`inline-flex overflow-hidden rounded-[2px] ${className ?? ""}`} aria-hidden="true">
      <svg width="20" height="14" viewBox="0 0 20 14">
        <rect width="20" height="14" fill="#FF9933" />
        <rect y="4.67" width="20" height="4.66" fill="#fff" />
        <rect y="9.33" width="20" height="4.67" fill="#138808" />
        <circle cx="10" cy="7" r="1.6" fill="#000080" />
      </svg>
    </span>
  );
}

const inputClass =
  "w-full px-4 py-3 bg-white border border-[#E5E7EB] rounded-xl text-[0.875rem] text-[#111827] outline-none focus:border-primary/50 focus:ring-2 focus:ring-primary/10 transition-all placeholder:text-[#9CA3AF]";
const primaryBtnClass =
  "w-full flex items-center justify-center gap-2 py-3.5 rounded-xl bg-[#6C3CE7] text-white text-[0.9375rem] hover:bg-[#5b32c9] transition-all disabled:opacity-60 shadow-sm";

type AuthView = "login" | "register";

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  /** Called after successful customer login/register */
  onSuccess: () => void;
  /** Initial view */
  defaultView?: AuthView;
}

export function AuthModal({ open, onClose, onSuccess, defaultView = "login" }: AuthModalProps) {
  const [view, setView] = useState<AuthView>(defaultView);
  const [regStep, setRegStep] = useState<"form" | "otp">("form");
  const [regOtp, setRegOtp] = useState("");
  const [regOtpSending, setRegOtpSending] = useState(false);
  const [regOtpVerifying, setRegOtpVerifying] = useState(false);

  // Login state
  const [loginPhone, setLoginPhone] = useState("");
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [showLoginPwd, setShowLoginPwd] = useState(false);
  const [loginLoading, setLoginLoading] = useState(false);
  const [customerLoginMode, setCustomerLoginMode] = useState<"otp" | "password">("otp");
  const [otpVia, setOtpVia] = useState<"phone" | "email">("phone");
  const [loginStep, setLoginStep] = useState<"credentials" | "otp">("credentials");
  const [loginOtp, setLoginOtp] = useState("");
  const [loginOtpChannel, setLoginOtpChannel] = useState<"whatsapp" | "email">("whatsapp");
  const [loginOtpVerifying, setLoginOtpVerifying] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [googleProfileStep, setGoogleProfileStep] = useState(false);
  const [googlePhone, setGooglePhone] = useState("");
  const [googleCity, setGoogleCity] = useState("");
  const [googleProfileSaving, setGoogleProfileSaving] = useState(false);

  // Register state
  const [regName, setRegName] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPhone, setRegPhone] = useState("");
  const [regCity, setRegCity] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [regConfirm, setRegConfirm] = useState("");
  const [showRegPwd, setShowRegPwd] = useState(false);
  const [showRegConfirm, setShowRegConfirm] = useState(false);
  const [regOtpChannel, setRegOtpChannel] = useState<"whatsapp" | "email">("whatsapp");
  const [cities, setCities] = useState<string[]>([]);
  const loginOtpResend = useOtpResendCooldown();
  const regOtpResend = useOtpResendCooldown();
  const googleEnabled = Boolean(getGoogleClientId());

  // Reset forms when modal opens
  useEffect(() => {
    if (open) {
      setView(defaultView);
      setRegStep("form");
      setRegOtp("");
      setRegOtpSending(false);
      setRegOtpVerifying(false);
      setLoginPhone(""); setLoginEmail(""); setLoginPassword(""); setShowLoginPwd(false);
      setCustomerLoginMode("otp");
      setOtpVia("phone");
      setLoginStep("credentials"); setLoginOtp(""); setLoginOtpChannel("whatsapp");
      setGoogleLoading(false);
      setGoogleProfileStep(false);
      setGooglePhone("");
      setGoogleCity("");
      setGoogleProfileSaving(false);
      setRegName(""); setRegEmail(""); setRegPhone(""); setRegPassword("");
      setRegConfirm(""); setShowRegPwd(false); setShowRegConfirm(false);
      setRegOtpChannel("whatsapp");
      loginOtpResend.resetCooldown();
      regOtpResend.resetCooldown();
      if (getGoogleClientId()) {
        void loadGoogleIdentityScript().catch(() => {});
      }
    }
  }, [open, defaultView]);

  // Fetch cities for register / Google profile complete
  useEffect(() => {
    if ((!googleProfileStep && view !== "register") || cities.length > 0) return;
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
        setCities(names);
        if (names.length > 0) {
          if (!regCity) setRegCity(names[0]);
          setGoogleCity((prev) => prev || names[0]);
        }
      } catch {
        setCities([]);
      }
    })();
  }, [view, googleProfileStep]);

  // Close on Escape key
  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    if (open) document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [open, onClose]);

  useEffect(() => {
    if (googleProfileStep) return;
    if (view === "login") {
      setLoginStep("credentials");
      setLoginOtp("");
      setCustomerLoginMode("otp");
      setOtpVia("phone");
    }
    if (view === "register") {
      setRegStep("form");
      setRegOtp("");
    }
  }, [view, googleProfileStep]);

  const sendCustomerLoginOtp = async (preferChannel?: "email", isResend = false) => {
    if (isResend && !loginOtpResend.canResend) return;
    setLoginLoading(true);
    try {
      const payload =
        otpVia === "email"
          ? { email: loginEmail, preferChannel: "email" as const }
          : { phone: loginPhone, ...(preferChannel ? { preferChannel } : {}) };
      const res = await API.post("/customer-login/send-otp", payload);
      const channel = (res.data?.channel as "whatsapp" | "email") || "whatsapp";
      setLoginOtpChannel(channel);
      setLoginOtp("");
      setLoginStep("otp");
      loginOtpResend.startCooldown();
      toast.success(res.data?.message || "Verification code sent");
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      toast.error(msg || "Could not send verification code.");
    } finally {
      setLoginLoading(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (customerLoginMode === "otp") {
      await sendCustomerLoginOtp();
    }
  };

  const handlePasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginLoading(true);
    try {
      const res = await API.post("/customer-login", {
        email: loginEmail,
        password: loginPassword,
      });
      const { token, user } = res.data;
      if (user?.role !== "customer") {
        toast.error("Please use a customer account to book.");
        return;
      }
      saveSession(token, user);
      toast.success("Logged in successfully!");
      onClose();
      onSuccess();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      toast.error(msg || "Login failed. Check your credentials.");
    } finally {
      setLoginLoading(false);
    }
  };

  const handleVerifyLoginOtp = async () => {
    if (loginOtpVerifying || loginOtp.trim().length !== 6) return;
    setLoginOtpVerifying(true);
    try {
      const res = await API.post("/customer-login/verify", {
        ...(otpVia === "email" ? { email: loginEmail } : { phone: loginPhone }),
        otp: loginOtp.trim(),
      });
      const { token, user } = res.data;
      if (user?.role !== "customer") {
        toast.error("Please use a customer account to book.");
        return;
      }
      saveSession(token, user);
      toast.success("Logged in successfully!");
      onClose();
      onSuccess();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      toast.error(msg || "Verification failed. Please try again.");
    } finally {
      setLoginOtpVerifying(false);
    }
  };

  const saveSession = (token: string, user: object) => {
    localStorage.setItem("token", token);
    localStorage.setItem("user", JSON.stringify(user));
  };

  const finishAuthSuccess = () => {
    onClose();
    onSuccess();
  };

  const handleGoogleAuth = async () => {
    if (googleLoading) return;
    if (!googleEnabled) {
      toast.error("Google login is not configured yet. Add VITE_GOOGLE_CLIENT_ID.");
      return;
    }
    setGoogleLoading(true);
    try {
      const accessToken = await requestGoogleAccessToken();
      const res = await API.post("/customer-google-auth", { accessToken });
      const { token, user, needsProfile } = res.data || {};
      if (!token || !user) {
        toast.error("Google sign-in failed. Please try again.");
        return;
      }
      if (user?.role && user.role !== "customer") {
        toast.error("Please use a customer account to book.");
        return;
      }
      saveSession(token, user);
      if (needsProfile) {
        setGooglePhone("");
        setGoogleCity(cities[0] || "");
        setGoogleProfileStep(true);
        toast.success("Signed in with Google — complete your profile");
        return;
      }
      toast.success("Signed in with Google");
      finishAuthSuccess();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } }; message?: string })
          ?.response?.data?.message ||
        (err as { message?: string })?.message;
      if (msg && /cancel|popup|closed/i.test(msg)) {
        toast.message("Google sign-in cancelled");
      } else {
        toast.error(msg || "Google sign-in failed");
      }
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleGoogleCompleteProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (googleProfileSaving) return;
    setGoogleProfileSaving(true);
    try {
      const res = await API.post("/customer-google-complete-profile", {
        phone: googlePhone,
        city: googleCity,
      });
      const { token, user } = res.data || {};
      if (!token || !user) {
        toast.error("Could not save profile");
        return;
      }
      saveSession(token, user);
      setGoogleProfileStep(false);
      toast.success("Profile saved");
      finishAuthSuccess();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      toast.error(msg || "Could not save profile");
    } finally {
      setGoogleProfileSaving(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (regPassword !== regConfirm) {
      toast.error("Passwords do not match.");
      return;
    }
    if (regOtpSending) return;
    setRegOtpSending(true);
    try {
      const res = await API.post("/customer-register/send-otp", {
        name: regName,
        email: regEmail,
        phone: regPhone,
        city: regCity,
        password: regPassword,
        confirmPassword: regConfirm,
      });
      const channel = (res.data?.channel as "whatsapp" | "email") || "whatsapp";
      setRegOtpChannel(channel);
      toast.success(res.data?.message || "Verification code sent");
      setRegOtp("");
      setRegStep("otp");
      regOtpResend.startCooldown();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      toast.error(msg || "Could not send verification code. Please try again.");
    } finally {
      setRegOtpSending(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (regOtpVerifying) return;
    setRegOtpVerifying(true);
    try {
      const res = await API.post("/customer-register/verify", {
        email: regEmail,
        otp: regOtp.trim(),
      });
      const { token, user } = res.data;
      saveSession(token, user);
      toast.success("Account created! Welcome aboard!");
      onClose();
      onSuccess();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      toast.error(msg || "Verification failed. Please try again.");
    } finally {
      setRegOtpVerifying(false);
    }
  };

  const handleResendOtp = async (preferChannel?: "email") => {
    if (regOtpSending || !regOtpResend.canResend) return;
    setRegOtpSending(true);
    try {
      const res = await API.post("/customer-register/send-otp", {
        name: regName,
        email: regEmail,
        phone: regPhone,
        city: regCity,
        password: regPassword,
        confirmPassword: regConfirm,
        ...(preferChannel ? { preferChannel } : {}),
      });
      const channel = (res.data?.channel as "whatsapp" | "email") || "whatsapp";
      setRegOtpChannel(channel);
      toast.success(res.data?.message || "A new code was sent");
      setRegOtp("");
      regOtpResend.startCooldown();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      toast.error(msg || "Could not resend code.");
    } finally {
      setRegOtpSending(false);
    }
  };

  const OrDivider = () => (
    <div className="relative my-1">
      <div className="absolute inset-0 flex items-center">
        <div className="w-full border-t border-[#E5E7EB]" />
      </div>
      <div className="relative flex justify-center">
        <span className="bg-white px-3 text-[0.6875rem] text-[#9CA3AF] tracking-wide" style={{ fontWeight: 500 }}>
          OR
        </span>
      </div>
    </div>
  );

  const GoogleButton = () => (
    <button
      type="button"
      onClick={() => void handleGoogleAuth()}
      disabled={googleLoading}
      className="w-full flex items-center justify-center gap-2.5 py-3 rounded-xl border border-[#E5E7EB] bg-white text-[0.875rem] text-[#111827] hover:bg-[#F9FAFB] transition-colors disabled:opacity-60"
      style={{ fontWeight: 500 }}
    >
      {googleLoading ? (
        <>
          <Loader2 className="w-4 h-4 animate-spin" /> Connecting…
        </>
      ) : (
        <>
          <GoogleIcon className="w-5 h-5" />
          Continue with Google
        </>
      )}
    </button>
  );

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 overflow-y-auto overscroll-contain">
          <div className="min-h-full flex items-center justify-center p-4 sm:p-6">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 bg-black/55 backdrop-blur-[2px]"
            onClick={onClose}
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.25, ease: "easeOut" }}
            className="relative w-full max-w-[520px] bg-white rounded-[20px] shadow-[0_20px_60px_rgba(17,24,39,0.18)] overflow-hidden my-2"
          >
            <button
              onClick={onClose}
              className="absolute top-4 right-4 z-10 w-8 h-8 rounded-full flex items-center justify-center text-[#9CA3AF] hover:bg-[#F3F4F6] hover:text-[#111827] transition-colors"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="px-8 pt-8 pb-3">
              <div className="flex justify-center mb-4">
                <img src={logo} alt="Go Gather Hub" loading="lazy" className="h-9 object-contain" />
              </div>

              <AnimatePresence mode="wait">
                {googleProfileStep ? (
                  <motion.form
                    key="google-profile"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.2 }}
                    onSubmit={handleGoogleCompleteProfile}
                    className="space-y-4"
                  >
                    <div className="text-center mb-1">
                      <h2 className="text-[1.5rem] text-[#111827] tracking-tight" style={{ fontWeight: 700 }}>
                        Complete your profile
                      </h2>
                      <p className="text-[0.875rem] text-[#6B7280] mt-1">
                        Add phone and city to finish Google sign-up
                      </p>
                    </div>
                    <div>
                      <label className="text-[0.875rem] text-[#111827] mb-2 block" style={{ fontWeight: 600 }}>
                        Mobile Number
                      </label>
                      <div className="flex items-stretch rounded-xl border border-[#E5E7EB] bg-white focus-within:border-primary/50 focus-within:ring-2 focus-within:ring-primary/10 overflow-hidden">
                        <button
                          type="button"
                          className="flex items-center gap-1.5 px-3 border-r border-[#E5E7EB] bg-[#FAFAFA] text-[0.875rem] text-[#111827] shrink-0"
                          style={{ fontWeight: 500 }}
                          tabIndex={-1}
                        >
                          <IndiaFlag />
                          <ChevronDown className="w-3.5 h-3.5 text-[#9CA3AF]" />
                          <span className="pl-0.5">+91</span>
                        </button>
                        <input
                          type="tel"
                          required
                          value={googlePhone}
                          onChange={(e) => setGooglePhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
                          placeholder="Enter your mobile number"
                          className="flex-1 px-3 py-3 text-[0.875rem] outline-none bg-transparent placeholder:text-[#9CA3AF]"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="text-[0.875rem] text-[#111827] mb-2 block" style={{ fontWeight: 600 }}>
                        City
                      </label>
                      {cities.length > 0 ? (
                        <select
                          required
                          value={googleCity}
                          onChange={(e) => setGoogleCity(e.target.value)}
                          className={inputClass}
                        >
                          {cities.map((c) => (
                            <option key={c} value={c}>{c}</option>
                          ))}
                        </select>
                      ) : (
                        <input
                          type="text"
                          required
                          value={googleCity}
                          onChange={(e) => setGoogleCity(e.target.value)}
                          placeholder="Your city"
                          className={inputClass}
                        />
                      )}
                    </div>
                    <button type="submit" disabled={googleProfileSaving} className={primaryBtnClass} style={{ fontWeight: 600 }}>
                      {googleProfileSaving ? (
                        <><Loader2 className="w-4 h-4 animate-spin" /> Saving…</>
                      ) : (
                        <>Continue <ArrowRight className="w-4 h-4" /></>
                      )}
                    </button>
                  </motion.form>
                ) : null}

                {!googleProfileStep && view === "login" && (
                  <motion.div
                    key="login"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.2 }}
                    className="space-y-4"
                  >
                    <div className="text-center mb-1">
                      <h2 className="text-[1.5rem] text-[#111827] tracking-tight" style={{ fontWeight: 700 }}>
                        {loginStep === "otp" ? "Verify OTP" : "Welcome Back"}
                      </h2>
                      <p className="text-[0.875rem] text-[#6B7280] mt-1">
                        {loginStep === "otp"
                          ? loginOtpChannel === "whatsapp"
                            ? "Enter the code sent to your WhatsApp"
                            : "Enter the code sent to your email"
                          : customerLoginMode === "password"
                            ? "Sign in with your password"
                            : "Login to continue to your account"}
                      </p>
                    </div>

                    {loginStep === "otp" ? (
                      <div className="space-y-4 pt-1">
                        <div className="rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-4 py-3 text-[0.8125rem] text-[#6B7280]">
                          <p className="text-[#111827] mb-0.5" style={{ fontWeight: 600 }}>OTP sent to</p>
                          <p>{otpVia === "email" ? loginEmail : loginPhone}</p>
                        </div>
                        <div>
                          <label className="text-[0.875rem] text-[#111827] mb-2 block" style={{ fontWeight: 600 }}>
                            Enter OTP
                          </label>
                          <input
                            type="text"
                            inputMode="numeric"
                            autoComplete="one-time-code"
                            maxLength={6}
                            value={loginOtp}
                            onChange={(e) => setLoginOtp(e.target.value.replace(/\D/g, ""))}
                            placeholder="6-digit code"
                            className={inputClass + " tracking-widest text-center text-[1.05rem]"}
                          />
                        </div>
                        <button
                          type="button"
                          disabled={loginOtpVerifying || loginOtp.trim().length !== 6}
                          onClick={() => void handleVerifyLoginOtp()}
                          className={primaryBtnClass}
                          style={{ fontWeight: 600 }}
                        >
                          {loginOtpVerifying ? (
                            <><Loader2 className="w-4 h-4 animate-spin" /> Verifying…</>
                          ) : (
                            <>Verify & login <ArrowRight className="w-4 h-4" /></>
                          )}
                        </button>
                        <div className="flex flex-col gap-2">
                          <button
                            type="button"
                            disabled={loginLoading || !loginOtpResend.canResend}
                            onClick={() => void sendCustomerLoginOtp(undefined, true)}
                            className="w-full py-2.5 rounded-xl border border-[#E5E7EB] text-[0.8125rem] text-[#374151] hover:bg-[#F9FAFB] disabled:opacity-50"
                            style={{ fontWeight: 500 }}
                          >
                            {loginOtpResend.resendLabel(loginLoading)}
                          </button>
                          {otpVia === "phone" && loginOtpChannel === "whatsapp" && (
                            <button
                              type="button"
                              disabled={loginLoading}
                              onClick={() => void sendCustomerLoginOtp("email")}
                              className="w-full py-2.5 rounded-xl border border-[#E5E7EB] text-[0.8125rem] text-[#6B7280] hover:bg-[#F9FAFB] disabled:opacity-50"
                              style={{ fontWeight: 500 }}
                            >
                              Send to email
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={loginLoading || loginOtpVerifying}
                            onClick={() => {
                              setLoginStep("credentials");
                              setLoginOtp("");
                              loginOtpResend.resetCooldown();
                            }}
                            className="w-full py-2.5 text-[0.8125rem] text-[#6B7280] hover:text-[#111827]"
                            style={{ fontWeight: 500 }}
                          >
                            Back
                          </button>
                        </div>
                      </div>
                    ) : customerLoginMode === "password" ? (
                      <form onSubmit={handlePasswordLogin} className="space-y-4 pt-1">
                        <GoogleButton />
                        <OrDivider />
                        <div>
                          <label className="text-[0.875rem] text-[#111827] mb-2 block" style={{ fontWeight: 600 }}>
                            Email or Phone
                          </label>
                          <input
                            type="text"
                            required
                            value={loginEmail}
                            onChange={(e) => setLoginEmail(e.target.value)}
                            placeholder="you@example.com or 9999999999"
                            className={inputClass}
                          />
                        </div>
                        <div>
                          <label className="text-[0.875rem] text-[#111827] mb-2 block" style={{ fontWeight: 600 }}>
                            Password
                          </label>
                          <div className="relative">
                            <input
                              type={showLoginPwd ? "text" : "password"}
                              required
                              value={loginPassword}
                              onChange={(e) => setLoginPassword(e.target.value)}
                              placeholder="Enter your password"
                              className={inputClass + " pr-11"}
                            />
                            <button
                              type="button"
                              onClick={() => setShowLoginPwd(!showLoginPwd)}
                              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#9CA3AF] hover:text-[#111827]"
                            >
                              {showLoginPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                            </button>
                          </div>
                        </div>
                        <button type="submit" disabled={loginLoading} className={primaryBtnClass} style={{ fontWeight: 600 }}>
                          {loginLoading ? (
                            <><Loader2 className="w-4 h-4 animate-spin" /> Signing in…</>
                          ) : (
                            <>Sign In <ArrowRight className="w-4 h-4" /></>
                          )}
                        </button>
                        <p className="text-center pt-0.5">
                          <button
                            type="button"
                            onClick={() => {
                              setCustomerLoginMode("otp");
                              setLoginPassword("");
                              setOtpVia("phone");
                            }}
                            className="text-[0.875rem] text-[#6C3CE7] hover:opacity-80"
                            style={{ fontWeight: 500 }}
                          >
                            Login with OTP
                          </button>
                        </p>
                      </form>
                    ) : (
                      <form
                        onSubmit={(e) => {
                          if (otpVia === "email") {
                            void handleLogin(e);
                            return;
                          }
                          setOtpVia("phone");
                          void handleLogin(e);
                        }}
                        className="space-y-4 pt-1"
                      >
                        <GoogleButton />
                        <OrDivider />
                        <div>
                          <label className="text-[0.875rem] text-[#111827] mb-2 block" style={{ fontWeight: 600 }}>
                            {otpVia === "email" ? "Email" : "Mobile Number"}
                          </label>
                          {otpVia === "email" ? (
                            <input
                              type="email"
                              required
                              value={loginEmail}
                              onChange={(e) => setLoginEmail(e.target.value)}
                              placeholder="you@example.com"
                              className={inputClass}
                            />
                          ) : (
                            <div className="flex items-stretch rounded-xl border border-[#E5E7EB] bg-white focus-within:border-primary/50 focus-within:ring-2 focus-within:ring-primary/10 overflow-hidden">
                              <button
                                type="button"
                                className="flex items-center gap-1.5 px-3 border-r border-[#E5E7EB] bg-[#FAFAFA] text-[0.875rem] text-[#111827] shrink-0"
                                style={{ fontWeight: 500 }}
                                tabIndex={-1}
                              >
                                <IndiaFlag />
                                <ChevronDown className="w-3.5 h-3.5 text-[#9CA3AF]" />
                                <span className="pl-0.5">+91</span>
                              </button>
                              <input
                                type="tel"
                                required
                                value={loginPhone}
                                onChange={(e) => setLoginPhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
                                placeholder="Enter your mobile number"
                                className="flex-1 px-3 py-3 text-[0.875rem] outline-none bg-transparent placeholder:text-[#9CA3AF]"
                              />
                            </div>
                          )}
                          <button
                            type="button"
                            onClick={() => setOtpVia(otpVia === "email" ? "phone" : "email")}
                            className="mt-2 text-[0.75rem] text-[#6B7280] hover:text-[#6C3CE7]"
                          >
                            {otpVia === "email" ? "Use mobile instead" : "Use email instead"}
                          </button>
                        </div>
                        <button type="submit" disabled={loginLoading} className={primaryBtnClass} style={{ fontWeight: 600 }}>
                          {loginLoading ? (
                            <><Loader2 className="w-4 h-4 animate-spin" /> Sending OTP…</>
                          ) : (
                            <>Send OTP <ArrowRight className="w-4 h-4" /></>
                          )}
                        </button>
                        <p className="text-center pt-0.5">
                          <button
                            type="button"
                            onClick={() => setCustomerLoginMode("password")}
                            className="text-[0.875rem] text-[#6C3CE7] hover:opacity-80"
                            style={{ fontWeight: 500 }}
                          >
                            Login with Password
                          </button>
                        </p>
                      </form>
                    )}
                  </motion.div>
                )}

                {!googleProfileStep && view === "register" && (
                  <motion.form
                    key="register"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.2 }}
                    onSubmit={handleRegister}
                    className="space-y-3"
                  >
                    <div className="text-center mb-0.5">
                      <h2 className="text-[1.375rem] text-[#111827] tracking-tight" style={{ fontWeight: 700 }}>
                        {regStep === "otp" ? "Verify OTP" : "Create Account"}
                      </h2>
                      <p className="text-[0.875rem] text-[#6B7280] mt-1">
                        {regStep === "otp"
                          ? regOtpChannel === "whatsapp"
                            ? "Enter the code sent to your WhatsApp"
                            : "Enter the code sent to your email"
                          : "Join Go Gather Hub to book experiences"}
                      </p>
                    </div>

                    {regStep === "otp" ? (
                      <div className="space-y-4 pt-1">
                        <div className="rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-4 py-3 text-[0.8125rem] text-[#6B7280]">
                          <p className="text-[#111827] mb-0.5" style={{ fontWeight: 600 }}>{regName || "Customer"}</p>
                          <p className="break-all">{regEmail}</p>
                        </div>
                        <div>
                          <label className="text-[0.875rem] text-[#111827] mb-2 block" style={{ fontWeight: 600 }}>Enter OTP</label>
                          <input
                            type="text"
                            inputMode="numeric"
                            autoComplete="one-time-code"
                            maxLength={6}
                            value={regOtp}
                            onChange={(e) => setRegOtp(e.target.value.replace(/\D/g, ""))}
                            placeholder="6-digit code"
                            className={inputClass + " tracking-widest text-center text-[1.05rem]"}
                          />
                        </div>
                        <button
                          type="button"
                          disabled={regOtpVerifying || regOtp.trim().length !== 6}
                          onClick={() => void handleVerifyOtp()}
                          className={primaryBtnClass}
                          style={{ fontWeight: 600 }}
                        >
                          {regOtpVerifying ? (
                            <><Loader2 className="w-4 h-4 animate-spin" /> Verifying…</>
                          ) : (
                            <>Verify & create account <ArrowRight className="w-4 h-4" /></>
                          )}
                        </button>
                        <div className="flex flex-col gap-2">
                          <button
                            type="button"
                            disabled={regOtpSending || !regOtpResend.canResend}
                            onClick={() => void handleResendOtp()}
                            className="w-full py-2.5 rounded-xl border border-[#E5E7EB] text-[0.8125rem] text-[#374151] hover:bg-[#F9FAFB] disabled:opacity-50"
                            style={{ fontWeight: 500 }}
                          >
                            {regOtpResend.resendLabel(regOtpSending)}
                          </button>
                          {regOtpChannel === "whatsapp" && (
                            <button
                              type="button"
                              disabled={regOtpSending}
                              onClick={() => void handleResendOtp("email")}
                              className="w-full py-2.5 rounded-xl border border-[#E5E7EB] text-[0.8125rem] text-[#6B7280] hover:bg-[#F9FAFB] disabled:opacity-50"
                              style={{ fontWeight: 500 }}
                            >
                              Send to email
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={regOtpSending || regOtpVerifying}
                            onClick={() => {
                              setRegStep("form");
                              setRegOtp("");
                              regOtpResend.resetCooldown();
                            }}
                            className="w-full py-2.5 text-[0.8125rem] text-[#6B7280] hover:text-[#111827]"
                            style={{ fontWeight: 500 }}
                          >
                            Edit details
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <GoogleButton />
                        <OrDivider />
                        <div>
                          <label className="text-[0.875rem] text-[#111827] mb-2 block" style={{ fontWeight: 600 }}>Full Name</label>
                          <input type="text" required value={regName} onChange={(e) => setRegName(e.target.value)} placeholder="Your full name" className={inputClass} />
                        </div>
                        <div>
                          <label className="text-[0.875rem] text-[#111827] mb-2 block" style={{ fontWeight: 600 }}>Email</label>
                          <input type="email" required value={regEmail} onChange={(e) => setRegEmail(e.target.value)} placeholder="you@example.com" className={inputClass} />
                        </div>
                        <div>
                          <label className="text-[0.875rem] text-[#111827] mb-2 block" style={{ fontWeight: 600 }}>Mobile Number</label>
                          <div className="flex items-stretch rounded-xl border border-[#E5E7EB] bg-white focus-within:border-primary/50 focus-within:ring-2 focus-within:ring-primary/10 overflow-hidden">
                            <button type="button" className="flex items-center gap-1.5 px-3 border-r border-[#E5E7EB] bg-[#FAFAFA] text-[0.875rem] text-[#111827] shrink-0" style={{ fontWeight: 500 }} tabIndex={-1}>
                              <IndiaFlag />
                              <ChevronDown className="w-3.5 h-3.5 text-[#9CA3AF]" />
                              <span className="pl-0.5">+91</span>
                            </button>
                            <input
                              type="tel"
                              required
                              value={regPhone}
                              onChange={(e) => setRegPhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
                              placeholder="Enter your mobile number"
                              className="flex-1 px-3 py-3 text-[0.875rem] outline-none bg-transparent placeholder:text-[#9CA3AF]"
                            />
                          </div>
                        </div>
                        {cities.length > 0 && (
                          <div>
                            <label className="text-[0.875rem] text-[#111827] mb-2 block" style={{ fontWeight: 600 }}>City</label>
                            <select value={regCity} onChange={(e) => setRegCity(e.target.value)} className={inputClass}>
                              {cities.map((c) => (
                                <option key={c} value={c}>{c}</option>
                              ))}
                            </select>
                          </div>
                        )}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="text-[0.875rem] text-[#111827] mb-2 block" style={{ fontWeight: 600 }}>Password</label>
                            <div className="relative">
                              <input type={showRegPwd ? "text" : "password"} required value={regPassword} onChange={(e) => setRegPassword(e.target.value)} placeholder="Min 6 characters" className={inputClass + " pr-11"} />
                              <button type="button" onClick={() => setShowRegPwd(!showRegPwd)} className="absolute right-3 top-1/2 -translate-y-1/2 text-[#9CA3AF] hover:text-[#111827]">
                                {showRegPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                              </button>
                            </div>
                          </div>
                          <div>
                            <label className="text-[0.875rem] text-[#111827] mb-2 block" style={{ fontWeight: 600 }}>Confirm Password</label>
                            <div className="relative">
                              <input type={showRegConfirm ? "text" : "password"} required value={regConfirm} onChange={(e) => setRegConfirm(e.target.value)} placeholder="Re-enter password" className={inputClass + " pr-11"} />
                              <button type="button" onClick={() => setShowRegConfirm(!showRegConfirm)} className="absolute right-3 top-1/2 -translate-y-1/2 text-[#9CA3AF] hover:text-[#111827]">
                                {showRegConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                              </button>
                            </div>
                          </div>
                        </div>
                        <button type="submit" disabled={regOtpSending} className={primaryBtnClass} style={{ fontWeight: 600 }}>
                          {regOtpSending ? (
                            <><Loader2 className="w-4 h-4 animate-spin" /> Sending code…</>
                          ) : (
                            <>Create Account <ArrowRight className="w-4 h-4" /></>
                          )}
                        </button>
                      </>
                    )}
                  </motion.form>
                )}
              </AnimatePresence>
            </div>

            {!googleProfileStep && ((view === "login" && loginStep !== "otp") || (view === "register" && regStep !== "otp")) && (
              <div className="bg-[#F5F3FF] px-8 py-3.5 text-center border-t border-[#EDE9FE]">
                {view === "login" ? (
                  <p className="text-[0.8125rem] text-[#6B7280]">
                    New to Go Gather Hub?{" "}
                    <button type="button" onClick={() => setView("register")} className="text-[#6C3CE7] hover:opacity-80" style={{ fontWeight: 700 }}>
                      Create an Account
                    </button>
                  </p>
                ) : (
                  <p className="text-[0.8125rem] text-[#6B7280]">
                    Already have an account?{" "}
                    <button type="button" onClick={() => setView("login")} className="text-[#6C3CE7] hover:opacity-80" style={{ fontWeight: 700 }}>
                      Login
                    </button>
                  </p>
                )}
              </div>
            )}
          </motion.div>
          </div>
        </div>
      )}
    </AnimatePresence>
  );
}
