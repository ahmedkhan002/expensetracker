import React, { useEffect, useRef, useState } from "react";
import { ArrowLeft, CheckCircle2, Eye, EyeOff, Loader2 } from "lucide-react";
import toast from "react-hot-toast";
import api, { getApiErrorMessage } from "../../utils/api";
import { evaluatePasswordStrength } from "../../utils/format";

const ForgotPasswordFlow = ({ onBackToLogin }) => {
  const [step, setStep] = useState("email"); // email | otp | reset | done
  const [email, setEmail] = useState("");
  const [digits, setDigits] = useState(["", "", "", "", "", ""]);
  const [resetToken, setResetToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [stepError, setStepError] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const [expiresIn, setExpiresIn] = useState(600);

  const inputRefs = useRef([]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setInterval(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(t);
  }, [cooldown]);

  useEffect(() => {
    if (step !== "otp" || expiresIn <= 0) return;
    const t = setInterval(() => setExpiresIn((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, [step, expiresIn]);

  const formatTimer = (sec) => {
    const m = String(Math.floor(sec / 60)).padStart(2, "0");
    const s = String(sec % 60).padStart(2, "0");
    return `${m}:${s}`;
  };

  const requestCode = async (e) => {
    if (e) e.preventDefault();
    if (loading) return;
    const trimmed = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setStepError("Please enter a valid email address.");
      return;
    }

    setStepError("");
    setLoading(true);
    try {
      const res = await api.post("/auth/forgot-password", { email: trimmed });
      if (res.data?.success) {
        toast.success("If an account exists, a 6-digit code has been sent.");
        setCooldown(res.data.cooldownSeconds || 60);
        setExpiresIn(res.data.expiresInSeconds || 600);
        setDigits(["", "", "", "", "", ""]);
        setStep("otp");
        setTimeout(() => inputRefs.current[0]?.focus(), 50);
      }
    } catch (err) {
      const msg = getApiErrorMessage(err, "Could not send verification code.");
      setStepError(msg);
      if (err?.response?.data?.retryAfter) {
        setCooldown(err.response.data.retryAfter);
      }
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleDigitChange = (idx, value) => {
    const clean = value.replace(/\D/g, "");
    if (!clean) {
      const next = [...digits];
      next[idx] = "";
      setDigits(next);
      return;
    }
    if (clean.length > 1) {
      const pasted = clean.slice(0, 6).split("");
      const next = ["", "", "", "", "", ""];
      pasted.forEach((d, i) => {
        next[i] = d;
      });
      setDigits(next);
      const focusIdx = Math.min(pasted.length, 5);
      inputRefs.current[focusIdx]?.focus();
      return;
    }
    const next = [...digits];
    next[idx] = clean;
    setDigits(next);
    if (idx < 5) {
      inputRefs.current[idx + 1]?.focus();
    }
  };

  const handleDigitKeyDown = (idx, e) => {
    if (e.key === "Backspace" && !digits[idx] && idx > 0) {
      inputRefs.current[idx - 1]?.focus();
    } else if (e.key === "ArrowLeft" && idx > 0) {
      inputRefs.current[idx - 1]?.focus();
    } else if (e.key === "ArrowRight" && idx < 5) {
      inputRefs.current[idx + 1]?.focus();
    }
  };

  const handlePaste = (e) => {
    const text = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (!text) return;
    e.preventDefault();
    const next = ["", "", "", "", "", ""];
    text.split("").forEach((c, i) => {
      next[i] = c;
    });
    setDigits(next);
    inputRefs.current[Math.min(text.length, 5)]?.focus();
  };

  const verifyCode = async (e) => {
    e.preventDefault();
    if (loading) return;
    const otp = digits.join("");
    if (otp.length !== 6) {
      setStepError("Please enter all 6 digits of your verification code.");
      return;
    }
    setStepError("");
    setLoading(true);
    try {
      const res = await api.post("/auth/verify-otp", {
        email: email.trim().toLowerCase(),
        otp,
      });
      if (res.data?.success && res.data.resetToken) {
        setResetToken(res.data.resetToken);
        toast.success("Code verified. Choose a new password.");
        setStep("reset");
      }
    } catch (err) {
      const msg = getApiErrorMessage(err, "Verification failed.");
      setStepError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  const submitResetPassword = async (e) => {
    e.preventDefault();
    if (loading) return;
    const strength = evaluatePasswordStrength(newPassword);
    if (!strength.isValid) {
      setStepError("Password must be 8+ characters with uppercase, lowercase, and a special character.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setStepError("Passwords do not match.");
      return;
    }

    setStepError("");
    setLoading(true);
    try {
      const res = await api.post("/auth/reset-password", {
        email: email.trim().toLowerCase(),
        resetToken,
        newPassword,
      });
      if (res.data?.success) {
        toast.success("Password updated successfully.");
        setStep("done");
        setTimeout(() => onBackToLogin(), 1800);
      }
    } catch (err) {
      const msg = getApiErrorMessage(err, "Unable to reset password.");
      setStepError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  const strength = evaluatePasswordStrength(newPassword);

  return (
    <div className="w-full max-w-md mx-auto">
      <button
        type="button"
        onClick={onBackToLogin}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-violet-700 dark:hover:text-violet-400 mb-6 cursor-pointer"
      >
        <ArrowLeft size={16} />
        Back to sign in
      </button>

      {step === "email" && (
        <>
          <h1 className="font-display text-2xl font-bold text-slate-950 dark:text-white mb-1.5">
            Reset your password
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mb-6">
            Enter your account email and we will send a 6-digit verification code.
          </p>

          {stepError && (
            <div role="alert" className="mb-4 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-sm text-rose-700 dark:text-rose-300">
              {stepError}
            </div>
          )}

          <form onSubmit={requestCode} className="space-y-4">
            <div>
              <label htmlFor="forgot-email" className="block text-sm font-medium text-slate-800 dark:text-slate-200 mb-1.5">
                Email address
              </label>
              <input
                id="forgot-email"
                type="email"
                autoFocus
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#191d2d] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-violet-600"
              />
            </div>

            <button
              disabled={loading}
              type="submit"
              className="w-full flex items-center justify-center gap-2 bg-violet-700 hover:bg-violet-800 disabled:opacity-60 text-white font-semibold py-2.5 px-4 rounded-xl transition-colors cursor-pointer"
            >
              {loading && <Loader2 size={16} className="animate-spin" />}
              {loading ? "Sending code..." : "Send 6-Digit Code"}
            </button>
          </form>
        </>
      )}

      {step === "otp" && (
        <>
          <h1 className="font-display text-2xl font-bold text-slate-950 dark:text-white mb-1.5">
            Enter verification code
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mb-2">
            Enter the 6-digit code sent to <span className="font-medium text-slate-900 dark:text-slate-200">{email}</span>.
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-6 font-mono-num">
            {expiresIn > 0 ? `Code expires in ${formatTimer(expiresIn)}` : "Code expired — request a new one."}
          </p>

          {stepError && (
            <div role="alert" className="mb-4 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-sm text-rose-700 dark:text-rose-300">
              {stepError}
            </div>
          )}

          <form onSubmit={verifyCode} className="space-y-5">
            <div className="grid grid-cols-6 gap-2.5" onPaste={handlePaste}>
              {digits.map((digit, idx) => (
                <input
                  key={idx}
                  ref={(el) => {
                    inputRefs.current[idx] = el;
                  }}
                  type="text"
                  inputMode="numeric"
                  maxLength={1}
                  aria-label={`Verification code digit ${idx + 1}`}
                  value={digit}
                  onChange={(e) => handleDigitChange(idx, e.target.value)}
                  onKeyDown={(e) => handleDigitKeyDown(idx, e)}
                  className="h-12 text-center font-mono-num text-lg font-bold rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#191d2d] text-slate-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-violet-600"
                />
              ))}
            </div>

            <button
              disabled={loading || expiresIn === 0}
              type="submit"
              className="w-full flex items-center justify-center gap-2 bg-violet-700 hover:bg-violet-800 disabled:opacity-60 text-white font-semibold py-2.5 px-4 rounded-xl transition-colors cursor-pointer"
            >
              {loading && <Loader2 size={16} className="animate-spin" />}
              {loading ? "Verifying..." : "Verify Code"}
            </button>

            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <button
                type="button"
                onClick={() => setStep("email")}
                className="hover:text-violet-700 dark:hover:text-violet-400 cursor-pointer"
              >
                Change email
              </button>
              <button
                type="button"
                disabled={cooldown > 0 || loading}
                onClick={() => requestCode()}
                className="font-medium text-violet-700 dark:text-violet-400 disabled:text-slate-400 disabled:cursor-not-allowed cursor-pointer"
              >
                {cooldown > 0 ? `Resend in ${cooldown}s` : "Resend code"}
              </button>
            </div>
          </form>
        </>
      )}

      {step === "reset" && (
        <>
          <h1 className="font-display text-2xl font-bold text-slate-950 dark:text-white mb-1.5">
            Set a new password
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mb-6">
            All existing sessions will be signed out once your password changes.
          </p>

          {stepError && (
            <div role="alert" className="mb-4 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-sm text-rose-700 dark:text-rose-300">
              {stepError}
            </div>
          )}

          <form onSubmit={submitResetPassword} className="space-y-4">
            <div>
              <label htmlFor="reset-new-pw" className="block text-sm font-medium text-slate-800 dark:text-slate-200 mb-1.5">
                New password
              </label>
              <div className="relative">
                <input
                  id="reset-new-pw"
                  type={showPassword ? "text" : "password"}
                  autoFocus
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Min 8 chars, upper, lower & symbol"
                  className="w-full px-3.5 py-2.5 pr-11 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#191d2d] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-violet-600"
                />
                <button
                  type="button"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  onClick={() => setShowPassword((p) => !p)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 p-1 cursor-pointer"
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
              {newPassword.length > 0 && (
                <div className="mt-2 space-y-1">
                  <div className="flex justify-between text-xs text-slate-500 dark:text-slate-400">
                    <span>Strength</span>
                    <span className="font-medium text-slate-800 dark:text-slate-200">{strength.label}</span>
                  </div>
                  <div className="grid grid-cols-5 gap-1">
                    {[0, 1, 2, 3, 4].map((idx) => (
                      <div
                        key={idx}
                        className={`h-1.5 rounded-full ${
                          idx < strength.score
                            ? strength.score <= 2
                              ? "bg-rose-500"
                              : strength.score === 3
                              ? "bg-amber-500"
                              : "bg-emerald-500"
                            : "bg-slate-200 dark:bg-slate-700"
                        }`}
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div>
              <label htmlFor="reset-confirm-pw" className="block text-sm font-medium text-slate-800 dark:text-slate-200 mb-1.5">
                Confirm new password
              </label>
              <input
                id="reset-confirm-pw"
                type={showPassword ? "text" : "password"}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Repeat new password"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#191d2d] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-violet-600"
              />
            </div>

            <button
              disabled={loading}
              type="submit"
              className="w-full flex items-center justify-center gap-2 bg-violet-700 hover:bg-violet-800 disabled:opacity-60 text-white font-semibold py-2.5 px-4 rounded-xl transition-colors cursor-pointer"
            >
              {loading && <Loader2 size={16} className="animate-spin" />}
              {loading ? "Updating password..." : "Reset Password"}
            </button>
          </form>
        </>
      )}

      {step === "done" && (
        <div className="text-center py-6">
          <div className="w-12 h-12 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto mb-4">
            <CheckCircle2 size={26} />
          </div>
          <h1 className="font-display text-xl font-bold text-slate-950 dark:text-white mb-2">
            Password reset complete
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mb-6">
            Redirecting you to sign in with your new password...
          </p>
          <button
            type="button"
            onClick={onBackToLogin}
            className="px-5 py-2.5 rounded-xl bg-violet-700 text-white text-sm font-semibold cursor-pointer"
          >
            Go to Sign In
          </button>
        </div>
      )}
    </div>
  );
};

export default ForgotPasswordFlow;
