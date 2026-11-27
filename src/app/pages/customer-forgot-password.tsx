import { useState } from "react";
import { useNavigate } from "react-router";
import { motion } from "motion/react";
import { toast } from "sonner";
import { ArrowLeft, ArrowRight, Eye, EyeOff } from "lucide-react";
import API from "../../api/api";
import logo from "../../assests/book-ggh-logo.png";

type Step = "email" | "reset";

export function CustomerForgotPasswordPage() {
  const navigate = useNavigate();
  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [sending, setSending] = useState(false);
  const [resetting, setResetting] = useState(false);

  const sendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    const em = email.trim().toLowerCase();
    if (!em || !em.includes("@")) {
      toast.error("Enter your customer account email");
      return;
    }
    setSending(true);
    try {
      await API.post("/customer-forgot-password/send-otp", { email: em });
      toast.success("Check your email for the 6-digit code");
      setStep("reset");
    } catch (err: unknown) {
      const ax = err as { response?: { data?: { message?: string } } };
      toast.error(ax.response?.data?.message || "Could not send code");
    } finally {
      setSending(false);
    }
  };

  const resetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const em = email.trim().toLowerCase();
    if (!/^\d{6}$/.test(otp.trim())) {
      toast.error("Enter the 6-digit OTP from your email");
      return;
    }
    if (newPassword.length < 6) {
      toast.error("Password must be at least 6 characters");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("Passwords do not match");
      return;
    }
    setResetting(true);
    try {
      await API.post("/customer-forgot-password/reset", {
        email: em,
        otp: otp.trim(),
        newPassword,
      });
      toast.success("Password updated. You can sign in now.");
      navigate("/login/customer", { replace: true });
    } catch (err: unknown) {
      const ax = err as { response?: { data?: { message?: string } } };
      toast.error(ax.response?.data?.message || "Could not reset password");
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="min-h-screen bg-purple-deep flex">
      <div className="hidden lg:flex lg:w-1/2 relative overflow-hidden items-center justify-center">
        <div className="absolute inset-0 bg-gradient-to-br from-purple-deep via-purple-mid to-primary" />
        <div className="absolute top-20 left-20 w-96 h-96 bg-primary/15 rounded-full blur-[100px]" />
        <div className="relative z-10 text-center px-12">
          <img src={logo} alt="GoGatherHub" width={200} loading="lazy" className="mx-auto mb-8" />
          <h1
            className="text-[2rem] text-white mb-3 leading-tight"
            style={{ fontWeight: 300, fontFamily: "'Playfair Display', serif" }}
          >
            Reset customer password
          </h1>
          <p className="text-white/45 text-[0.9rem] max-w-sm mx-auto leading-relaxed">
            We email you a one-time code. It expires in 15 minutes.
          </p>
        </div>
      </div>

      <div className="flex-1 flex items-center justify-center p-6 bg-background relative">
        <button
          type="button"
          onClick={() => navigate("/login/customer")}
          className="absolute top-6 left-6 flex items-center gap-2 text-muted-foreground hover:text-foreground text-[0.8125rem] transition-colors px-3 py-2 rounded-lg hover:bg-secondary"
          style={{ fontWeight: 500 }}
        >
          <ArrowLeft className="w-4 h-4" /> Back to customer login
        </button>

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
          className="w-full max-w-md"
        >
          <p className="text-[0.875rem] text-muted-foreground mb-8 text-center mt-10">
            {step === "email"
              ? "Enter the email on your customer account"
              : "Enter the code from your email and choose a new password"}
          </p>

          {step === "email" ? (
            <form onSubmit={sendOtp} className="space-y-5">
              <div>
                <label
                  className="text-[0.75rem] text-muted-foreground mb-2 block uppercase tracking-wider"
                  style={{ fontWeight: 600 }}
                >
                  Email
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                  placeholder="you@example.com"
                  className="w-full px-4 py-3 bg-card border border-border rounded-lg text-[0.875rem] outline-none focus:border-primary/50 focus:ring-2 focus:ring-primary/10 transition-all"
                />
              </div>
              <button
                type="submit"
                disabled={sending}
                className="w-full bg-gradient-to-r from-primary to-purple-glow text-white py-3 rounded-lg text-[0.875rem] hover:shadow-lg hover:shadow-primary/25 transition-all flex items-center justify-center gap-2 disabled:opacity-60"
                style={{ fontWeight: 600 }}
              >
                {sending ? "Sending…" : "Send OTP"} <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          ) : (
            <form onSubmit={resetPassword} className="space-y-4">
              <div>
                <label
                  className="text-[0.75rem] text-muted-foreground mb-2 block uppercase tracking-wider"
                  style={{ fontWeight: 600 }}
                >
                  Email
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  readOnly
                  className="w-full px-4 py-3 bg-muted/50 border border-border rounded-lg text-[0.875rem] text-muted-foreground"
                />
              </div>
              <div>
                <label
                  className="text-[0.75rem] text-muted-foreground mb-2 block uppercase tracking-wider"
                  style={{ fontWeight: 600 }}
                >
                  6-digit OTP
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  placeholder="000000"
                  className="w-full px-4 py-3 bg-card border border-border rounded-lg text-[0.875rem] tracking-[0.35em] outline-none focus:border-primary/50 focus:ring-2 focus:ring-primary/10 transition-all"
                />
              </div>
              <div>
                <label
                  className="text-[0.75rem] text-muted-foreground mb-2 block uppercase tracking-wider"
                  style={{ fontWeight: 600 }}
                >
                  New password
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    autoComplete="new-password"
                    placeholder="At least 6 characters"
                    className="w-full px-4 py-3 bg-card border border-border rounded-lg text-[0.875rem] outline-none focus:border-primary/50 focus:ring-2 focus:ring-primary/10 transition-all pr-11"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              <div>
                <label
                  className="text-[0.75rem] text-muted-foreground mb-2 block uppercase tracking-wider"
                  style={{ fontWeight: 600 }}
                >
                  Confirm password
                </label>
                <input
                  type={showPassword ? "text" : "password"}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  autoComplete="new-password"
                  placeholder="Repeat new password"
                  className="w-full px-4 py-3 bg-card border border-border rounded-lg text-[0.875rem] outline-none focus:border-primary/50 focus:ring-2 focus:ring-primary/10 transition-all"
                />
              </div>
              <button
                type="submit"
                disabled={resetting}
                className="w-full bg-gradient-to-r from-primary to-purple-glow text-white py-3 rounded-lg text-[0.875rem] hover:shadow-lg hover:shadow-primary/25 transition-all flex items-center justify-center gap-2 disabled:opacity-60"
                style={{ fontWeight: 600 }}
              >
                {resetting ? "Updating…" : "Update password"}{" "}
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setStep("email");
                  setOtp("");
                  setNewPassword("");
                  setConfirmPassword("");
                }}
                className="w-full py-3 rounded-lg text-[0.8125rem] text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
                style={{ fontWeight: 600 }}
              >
                Start over
              </button>
            </form>
          )}
        </motion.div>
      </div>
    </div>
  );
}

