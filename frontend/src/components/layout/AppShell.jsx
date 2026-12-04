import React, { useState } from "react";
import { NavLink, useNavigate } from "react-router";
import {
  Bell,
  LayoutDashboard,
  ListOrdered,
  LogOut,
  Moon,
  PiggyBank,
  Plus,
  Repeat,
  Settings,
  Sun,
  CheckCheck,
} from "lucide-react";
import toast from "react-hot-toast";
import { useAppContext } from "../../context/context";
import { useTheme } from "../../context/ThemeContext";
import api from "../../utils/api";

const NAV_ITEMS = [
  { to: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { to: "/transactions", label: "Ledger", icon: ListOrdered },
  { to: "/budgets", label: "Budgets", icon: PiggyBank },
  { to: "/recurring", label: "Goals & Bills", icon: Repeat },
  { to: "/settings", label: "Settings", icon: Settings },
];

const AppShell = ({ title, subtitle, onQuickAdd, children }) => {
  const { user, logout, notifications, fetchNotifications } = useAppContext();
  const { resolvedTheme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const [notifOpen, setNotifOpen] = useState(false);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const handleLogout = async () => {
    await logout();
    toast.success("Signed out");
    navigate("/auth", { replace: true });
  };

  const markAllRead = async () => {
    try {
      await api.post("/api/notifications/read-all");
      fetchNotifications();
    } catch {
      // ignore
    }
  };

  return (
    <div className="min-h-screen bg-[#FAFAFC] dark:bg-[#0B0D14] text-slate-900 dark:text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-white dark:bg-[#121521] border-r border-slate-200 dark:border-slate-800 z-30">
        <div className="h-16 px-6 flex items-center border-b border-slate-200 dark:border-slate-800">
          <NavLink
            to="/dashboard"
            className="font-display text-lg font-bold tracking-tight text-violet-700 dark:text-violet-400"
          >
            Ledgerly
          </NavLink>
        </div>

        <nav aria-label="Workspace Navigation" className="flex-1 px-4 py-5 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
                    isActive
                      ? "bg-violet-700 text-white dark:bg-violet-600"
                      : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80 hover:text-slate-950 dark:hover:text-white"
                  }`
                }
              >
                <Icon size={18} />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
          <div className="flex items-center gap-3 px-2">
            <div className="w-9 h-9 rounded-full bg-violet-100 dark:bg-violet-950/60 text-violet-700 dark:text-violet-300 flex items-center justify-center font-semibold text-sm overflow-hidden shrink-0">
              {user?.profilePhoto ? (
                <img src={user.profilePhoto} alt={user.name} className="w-full h-full object-cover" />
              ) : (
                user?.name?.slice(0, 1).toUpperCase() || "U"
              )}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                {user?.name || "Account"}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {user?.currency || "USD"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3.5 py-2 rounded-xl text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-rose-50 dark:hover:bg-rose-950/30 hover:text-rose-600 dark:hover:text-rose-400 transition-colors cursor-pointer"
          >
            <LogOut size={17} />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 h-16 bg-white/90 dark:bg-[#121521]/90 backdrop-blur border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h1 className="font-display text-base sm:text-lg font-bold text-slate-950 dark:text-white truncate">
              {title}
            </h1>
            {subtitle && (
              <p className="hidden sm:block text-xs text-slate-500 dark:text-slate-400 truncate">
                {subtitle}
              </p>
            )}
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <div className="relative">
              <button
                type="button"
                aria-label="Notifications"
                onClick={() => setNotifOpen((o) => !o)}
                className="relative p-2 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <Bell size={16} />
                {unreadCount > 0 && (
                  <span className="sr-only">{unreadCount} unread alerts</span>
                )}
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                    {unreadCount > 9 ? "9+" : unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 bg-white dark:bg-[#121521] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-lg p-4 z-50">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">Alerts</span>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={markAllRead}
                        className="inline-flex items-center gap-1 text-xs text-violet-700 dark:text-violet-400 hover:underline cursor-pointer"
                      >
                        <CheckCheck size={14} /> Mark all read
                      </button>
                    )}
                  </div>
                  {notifications.length === 0 ? (
                    <p className="text-xs text-slate-500 dark:text-slate-400 py-4 text-center">
                      No budget or reminder alerts yet.
                    </p>
                  ) : (
                    <ul className="space-y-2 max-h-64 overflow-y-auto">
                      {notifications.slice(0, 8).map((n) => (
                        <li
                          key={n.id}
                          className={`p-2.5 rounded-xl border text-xs ${
                            n.read
                              ? "border-slate-100 dark:border-slate-800 text-slate-500 dark:text-slate-400"
                              : "border-violet-200 dark:border-violet-900 bg-violet-50/50 dark:bg-violet-950/20 text-slate-800 dark:text-slate-200"
                          }`}
                        >
                          <p className="font-semibold">{n.title}</p>
                          <p className="mt-0.5">{n.message}</p>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={resolvedTheme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              {resolvedTheme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
            </button>

            {onQuickAdd && (
              <button
                type="button"
                onClick={onQuickAdd}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-violet-700 hover:bg-violet-800 dark:bg-violet-600 dark:hover:bg-violet-500 text-white text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus size={16} />
                <span>Add Entry</span>
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 pb-24 lg:pb-10 max-w-7xl w-full mx-auto animate-page-in">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile Navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 h-14 bg-white/95 dark:bg-[#121521]/95 backdrop-blur border-t border-slate-200 dark:border-slate-800 z-30 grid grid-cols-5"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
                  isActive
                    ? "text-violet-700 dark:text-violet-400"
                    : "text-slate-500 dark:text-slate-400"
                }`
              }
            >
              <Icon size={18} />
              <span className="truncate max-w-full px-1">{item.label}</span>
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
};

export default AppShell;
