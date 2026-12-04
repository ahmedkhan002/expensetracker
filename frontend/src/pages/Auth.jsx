import React, { useState } from "react";
import { Link } from "react-router";
import { Moon, Sun, TrendingUpDown } from "lucide-react";
import SignupForm from "../components/auth/SignupForm";
import LoginForm from "../components/auth/LoginForm";
import ForgotPasswordFlow from "../components/auth/ForgotPasswordFlow";
import SeoMeta from "../components/common/SeoMeta";
import { useTheme } from "../context/ThemeContext";
import loginchart from "../assets/images/loginchart.PNG";

const Auth = () => {
  const [mode, setMode] = useState("login"); // login | signup | forgot
  const { resolvedTheme, toggleTheme } = useTheme();

  return (
    <div className="min-h-screen bg-[#FAFAFC] dark:bg-[#0B0D14] text-slate-900 dark:text-slate-100 flex flex-col lg:flex-row">
      <SeoMeta
        title="Sign In – Ledgerly Expense Tracker"
        description="Sign in, create an account, or recover your password securely on Ledgerly."
        noindex={false}
      />

      {/* Left form column */}
      <div className="flex-1 flex flex-col min-h-screen px-6 py-6 sm:px-10">
        <header className="flex items-center justify-between mb-8">
          <Link
            to="/"
            className="font-display text-xl font-bold tracking-tight text-violet-700 dark:text-violet-400 whitespace-nowrap"
          >
            Ledgerly
          </Link>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={resolvedTheme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            {resolvedTheme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
          </button>
        </header>

        <main className="flex-1 flex items-center justify-center py-4 animate-page-in">
          {mode === "login" && (
            <LoginForm
              onSwitchSignup={() => setMode("signup")}
              onSwitchForgot={() => setMode("forgot")}
            />
          )}
          {mode === "signup" && <SignupForm onSwitchLogin={() => setMode("login")} />}
          {mode === "forgot" && <ForgotPasswordFlow onBackToLogin={() => setMode("login")} />}
        </main>
      </div>

      {/* Right brand panel */}
      <aside className="hidden lg:flex lg:w-[46%] bg-[#F3EFFD] dark:bg-[#121521] border-l border-slate-200 dark:border-slate-800 p-12 flex-col justify-between relative overflow-hidden">
        <div className="max-w-md">
          <div className="inline-flex items-center gap-3 p-3.5 rounded-2xl bg-white dark:bg-[#191d2d] border border-slate-200 dark:border-slate-800 mb-8">
            <div className="w-10 h-10 rounded-xl bg-violet-700 text-white flex items-center justify-center">
              <TrendingUpDown size={20} />
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Track Your Income &amp; Expenses</p>
              <p className="font-mono-num font-bold text-slate-950 dark:text-white">$430,000+</p>
            </div>
          </div>
          <h2 className="font-display text-2xl font-bold text-slate-950 dark:text-white mb-3">
            Clear financial tracking without the clutter.
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            Monitor monthly cash flow, set category budgets, automate recurring bills, and export statements in seconds.
          </p>
        </div>

        <div className="mt-8 rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#191d2d]">
          <img
            src={loginchart}
            alt="Monthly income and expense overview chart"
            className="w-full h-auto object-cover"
          />
        </div>
      </aside>
    </div>
  );
};

export default Auth;
