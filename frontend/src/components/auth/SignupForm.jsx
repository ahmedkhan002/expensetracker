import React, { useState } from "react";
import { useForm } from "react-hook-form";
import { useDropzone } from "react-dropzone";
import { Eye, EyeOff, Loader2, Upload, User } from "lucide-react";
import toast from "react-hot-toast";
import api, { getApiErrorMessage } from "../../utils/api";
import { evaluatePasswordStrength } from "../../utils/format";

const SignupForm = ({ onSwitchLogin }) => {
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [profileImage, setProfileImage] = useState(null);
  const [formError, setFormError] = useState("");

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm({
    defaultValues: { fullname: "", email: "", password: "" },
  });

  const watchedPassword = watch("password", "");
  const strength = evaluatePasswordStrength(watchedPassword);

  const onDrop = (acceptedFiles) => {
    const file = acceptedFiles?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      toast.error("Profile image must be under 2MB.");
      return;
    }
    setProfileImage(Object.assign(file, { preview: URL.createObjectURL(file) }));
  };

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { "image/jpeg": [], "image/png": [], "image/webp": [] },
    multiple: false,
  });

  const onSubmit = async (data) => {
    if (loading) return;
    setFormError("");
    setLoading(true);
    try {
      const formData = new FormData();
      formData.append("fullname", data.fullname.trim());
      formData.append("email", data.email.trim());
      formData.append("password", data.password);
      if (profileImage) {
        formData.append("profileImage", profileImage);
      }

      const res = await api.post("/auth/register", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });

      if (res.data?.success) {
        toast.success("Account created! Please sign in.");
        onSwitchLogin();
      } else {
        const msg = res.data?.message || "Registration failed.";
        setFormError(msg);
        toast.error(msg);
      }
    } catch (err) {
      const msg = getApiErrorMessage(err, "Unable to create account.");
      setFormError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full max-w-md mx-auto">
      <div className="mb-6">
        <h1 className="font-display text-2xl font-bold text-slate-950 dark:text-white mb-1.5">
          Create your account
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Set up your personal ledger in under a minute.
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

      <div
        {...getRootProps()}
        role="button"
        tabIndex={0}
        aria-label="Upload optional profile photo"
        className="flex flex-col items-center w-max mx-auto mb-6 cursor-pointer focus:outline-none"
      >
        <input {...getInputProps()} />
        <div className="relative w-20 h-20 rounded-full bg-violet-50 dark:bg-violet-950/50 flex items-center justify-center border border-slate-200 dark:border-slate-700 hover:border-violet-500 transition-colors">
          {profileImage ? (
            <img
              src={profileImage.preview}
              alt="Profile avatar preview"
              className="w-20 h-20 rounded-full object-cover"
            />
          ) : (
            <User className="text-violet-700 dark:text-violet-400" size={32} />
          )}
          <div className="absolute bottom-0 right-0 bg-violet-700 rounded-full p-1.5 border-2 border-white dark:border-[#121521]">
            <Upload size={12} className="text-white" />
          </div>
        </div>
        <span className="text-xs text-slate-500 dark:text-slate-400 mt-2">
          {isDragActive ? "Drop photo here" : "Optional avatar (max 2MB)"}
        </span>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        <div>
          <label htmlFor="signup-name" className="block text-sm font-medium text-slate-800 dark:text-slate-200 mb-1.5">
            Full name
          </label>
          <input
            id="signup-name"
            type="text"
            autoFocus
            autoComplete="name"
            placeholder="Alex Morgan"
            aria-invalid={Boolean(errors.fullname)}
            {...register("fullname", {
              required: "Full name is required",
              minLength: { value: 3, message: "Must be at least 3 characters" },
              pattern: {
                value: /^[a-zA-Z]+(?: [a-zA-Z]+)*$/,
                message: "Letters and spaces only",
              },
            })}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#191d2d] text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-violet-600"
          />
          {errors.fullname && (
            <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">{errors.fullname.message}</p>
          )}
        </div>

        <div>
          <label htmlFor="signup-email" className="block text-sm font-medium text-slate-800 dark:text-slate-200 mb-1.5">
            Email address
          </label>
          <input
            id="signup-email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            aria-invalid={Boolean(errors.email)}
            {...register("email", {
              required: "Email address is required",
              pattern: {
                value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
                message: "Enter a valid email address",
              },
            })}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#191d2d] text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-violet-600"
          />
          {errors.email && (
            <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">{errors.email.message}</p>
          )}
        </div>

        <div>
          <label htmlFor="signup-password" className="block text-sm font-medium text-slate-800 dark:text-slate-200 mb-1.5">
            Password
          </label>
          <div className="relative">
            <input
              id="signup-password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              placeholder="Min 8 chars, upper, lower & symbol"
              aria-invalid={Boolean(errors.password)}
              {...register("password", {
                required: "Password is required",
                validate: (val) =>
                  evaluatePasswordStrength(val).isValid ||
                  "Use 8+ chars with uppercase, lowercase, and a special character",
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
            <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">{errors.password.message}</p>
          )}

          {watchedPassword.length > 0 && (
            <div className="mt-2.5 space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-500 dark:text-slate-400">Password strength</span>
                <span className="font-medium text-slate-700 dark:text-slate-200">{strength.label}</span>
              </div>
              <div className="grid grid-cols-5 gap-1">
                {[0, 1, 2, 3, 4].map((idx) => (
                  <div
                    key={idx}
                    className={`h-1.5 rounded-full transition-colors ${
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

        <button
          disabled={loading}
          type="submit"
          className="w-full flex items-center justify-center gap-2 bg-violet-700 hover:bg-violet-800 dark:bg-violet-600 dark:hover:bg-violet-500 disabled:opacity-60 disabled:cursor-not-allowed text-white font-semibold py-2.5 px-4 rounded-xl transition-colors cursor-pointer"
        >
          {loading && <Loader2 size={16} className="animate-spin" />}
          {loading ? "Creating account..." : "Create Account"}
        </button>
      </form>

      <p className="text-sm text-center mt-6 text-slate-600 dark:text-slate-400">
        Already have an account?{" "}
        <button
          type="button"
          onClick={onSwitchLogin}
          className="text-violet-700 dark:text-violet-400 font-semibold hover:underline cursor-pointer"
        >
          Sign in
        </button>
      </p>
    </div>
  );
};

export default SignupForm;
