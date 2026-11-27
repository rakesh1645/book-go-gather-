import { useCallback, useEffect, useState } from "react";

export const OTP_RESEND_COOLDOWN_SEC = 60;

export function useOtpResendCooldown() {
  const [secondsLeft, setSecondsLeft] = useState(0);

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [secondsLeft]);

  const startCooldown = useCallback(() => {
    setSecondsLeft(OTP_RESEND_COOLDOWN_SEC);
  }, []);

  const resetCooldown = useCallback(() => {
    setSecondsLeft(0);
  }, []);

  const canResend = secondsLeft === 0;

  const resendLabel = (sending: boolean) => {
    if (sending) return "Sending…";
    if (secondsLeft > 0) return `Resend in ${secondsLeft}s`;
    return "Resend code";
  };

  return { secondsLeft, canResend, startCooldown, resetCooldown, resendLabel };
}
