import React, { useState } from "react";
import { Link } from "react-router";
import { ArrowRight, CheckCircle2, Lock, PieChart, Repeat, ShieldCheck, Sun, Moon } from "lucide-react";
import SeoMeta from "../components/common/SeoMeta";
import { useAppContext } from "../context/context";
import { useTheme } from "../context/ThemeContext";

const SAMPLE_ROWS = [
  { title: "Monthly Salary", category: "Salary · Bank Transfer", date: "Dec 01", amount: "+$5,400.00", positive: true },
  { title: "Whole Foods Market", category: "Groceries · Card", date: "Dec 03", amount: "-$142.80", positive: false },
  { title: "Apartment Rent", category: "Housing · Bank Transfer", date: "Dec 01", amount: "-$1,850.00", positive: false },
  { title: "Product Consulting", category: "Freelance · Bank Transfer", date: "Dec 04", amount: "+$950.00", positive: true },
];

const FAQS = [
  {
    q: "How are financial amounts stored and calculated?",
    a: "Every income and expense entry is stored in integer minor units (cents) on the server so totals, budgets, and savings rates never suffer from floating-point rounding errors.",
  },
  {
    q: "How does the 6-digit password reset code work?",
    a: "Codes are generated with a cryptographic random generator, stored as salted HMAC hashes, expire after 10 minutes, and allow at most 5 verification attempts before invalidation.",
  },
  {
    q: "Can I export or import my transaction history?",
    a: "Yes. You can export filtered transactions as CSV or formatted PDF reports at any time, or batch-import existing records from a CSV file.",
  },
];

