import React, { useState } from "react";
import { Loader2, Trash2, Upload } from "lucide-react";
import { useNavigate } from "react-router";
import toast from "react-hot-toast";
import AppShell from "../components/layout/AppShell";
import SeoMeta from "../components/common/SeoMeta";
import api, { getApiErrorMessage } from "../utils/api";
import { CURRENCIES, evaluatePasswordStrength } from "../utils/format";
import { useAppContext } from "../context/context";
import { useTheme } from "../context/ThemeContext";

const SettingsPage = () => {
  const { user, getUser, logout } = useAppContext();
  const { theme, setTheme } = useTheme();
  const navigate = useNavigate();

  const [fullname, setFullname] = useState(user?.name || "");
  const [email, setEmail] = useState(user?.email || "");
  const [currency, setCurrency] = useState(user?.currency || "USD");
  const [dateFormat, setDateFormat] = useState(user?.dateFormat || "MM/DD/YYYY");
  const [budgetAlerts, setBudgetAlerts] = useState(user?.notifications?.budgetAlerts ?? true);
  const [recurringReminders, setRecurringReminders] = useState(
    user?.notifications?.recurringReminders ?? true
  );
  const [monthlyEmailSummary, setMonthlyEmailSummary] = useState(
    user?.notifications?.monthlyEmailSummary ?? false
  );
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);

  const [deletePassword, setDeletePassword] = useState("");
  const [deletingAccount, setDeletingAccount] = useState(false);

  const strength = evaluatePasswordStrength(newPassword);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await api.patch("/user/profile", {
        fullname: fullname.trim(),
        email: email.trim(),
        currency,
        dateFormat,
        themePreference: theme,
        notifications: {
          budgetAlerts,
          recurringReminders,
          monthlyEmailSummary,
        },
      });
      if (res.data?.success) {
        toast.success("Settings saved");
        await getUser();
      }
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Failed to update settings"));
    } finally {
      setSavingProfile(false);
    }
  };

  const handleAvatarUpload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const fd = new FormData();
    fd.append("image", file);
    try {
      const res = await api.post("/user/upload", fd, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      if (res.data?.success) {
        toast.success("Profile photo updated");
        await getUser();
      }
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Failed to upload photo"));
    }
  };

  const handleRemoveAvatar = async () => {
    try {
      await api.post("/user/delete-file");
      toast.success("Profile photo removed");
      await getUser();
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Could not remove photo"));
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (!strength.isValid) {
      toast.error("New password must be 8+ chars with upper, lower, and symbol.");
      return;
    }
    setSavingPassword(true);
    try {
      const res = await api.patch("/user/change-password", {
        currentPassword,
        newPassword,
      });
      if (res.data?.success) {
        toast.success("Password updated");
        setCurrentPassword("");
        setNewPassword("");
      }
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Could not update password"));
    } finally {
      setSavingPassword(false);
    }
  };

  const handleDeleteAccount = async (e) => {
    e.preventDefault();
    if (!deletePassword) {
      toast.error("Enter your password to confirm account deletion.");
      return;
    }
    setDeletingAccount(true);
    try {
      const res = await api.delete("/user/account", { data: { password: deletePassword } });
      if (res.data?.success) {
        toast.success("Account deleted");
        await logout();
        navigate("/", { replace: true });
      }
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Account deletion failed"));
    } finally {
      setDeletingAccount(false);
    }
  };

  return (
    <AppShell title="Settings & Profile" subtitle="Manage account details, currency, appearance, and security">
      <SeoMeta title="Settings – Ledgerly" description="Account settings." noindex={true} />

      <div className="max-w-3xl space-y-6">
        {/* Profile & Preferences */}
        <form
          onSubmit={handleSaveProfile}
          className="bg-white dark:bg-[#121521] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-full bg-violet-100 dark:bg-violet-950/50 text-violet-700 dark:text-violet-300 flex items-center justify-center text-xl font-bold overflow-hidden">
                {user?.profilePhoto ? (
                  <img src={user.profilePhoto} alt={user.name} className="w-full h-full object-cover" />
                ) : (
                  user?.name?.slice(0, 1).toUpperCase() || "U"
                )}
              </div>
              <div>
                <h2 className="font-display text-base font-bold text-slate-950 dark:text-white">
                  Profile &amp; Preferences
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Update your identity, display currency, and theme.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800">
                <Upload size={13} /> Change photo
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={handleAvatarUpload}
                />
              </label>
              {user?.profilePhoto && (
                <button
                  type="button"
                  onClick={handleRemoveAvatar}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                >
                  Remove
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Full Name
              </label>
              <input
                type="text"
                required
                value={fullname}
                onChange={(e) => setFullname(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#191d2d] text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Email Address
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#191d2d] text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Currency
              </label>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#191d2d] text-sm"
              >
                {CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code} ({c.symbol}) – {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Date Format
              </label>
              <select
                value={dateFormat}
                onChange={(e) => setDateFormat(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#191d2d] text-sm"
              >
                <option value="MM/DD/YYYY">MM/DD/YYYY</option>
                <option value="DD/MM/YYYY">DD/MM/YYYY</option>
                <option value="YYYY-MM-DD">YYYY-MM-DD</option>
              </select>
            </div>
          </div>

          <div>
            <span className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
              Theme
            </span>
            <div className="inline-flex gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#191d2d]">
              {["light", "dark", "system"].map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setTheme(mode)}
                  className={`px-4 py-1.5 rounded-lg text-xs font-medium capitalize cursor-pointer ${
                    theme === mode
                      ? "bg-white dark:bg-[#121521] text-violet-700 dark:text-violet-400 shadow-sm"
                      : "text-slate-600 dark:text-slate-400"
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2.5 pt-2">
            <span className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Notifications &amp; Summaries
            </span>
            <label className="flex items-center gap-2.5 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={budgetAlerts}
                onChange={(e) => setBudgetAlerts(e.target.checked)}
                className="w-4 h-4 rounded text-violet-700"
              />
              Alert me when a category approaches or exceeds its monthly budget
            </label>
            <label className="flex items-center gap-2.5 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={recurringReminders}
                onChange={(e) => setRecurringReminders(e.target.checked)}
                className="w-4 h-4 rounded text-violet-700"
              />
              Show reminders for upcoming recurring bills
            </label>
            <label className="flex items-center gap-2.5 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={monthlyEmailSummary}
                onChange={(e) => setMonthlyEmailSummary(e.target.checked)}
                className="w-4 h-4 rounded text-violet-700"
              />
              Receive optional monthly email summary
            </label>
          </div>

          <div className="flex justify-end">
            <button
              disabled={savingProfile}
              type="submit"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-violet-700 hover:bg-violet-800 disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
            >
              {savingProfile && <Loader2 size={15} className="animate-spin" />}
              Save Settings
            </button>
          </div>
        </form>

        {/* Change Password */}
        <form
          onSubmit={handleChangePassword}
          className="bg-white dark:bg-[#121521] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4"
        >
          <h2 className="font-display text-base font-bold text-slate-950 dark:text-white">
            Change Password
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Current Password
              </label>
              <input
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#191d2d] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                New Password ({newPassword ? strength.label : "Min 8 chars"})
              </label>
              <input
                type="password"
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#191d2d] text-sm"
              />
            </div>
          </div>
          <div className="flex justify-end">
            <button
              disabled={savingPassword}
              type="submit"
              className="inline-flex items-center gap-2 px-5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-sm font-semibold cursor-pointer"
            >
              {savingPassword && <Loader2 size={15} className="animate-spin" />}
              Update Password
            </button>
          </div>
        </form>

        {/* Danger Zone */}
        <form
          onSubmit={handleDeleteAccount}
          className="bg-white dark:bg-[#121521] border border-rose-200 dark:border-rose-900/60 rounded-2xl p-6 space-y-4"
        >
          <h2 className="font-display text-base font-bold text-rose-700 dark:text-rose-400">
            Delete Account
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Permanently remove your account, transactions, budgets, and savings goals. This cannot be undone.
          </p>
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              type="password"
              required
              value={deletePassword}
              onChange={(e) => setDeletePassword(e.target.value)}
              placeholder="Confirm with current password"
              className="flex-1 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#191d2d] text-sm"
            />
            <button
              disabled={deletingAccount}
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold cursor-pointer"
            >
              <Trash2 size={15} />
              {deletingAccount ? "Deleting..." : "Delete Account"}
            </button>
          </div>
        </form>
      </div>
    </AppShell>
  );
};

export default SettingsPage;
