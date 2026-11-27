import React, { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router";
import { motion, AnimatePresence } from "motion/react";
import { toast } from "sonner";
import API from "../../api/api";
import { useOtpResendCooldown } from "../utils/useOtpResendCooldown";
import { GoogleAuthButton } from "../components/google-auth-button";
import {
  Eye,
  EyeOff,
  ArrowRight,
  ArrowLeft,
  Loader2,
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

export function RegisterPage() {
  const { type } = useParams();
  const location = useLocation();
  const navigate = useNavigate();

  const isCustomer = type === "customer";
  const accountLabel = isCustomer ? "Customer" : "Vendor";

  const [showPassword, setShowPassword] = useState(false);
  const [showCnfPassword, setShowCnfPassword] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("");
  const [cities, setCities] = useState<string[]>([]);
  const [password, setPassword] = useState("");
  const [cnfpassword, setCnfPassword] = useState("");
  const [registerStep, setRegisterStep] = useState<"form" | "otp">("form");
  const [otp, setOtp] = useState("");
  const [sendingOtp, setSendingOtp] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [otpChannel, setOtpChannel] = useState<"whatsapp" | "email">("whatsapp");

  // Google Profile Completion state (identical to auth-modal.tsx)
  const [googleProfileStep, setGoogleProfileStep] = useState(false);
  const [googlePhone, setGooglePhone] = useState("");
  const [googleCity, setGoogleCity] = useState("");
  const [googleProfileSaving, setGoogleProfileSaving] = useState(false);

  const otpResend = useOtpResendCooldown();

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
    return isCustomer ? "/profile" : "/vendor/dashboard";
  };

  // Fetch cities for Customer registration & Google profile completion
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await API.get("/cities");
        const rows = Array.isArray(res.data?.cities) ? res.data.cities : [];
        const cityNames = rows
          .map((row: { city_name?: unknown }) =>
            typeof row.city_name === "string" ? row.city_name.trim() : "",
          )
          .filter((row: string) => row !== "");
        const uniqueCities: string[] = Array.from(new Set(cityNames));
        if (!cancelled) {
          setCities(uniqueCities);
          if (uniqueCities.length > 0) {
            if (!city) setCity(uniqueCities[0]);
            if (!googleCity) setGoogleCity(uniqueCities[0]);
          }
        }
      } catch {
        if (!cancelled) setCities([]);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const persistSessionAndRedirect = (resData: {
    token: string;
    user: { role: string };
  }) => {
    localStorage.setItem("token", resData.token);
    localStorage.setItem("user", JSON.stringify(resData.user));
    window.dispatchEvent(new Event("auth-change"));

    if (resData.user.role === "customer") {
      navigate(getRedirectDestination());
    } else if (resData.user.role === "vendor") {
      navigate("/vendor/dashboard");
    } else {
      navigate("/profile");
    }
  };

  const handleCustomerSendOtp = async (
    e?: React.FormEvent,
    preferChannel?: "email",
  ) => {
    e?.preventDefault();
    if (!name.trim()) {
      toast.error("Please enter your full name");
      return;
    }
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      toast.error("Please enter a valid email address");
      return;
    }
    const cleanPhone = phone.replace(/\D/g, "");
    if (cleanPhone.length !== 10) {
      toast.error("Please enter a valid 10-digit mobile number");
      return;
    }
    if (password.length < 6) {
      toast.error("Password must be at least 6 characters long");
      return;
    }
    if (password !== cnfpassword) {
      toast.error("Passwords do not match");
      return;
    }

    if (sendingOtp) return;
    setSendingOtp(true);
    try {
      const payload = {
        name: name.trim(),
        email: email.trim().toLowerCase(),
        phone: cleanPhone,
        city: city || (cities[0] ?? ""),
        password,
        confirmPassword: cnfpassword,
        ...(preferChannel ? { preferChannel } : {}),
      };
      const res = await API.post("/customer-register/send-otp", payload);
      const channel = (res.data?.channel as "whatsapp" | "email") || "whatsapp";
      setOtpChannel(channel);
      toast.success(res.data?.message || "Verification code sent");
      setOtp("");
      setRegisterStep("otp");
      otpResend.startCooldown();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message || "Could not send verification code";
      toast.error(msg);
    } finally {
      setSendingOtp(false);
    }
  };

  const handleCustomerVerify = async () => {
    if (verifying || otp.trim().length !== 6) return;
    setVerifying(true);
    try {
      const res = await API.post("/customer-register/verify", {
        email: email.trim().toLowerCase(),
        otp: otp.trim(),
      });
      toast.success("Account created successfully! Welcome to GoGatherHub.");
      persistSessionAndRedirect(res.data);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message || "Verification failed";
      toast.error(msg);
    } finally {
      setVerifying(false);
    }
  };

  const handleCustomerResendOtp = async (preferChannel?: "email") => {
    if (sendingOtp || !otpResend.canResend) return;
    setSendingOtp(true);
    try {
      const payload = {
        name: name.trim(),
        email: email.trim().toLowerCase(),
        phone: phone.replace(/\D/g, ""),
        city: city || (cities[0] ?? ""),
        password,
        confirmPassword: cnfpassword,
        ...(preferChannel ? { preferChannel } : {}),
      };
      const res = await API.post("/customer-register/send-otp", payload);
      const channel = (res.data?.channel as "whatsapp" | "email") || "whatsapp";
      setOtpChannel(channel);
      toast.success(res.data?.message || "A new code was sent");
      setOtp("");
      otpResend.startCooldown();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message || "Could not resend code";
      toast.error(msg);
    } finally {
      setSendingOtp(false);
    }
  };

  const handleVendorSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error("Please enter your business name");
      return;
    }
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      toast.error("Please enter a valid email address");
      return;
    }
    const cleanPhone = phone.replace(/\D/g, "");
    if (cleanPhone.length !== 10) {
      toast.error("Please enter a valid 10-digit mobile number");
      return;
    }
    if (password.length < 6) {
      toast.error("Password must be at least 6 characters long");
      return;
    }
    if (password !== cnfpassword) {
      toast.error("Passwords do not match");
      return;
    }

    if (sendingOtp) return;
    setSendingOtp(true);
    try {
      const payload = {
        name: name.trim(),
        email: email.trim().toLowerCase(),
        phone: cleanPhone,
        password,
        cnfpassword,
      };
      await API.post("/vendor-register/send-otp", payload);
      toast.success("Verification code sent to your email");
      setOtp("");
      setRegisterStep("otp");
      otpResend.startCooldown();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message || "Could not send verification email";
      toast.error(msg);
    } finally {
      setSendingOtp(false);
    }
  };

  const handleVendorVerify = async () => {
    if (verifying || otp.trim().length !== 6) return;
    setVerifying(true);
    try {
      const res = await API.post("/vendor-register/verify", {
        email: email.trim().toLowerCase(),
        otp: otp.trim(),
      });
      toast.success("Vendor account created successfully! Welcome to GoGatherHub.");
      persistSessionAndRedirect(res.data);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message || "Verification failed";
      toast.error(msg);
    } finally {
      setVerifying(false);
    }
  };

  const handleVendorResendOtp = async () => {
    if (sendingOtp || !otpResend.canResend) return;
    setSendingOtp(true);
    try {
      const payload = {
        name: name.trim(),
        email: email.trim().toLowerCase(),
        phone: phone.replace(/\D/g, ""),
        password,
        cnfpassword,
      };
      await API.post("/vendor-register/send-otp", payload);
      toast.success("A new code was sent to your email");
      setOtp("");
      otpResend.startCooldown();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message || "Could not resend code";
      toast.error(msg);
    } finally {
      setSendingOtp(false);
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
        phone: googlePhone.trim(),
        city: googleCity || (cities[0] ?? ""),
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

      {/* Right register form */}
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
          className="w-full max-w-xl"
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
                    Add your mobile number and city to finish Google registration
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
                      className="flex-1 px-3 py-3 text-[0.875rem] outline-none bg-transparent placeholder:text-muted-foreground/60 text-foreground"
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
              <div key="standard-register">
                <h2
                  className="text-[1.75rem] text-foreground mb-1 text-center"
                  style={{ fontWeight: 700 }}
                >
                  {isCustomer ? "Create Customer Account" : "Join as a Vendor"}
                </h2>
                <p className="text-[0.875rem] text-muted-foreground mb-6 text-center mt-2">
                  {registerStep === "otp"
                    ? isCustomer
                      ? otpChannel === "whatsapp"
                        ? "Enter the code sent to your WhatsApp"
                        : "Enter the code sent to your email"
                      : "Enter the code we emailed you to verify your address"
                    : isCustomer
                      ? "Create your account to book experiences & exclusive offers"
                      : "List your events and reach thousands of attendees"}
                </p>

                {/* Two Tabs: Register as Customer | Register as Vendor */}
                <div className="flex bg-secondary rounded-xl p-1 gap-1 mb-6">
                  <button
                    type="button"
                    onClick={() => {
                      setRegisterStep("form");
                      setOtp("");
                      navigate("/register/customer");
                    }}
                    className={`flex-1 py-2.5 rounded-lg text-xs sm:text-sm font-semibold transition-all duration-200 cursor-pointer ${isCustomer
                      ? "bg-primary text-primary-foreground shadow-sm font-bold"
                      : "text-muted-foreground hover:text-foreground"
                      }`}
                  >
                    Register as Customer
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRegisterStep("form");
                      setOtp("");
                      navigate("/register/vendor");
                    }}
                    className={`flex-1 py-2.5 rounded-lg text-xs sm:text-sm font-semibold transition-all duration-200 cursor-pointer ${!isCustomer
                      ? "bg-primary text-primary-foreground shadow-sm font-bold"
                      : "text-muted-foreground hover:text-foreground"
                      }`}
                  >
                    Register as Vendor
                  </button>
                </div>

                {registerStep === "otp" ? (
                  /* OTP Verification Step */
                  <div className="space-y-5">
                    <div className="rounded-xl border border-border bg-card/60 px-4 py-3 text-[0.8125rem] text-muted-foreground">
                      <p style={{ fontWeight: 600 }} className="text-foreground mb-0.5">
                        {name || accountLabel}
                      </p>
                      <p className="break-all">{email}</p>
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
                        value={otp}
                        onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                        placeholder="••••••"
                        className="w-full px-4 py-3 bg-card border border-border rounded-xl text-[0.875rem] outline-none focus:border-primary/50 focus:ring-2 focus:ring-primary/10 transition-all tracking-widest text-center text-[1.125rem] text-foreground font-mono"
                      />
                    </div>

                    <button
                      type="button"
                      disabled={verifying || otp.trim().length !== 6}
                      onClick={() =>
                        void (isCustomer ? handleCustomerVerify() : handleVendorVerify())
                      }
                      className="w-full bg-gradient-to-r from-primary to-purple-glow text-white py-3.5 rounded-xl text-[0.9375rem] hover:shadow-lg hover:shadow-primary/25 transition-all flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer font-semibold shadow-sm"
                    >
                      {verifying ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" /> Verifying…
                        </>
                      ) : (
                        <>
                          Verify & create account <ArrowRight className="w-4 h-4" />
                        </>
                      )}
                    </button>

                    <div className="flex flex-col sm:flex-row gap-2 sm:gap-3">
                      <button
                        type="button"
                        disabled={sendingOtp || !otpResend.canResend}
                        onClick={() =>
                          void (isCustomer
                            ? handleCustomerResendOtp()
                            : handleVendorResendOtp())
                        }
                        className="flex-1 py-2.5 rounded-xl border border-border text-[0.8125rem] text-foreground hover:bg-secondary transition-colors disabled:opacity-50 cursor-pointer font-semibold"
                      >
                        {otpResend.resendLabel(sendingOtp)}
                      </button>

                      {isCustomer && otpChannel === "whatsapp" && (
                        <button
                          type="button"
                          disabled={sendingOtp}
                          onClick={() => void handleCustomerResendOtp("email")}
                          className="flex-1 py-2.5 rounded-xl border border-border text-[0.8125rem] text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors disabled:opacity-50 cursor-pointer font-semibold"
                        >
                          Send to email
                        </button>
                      )}

                      <button
                        type="button"
                        disabled={sendingOtp || verifying}
                        onClick={() => {
                          setRegisterStep("form");
                          setOtp("");
                          otpResend.resetCooldown();
                        }}
                        className="flex-1 py-2.5 rounded-xl border border-border text-[0.8125rem] text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors disabled:opacity-50 cursor-pointer font-semibold"
                      >
                        Edit details
                      </button>
                    </div>
                  </div>
                ) : (
                  /* Registration Form */
                  <form
                    onSubmit={isCustomer ? handleCustomerSendOtp : handleVendorSendOtp}
                    className="space-y-4"
                  >
                    {/* Google Sign up for Customer */}
                    {isCustomer && (
                      <>
                        <GoogleAuthButton
                          mode="register"
                          role="customer"
                          onNeedsProfile={() => setGoogleProfileStep(true)}
                          onSuccess={({ needsProfile }) => {
                            if (needsProfile) {
                              setGoogleProfileStep(true);
                              return;
                            }
                            toast.success("Account registered with Google!");
                            navigate(getRedirectDestination(), { replace: true });
                          }}
                        />

                        <div className="relative my-3">
                          <div className="absolute inset-0 flex items-center">
                            <div className="w-full border-t border-border" />
                          </div>
                          <div className="relative flex justify-center text-[0.72rem] uppercase">
                            <span className="bg-background px-3 text-muted-foreground font-bold tracking-wider">
                              OR REGISTER WITH EMAIL
                            </span>
                          </div>
                        </div>
                      </>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label
                          className="text-[0.75rem] text-muted-foreground mb-2 block uppercase tracking-wider"
                          style={{ fontWeight: 600 }}
                        >
                          {isCustomer ? "Full Name" : "Business Name"}
                        </label>
                        <input
                          type="text"
                          required
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          placeholder={
                            isCustomer ? "Enter your full name" : "Enter your business name"
                          }
                          className="w-full px-4 py-3 bg-card border border-border rounded-xl text-[0.875rem] text-foreground outline-none focus:border-primary/50 focus:ring-2 focus:ring-primary/10 transition-all placeholder:text-muted-foreground/60"
                        />
                      </div>

                      {isCustomer ? (
                        <div>
                          <label
                            className="text-[0.75rem] text-muted-foreground mb-2 block uppercase tracking-wider"
                            style={{ fontWeight: 600 }}
                          >
                            City
                          </label>
                          <select
                            value={city}
                            onChange={(e) => setCity(e.target.value)}
                            className="w-full px-4 py-3 bg-card border border-border rounded-xl text-[0.875rem] text-foreground outline-none focus:border-primary/50 focus:ring-2 focus:ring-primary/10 transition-all"
                          >
                            {cities.length === 0 ? (
                              <option value="">Select city</option>
                            ) : (
                              cities.map((cityName) => (
                                <option key={cityName} value={cityName}>
                                  {cityName}
                                </option>
                              ))
                            )}
                          </select>
                        </div>
                      ) : (
                        <div>
                          <label
                            className="text-[0.75rem] text-muted-foreground mb-2 block uppercase tracking-wider"
                            style={{ fontWeight: 600 }}
                          >
                            Phone Number
                          </label>
                          <div className="flex items-center h-12 px-3 bg-card border border-border rounded-xl focus-within:border-primary/50 focus-within:ring-2 focus-within:ring-primary/10 transition-all">
                            <div className="flex items-center gap-1.5 pr-2 select-none">
                              <IndiaFlag />
                              <span className="text-foreground text-xs font-semibold">+91</span>
                            </div>
                            <div className="h-5 w-[1px] bg-border mx-1.5" />
                            <input
                              type="tel"
                              required
                              value={phone}
                              onChange={(e) =>
                                setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))
                              }
                              placeholder="10-digit mobile"
                              className="flex-1 bg-transparent text-[0.875rem] text-foreground outline-none placeholder:text-muted-foreground/60"
                            />
                          </div>
                        </div>
                      )}

                      <div>
                        <label
                          className="text-[0.75rem] text-muted-foreground mb-2 block uppercase tracking-wider"
                          style={{ fontWeight: 600 }}
                        >
                          Email Address
                        </label>
                        <input
                          type="email"
                          required
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="you@example.com"
                          className="w-full px-4 py-3 bg-card border border-border rounded-xl text-[0.875rem] text-foreground outline-none focus:border-primary/50 focus:ring-2 focus:ring-primary/10 transition-all placeholder:text-muted-foreground/60"
                        />
                      </div>

                      {isCustomer && (
                        <div>
                          <label
                            className="text-[0.75rem] text-muted-foreground mb-2 block uppercase tracking-wider"
                            style={{ fontWeight: 600 }}
                          >
                            Mobile Number
                          </label>
                          <div className="flex items-center h-12 px-3 bg-card border border-border rounded-xl focus-within:border-primary/50 focus-within:ring-2 focus-within:ring-primary/10 transition-all">
                            <div className="flex items-center gap-1.5 pr-2 select-none">
                              <IndiaFlag />
                              <span className="text-foreground text-xs font-semibold">+91</span>
                            </div>
                            <div className="h-5 w-[1px] bg-border mx-1.5" />
                            <input
                              type="tel"
                              required
                              value={phone}
                              onChange={(e) =>
                                setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))
                              }
                              placeholder="10-digit mobile"
                              className="flex-1 bg-transparent text-[0.875rem] text-foreground outline-none placeholder:text-muted-foreground/60"
                            />
                          </div>
                        </div>
                      )}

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
                            placeholder="Min 6 characters"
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
                      </div>

                      <div>
                        <label
                          className="text-[0.75rem] text-muted-foreground mb-2 block uppercase tracking-wider"
                          style={{ fontWeight: 600 }}
                        >
                          Confirm Password
                        </label>
                        <div className="relative">
                          <input
                            type={showCnfPassword ? "text" : "password"}
                            required
                            value={cnfpassword}
                            onChange={(e) => setCnfPassword(e.target.value)}
                            placeholder="Re-enter password"
                            className="w-full px-4 py-3 bg-card border border-border rounded-xl text-[0.875rem] text-foreground outline-none focus:border-primary/50 focus:ring-2 focus:ring-primary/10 transition-all pr-11 placeholder:text-muted-foreground/60"
                          />
                          <button
                            type="button"
                            onClick={() => setShowCnfPassword(!showCnfPassword)}
                            className="absolute right-3.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                          >
                            {showCnfPassword ? (
                              <EyeOff className="w-4 h-4" />
                            ) : (
                              <Eye className="w-4 h-4" />
                            )}
                          </button>
                        </div>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={sendingOtp}
                      className="w-full bg-gradient-to-r from-primary to-purple-glow text-white py-3.5 rounded-xl text-[0.9375rem] hover:shadow-lg hover:shadow-primary/25 transition-all flex items-center justify-center gap-2 font-semibold shadow-sm cursor-pointer disabled:opacity-60 mt-2"
                    >
                      {sendingOtp ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" /> Sending code…
                        </>
                      ) : isCustomer ? (
                        <>
                          Send verification code <ArrowRight className="w-4 h-4" />
                        </>
                      ) : (
                        <>
                          Send email verification code <ArrowRight className="w-4 h-4" />
                        </>
                      )}
                    </button>
                  </form>
                )}

                <p className="text-center text-[0.8125rem] text-muted-foreground mt-6">
                  Already have an account?{" "}
                  <Link
                    to={isCustomer ? "/login/customer" : "/login/vendor"}
                    className="text-primary hover:underline font-semibold"
                  >
                    Login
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

export default RegisterPage;