const Landing = () => {
  const { user } = useAppContext();
  const { resolvedTheme, toggleTheme } = useTheme();
  const [openFaq, setOpenFaq] = useState(0);

  return (
    <div className="min-h-screen bg-[#FAFAFC] dark:bg-[#0B0D14] text-slate-900 dark:text-slate-100">
      <SeoMeta
        title="Ledgerly – Personal Expense & Budget Tracker"
        description="Track income and expenses, set monthly category budgets, manage recurring bills, and reach savings goals with Ledgerly."
        noindex={false}
      />

      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-40 bg-white/90 dark:bg-[#121521]/90 backdrop-blur border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <Link
            to="/"
            className="font-display text-lg font-bold tracking-tight text-violet-700 dark:text-violet-400 whitespace-nowrap shrink-0"
          >
            Ledgerly
          </Link>

          <nav aria-label="Primary" className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300">
            <a href="#capabilities" className="hover:text-violet-700 dark:hover:text-violet-400 transition-colors whitespace-nowrap shrink-0">
              Capabilities
            </a>
            <a href="#budgets" className="hover:text-violet-700 dark:hover:text-violet-400 transition-colors whitespace-nowrap shrink-0">
              Budgets
            </a>
            <a href="#security" className="hover:text-violet-700 dark:hover:text-violet-400 transition-colors whitespace-nowrap shrink-0">
              Security
            </a>
            <a href="#faq" className="hover:text-violet-700 dark:hover:text-violet-400 transition-colors whitespace-nowrap shrink-0">
              FAQ
            </a>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={resolvedTheme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              {resolvedTheme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
            </button>
            <Link
              to={user ? "/dashboard" : "/auth"}
              className="px-4 py-2 rounded-lg bg-violet-700 hover:bg-violet-800 dark:bg-violet-600 dark:hover:bg-violet-500 text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0"
            >
              {user ? "Open Dashboard" : "Get Started"}
            </Link>
          </div>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="max-w-6xl mx-auto px-6 pt-16 pb-20 lg:pt-24 lg:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-sm font-medium text-violet-700 dark:text-violet-400 mb-3">
                Personal Finance Workspace
              </p>
              <h1
                className="font-display font-bold tracking-tight text-slate-950 dark:text-white mb-5"
                style={{ fontSize: "clamp(2.25rem, 4vw, 3.5rem)", lineHeight: 1.1, textWrap: "balance" }}
              >
                Track every dollar and stay ahead of monthly budgets.
              </h1>
              <p className="text-base text-slate-600 dark:text-slate-300 max-w-xl mb-8 leading-relaxed">
                Ledgerly brings income, expenses, category limits, recurring bills, and savings goals into a single clear workspace with instant CSV and PDF reporting.
              </p>
              <div className="flex flex-wrap items-center gap-4">
                <Link
                  to={user ? "/dashboard" : "/auth"}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-violet-700 hover:bg-violet-800 dark:bg-violet-600 dark:hover:bg-violet-500 text-white font-semibold text-sm transition-colors whitespace-nowrap shrink-0"
                >
                  {user ? "Go to Dashboard" : "Create Free Account"}
                  <ArrowRight size={16} />
                </Link>
                {!user && (
                  <Link
                    to="/auth"
                    className="px-4 py-3 text-sm font-medium text-slate-700 dark:text-slate-300 hover:text-violet-700 dark:hover:text-violet-400 transition-colors whitespace-nowrap shrink-0"
                  >
                    Sign in to existing account
                  </Link>
                )}
              </div>
              <div className="mt-8 pt-6 border-t border-slate-200 dark:border-slate-800 flex flex-wrap gap-6 text-xs text-slate-500 dark:text-slate-400">
                <span>Multi-currency formatting</span>
                <span aria-hidden="true">·</span>
                <span>CSV &amp; PDF exports</span>
                <span aria-hidden="true">·</span>
                <span>Integer-cent precision</span>
              </div>
            </div>

            {/* Interactive workspace preview card */}
            <div className="lg:col-span-6 bg-white dark:bg-[#121521] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800 mb-5">
                  <div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">Net Monthly Balance</p>
                    <p className="font-mono-num text-2xl font-bold text-slate-950 dark:text-white mt-0.5">
                      $4,357.20
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-slate-500 dark:text-slate-400">Savings Rate</p>
                    <p className="font-mono-num text-lg font-semibold text-emerald-600 dark:text-emerald-400 mt-0.5">
                      68.6%
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4 mb-6">
                  <div className="p-4 rounded-xl bg-[#FAFAFC] dark:bg-[#191d2d] border border-slate-200 dark:border-slate-800">
                    <p className="text-xs text-slate-500 dark:text-slate-400">Total Income</p>
                    <p className="font-mono-num text-lg font-semibold text-slate-900 dark:text-slate-100 mt-1">
                      $6,350.00
                    </p>
                  </div>
                  <div className="p-4 rounded-xl bg-[#FAFAFC] dark:bg-[#191d2d] border border-slate-200 dark:border-slate-800">
                    <p className="text-xs text-slate-500 dark:text-slate-400">Total Expenses</p>
                    <p className="font-mono-num text-lg font-semibold text-slate-900 dark:text-slate-100 mt-1">
                      $1,992.80
                    </p>
                  </div>
                </div>

                <div className="space-y-2">
                  {SAMPLE_ROWS.map((row) => (
                    <div
                      key={row.title}
                      className="flex items-center justify-between py-2.5 border-b last:border-b-0 border-slate-100 dark:border-slate-800/80"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">{row.title}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          {row.category} · {row.date}
                        </p>
                      </div>
                      <span
                        className={`font-mono-num text-sm font-semibold shrink-0 ml-4 ${
                          row.positive
                            ? "text-emerald-600 dark:text-emerald-400"
                            : "text-rose-600 dark:text-rose-400"
                        }`}
                      >
                        {row.amount}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Capabilities Bento Grid */}
        <section id="capabilities" className="max-w-6xl mx-auto px-6 py-16 border-t border-slate-200 dark:border-slate-800">
          <div className="max-w-2xl mb-12">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-950 dark:text-white mb-3">
              Built for daily clarity and accurate monthly planning
            </h2>
            <p className="text-slate-600 dark:text-slate-300">
              Every module works together so a single logged expense updates your cash flow, category budgets, and savings forecasts immediately.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <article className="md:col-span-2 bg-white dark:bg-[#121521] border border-slate-200 dark:border-slate-800 rounded-2xl p-7">
              <div className="flex items-center gap-3 text-violet-700 dark:text-violet-400 mb-4">
                <PieChart size={20} />
                <h3 className="font-display text-lg font-semibold text-slate-950 dark:text-white">
                  01. Full-Control Transaction Ledger
                </h3>
              </div>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed mb-5">
                Filter across date ranges, categories, payment methods, and amount bounds. Edit mistakes inline, attach receipt images, or undo accidental deletions with one click.
              </p>
              <div className="flex flex-wrap gap-x-6 gap-y-2 text-xs text-slate-500 dark:text-slate-400">
                <span>Debounced search</span>
                <span aria-hidden="true">·</span>
                <span>CSV import &amp; export</span>
                <span aria-hidden="true">·</span>
                <span>PDF statement download</span>
              </div>
            </article>

            <article id="budgets" className="bg-white dark:bg-[#121521] border border-slate-200 dark:border-slate-800 rounded-2xl p-7">
              <div className="flex items-center gap-3 text-violet-700 dark:text-violet-400 mb-4">
                <CheckCircle2 size={20} />
                <h3 className="font-display text-lg font-semibold text-slate-950 dark:text-white">
                  02. Monthly Budgets
                </h3>
              </div>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                Assign monthly caps per category and receive clear warning alerts when spending crosses your custom threshold.
              </p>
            </article>

            <article className="bg-white dark:bg-[#121521] border border-slate-200 dark:border-slate-800 rounded-2xl p-7">
              <div className="flex items-center gap-3 text-violet-700 dark:text-violet-400 mb-4">
                <Repeat size={20} />
                <h3 className="font-display text-lg font-semibold text-slate-950 dark:text-white">
                  03. Recurring Bills &amp; Goals
                </h3>
              </div>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                Schedule salary deposits, rent, and subscriptions with one-click logging while tracking progress toward dedicated savings targets.
              </p>
            </article>

            <article id="security" className="md:col-span-2 bg-white dark:bg-[#121521] border border-slate-200 dark:border-slate-800 rounded-2xl p-7">
              <div className="flex items-center gap-3 text-violet-700 dark:text-violet-400 mb-4">
                <ShieldCheck size={20} />
                <h3 className="font-display text-lg font-semibold text-slate-950 dark:text-white">
                  04. Hardened Account &amp; Session Security
                </h3>
              </div>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed mb-5">
                Passwords are salted and hashed with bcrypt, sessions rotate via HttpOnly cookies, and password resets use single-use 6-digit hashed verification codes with brute-force lockout.
              </p>
              <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <Lock size={14} className="text-violet-700 dark:text-violet-400" />
                <span>Per-user isolated data · CSRF &amp; rate-limit protection · Zero third-party trackers</span>
              </div>
            </article>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="max-w-4xl mx-auto px-6 py-16 border-t border-slate-200 dark:border-slate-800">
          <h2 className="font-display text-2xl font-bold text-slate-950 dark:text-white mb-8">
            Frequently asked questions
          </h2>
          <div className="divide-y divide-slate-200 dark:divide-slate-800 border-y border-slate-200 dark:border-slate-800">
            {FAQS.map((item, idx) => (
              <div key={item.q} className="py-5">
                <button
                  type="button"
                  aria-expanded={openFaq === idx}
                  onClick={() => setOpenFaq(openFaq === idx ? -1 : idx)}
                  className="w-full flex items-center justify-between text-left font-medium text-slate-900 dark:text-slate-100 cursor-pointer gap-4"
                >
                  <span>{item.q}</span>
                  <span className="text-violet-700 dark:text-violet-400 font-mono-num text-lg shrink-0">
                    {openFaq === idx ? "−" : "+"}
                  </span>
                </button>
                {openFaq === idx && (
                  <p className="mt-3 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {item.a}
                  </p>
                )}
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 dark:border-slate-800 py-8">
        <div className="max-w-6xl mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
          <span className="font-display font-semibold text-slate-800 dark:text-slate-200">Ledgerly</span>
          <div className="flex items-center gap-6">
            <Link to="/auth" className="hover:text-violet-700 dark:hover:text-violet-400">Sign In</Link>
            <a href="#capabilities" className="hover:text-violet-700 dark:hover:text-violet-400">Features</a>
            <a href="#security" className="hover:text-violet-700 dark:hover:text-violet-400">Security</a>
          </div>
          <span>© {new Date().getFullYear()} Ledgerly</span>
        </div>
      </footer>
    </div>
  );
};

export default Landing;
