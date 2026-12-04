import React, { useState } from "react";
import { useForm } from "react-hook-form";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { useNavigate } from "react-router";
import toast from "react-hot-toast";
import api, { getApiErrorMessage } from "../../utils/api";
import { useAppContext } from "../../context/context";

const LoginForm = ({ onSwitchSignup, onSwitchForgot }) => {
  const { getUser } = useAppContext();
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState("");
  const navigate = useNavigate();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    defaultValues: { email: "", password: "", rememberMe: true },
  });

  const onSubmit = async (data) => {
    if (loading) return;
    setFormError("");
    setLoading(true);
    try {
      const res = await api.post("/auth/login", {
        email: data.email.trim(),
        password: data.password,
        rememberMe: Boolean(data.rememberMe),
      });
      if (res.data?.success) {
        toast.success("Signed in successfully");
        await getUser();
        navigate("/dashboard", { replace: true });
      } else {
        const msg = res.data?.message || "Invalid email or password.";
        setFormError(msg);
        toast.error(msg);
      }
    } catch (err) {
      const msg = getApiErrorMessage(err, "Unable to sign in. Please try again.");
      setFormError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full max-w-md mx-auto">
      <div className="mb-7">
        <h1 className="font-display text-2xl font-bold text-slate-950 dark:text-white mb-1.5">
          Welcome back
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Enter your credentials to access your expense workspace.
        </p>
      </div>

      {formError && (
        <div
          role="alert"
          className="mb-5 p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-sm text-rose-700 dark:text-rose-300"
        >
          {formError}
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        <div>
          <label htmlFor="login-email" className="block text-sm font-medium text-slate-800 dark:text-slate-200 mb-1.5">
            Email address
          </label>
          <input
            id="login-email"
            type="email"
            autoFocus
            autoComplete="email"
            placeholder="you@example.com"
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? "login-email-error" : undefined}
            {...register("email", {
              required: "Email address is required",
              pattern: {
                value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
                message: "Please enter a valid email address",
              },
            })}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#191d2d] text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-violet-600"
          />
          {errors.email && (
            <p id="login-email-error" className="mt-1 text-xs text-rose-600 dark:text-rose-400">
              {errors.email.message}
            </p>
          )}
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label htmlFor="login-password" className="block text-sm font-medium text-slate-800 dark:text-slate-200">
              Password
            </label>
            <button
              type="button"
              onClick={onSwitchForgot}
              className="text-xs font-medium text-violet-700 dark:text-violet-400 hover:underline cursor-pointer"
            >
              Forgot password?
            </button>
          </div>
          <div className="relative">
            <input
              id="login-password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              placeholder="Enter your password"
              aria-invalid={Boolean(errors.password)}
              aria-describedby={errors.password ? "login-password-error" : undefined}
              {...register("password", {
                required: "Password is required",
              })}
              className="w-full px-3.5 py-2.5 pr-11 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#191d2d] text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-violet-600"
            />
            <button
              type="button"
              aria-label={showPassword ? "Hide password" : "Show password"}
              onClick={() => setShowPassword((prev) => !prev)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 p-1 cursor-pointer"
            >
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
          {errors.password && (
            <p id="login-password-error" className="mt-1 text-xs text-rose-600 dark:text-rose-400">
              {errors.password.message}
            </p>
          )}
        </div>

        <label className="flex items-center gap-2.5 text-sm text-slate-600 dark:text-slate-300 cursor-pointer select-none">
          <input
            type="checkbox"
            {...register("rememberMe")}
            className="w-4 h-4 rounded border-slate-300 text-violet-700 focus:ring-violet-600"
          />
          <span>Remember me for 30 days</span>
        </label>

        <button
          disabled={loading}
          type="submit"
          className="w-full flex items-center justify-center gap-2 bg-violet-700 hover:bg-violet-800 dark:bg-violet-600 dark:hover:bg-violet-500 disabled:opacity-60 disabled:cursor-not-allowed text-white font-semibold py-2.5 px-4 rounded-xl transition-colors cursor-pointer"
        >
          {loading && <Loader2 size={16} className="animate-spin" />}
          {loading ? "Signing in..." : "Sign In"}
        </button>
      </form>

      <p className="text-sm text-center mt-6 text-slate-600 dark:text-slate-400">
        Don&apos;t have an account?{" "}
        <button
          type="button"
          onClick={onSwitchSignup}
          className="text-violet-700 dark:text-violet-400 font-semibold hover:underline cursor-pointer"
        >
          Create account
        </button>
      </p>
    </div>
  );
};

export default LoginForm;
