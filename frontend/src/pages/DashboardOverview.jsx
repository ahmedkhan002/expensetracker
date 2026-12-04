import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import {
  ArrowDownRight,
  ArrowUpRight,
  CreditCard,
  HandCoins,
  Percent,
  Plus,
  RefreshCw,
  WalletMinimal,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import AppShell from "../components/layout/AppShell";
import SeoMeta from "../components/common/SeoMeta";
import TransactionModal from "../components/transactions/TransactionModal";
import api, { getApiErrorMessage } from "../utils/api";
import {
  formatCalendarDate,
  formatMoneyCents,
  formatMonthLabel,
  getCurrentMonth,
} from "../utils/format";
import { useAppContext } from "../context/context";

const CHART_COLORS = ["#6D28D9", "#8B5CF6", "#10B981", "#F59E0B", "#EF4444", "#0EA5E9"];

const DashboardOverview = () => {
  const { user } = useAppContext();
  const [month, setMonth] = useState(getCurrentMonth());
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [modalOpen, setModalOpen] = useState(false);

  const currency = user?.currency || "USD";
  const locale = user?.locale || "en-US";
  const dateFormat = user?.dateFormat || "MM/DD/YYYY";

  const loadSummary = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await api.get("/api/analytics/summary", { params: { month } });
      if (res.data?.success) {
        setSummary(res.data.summary);
      } else {
        setError(res.data?.message || "Could not load summary.");
      }
    } catch (err) {
      setError(getApiErrorMessage(err, "Unable to load analytics."));
    } finally {
      setLoading(false);
    }
  }, [month]);

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  const trendData = (summary?.monthlyTrends || []).map((m) => ({
    month: formatMonthLabel(m.month),
    Income: Number((m.incomeCents / 100).toFixed(2)),
    Expenses: Number((m.expenseCents / 100).toFixed(2)),
  }));

  const pieData = (summary?.expenseBreakdown || []).slice(0, 6).map((item, idx) => ({
    name: item.name,
    value: Number((item.amountCents / 100).toFixed(2)),
    color: item.color || CHART_COLORS[idx % CHART_COLORS.length],
  }));

  return (
    <AppShell
      title="Financial Overview"
      subtitle="Monthly cash flow, category allocation, and budget health"
      onQuickAdd={() => setModalOpen(true)}
    >
      <SeoMeta
        title="Dashboard – Ledgerly Expense Tracker"
        description="Private expense tracker dashboard."
        noindex={true}
      />

      {/* Month Filter Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div className="flex items-center gap-3">
          <label htmlFor="overview-month" className="text-xs font-medium text-slate-600 dark:text-slate-400">
            Reporting month
          </label>
          <input
            id="overview-month"
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#121521] text-sm font-mono-num"
          />
        </div>
        <button
          type="button"
          onClick={loadSummary}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
        >
          <RefreshCw size={13} />
          Refresh
        </button>
      </div>

      {error && (
        <div className="mb-6 p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 flex items-center justify-between gap-4">
          <p className="text-sm text-rose-700 dark:text-rose-300">{error}</p>
          <button
            type="button"
            onClick={loadSummary}
            className="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-medium cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* KPI Row */}
      {loading && !summary ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-28 rounded-2xl bg-white dark:bg-[#121521] border border-slate-200 dark:border-slate-800 animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
          <div className="bg-white dark:bg-[#121521] border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Net Balance</span>
              <CreditCard size={18} className="text-violet-700 dark:text-violet-400" />
            </div>
            <p className="font-mono-num text-2xl font-bold text-slate-950 dark:text-white">
              {formatMoneyCents(summary?.totalBalanceCents || 0, currency, locale)}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {summary?.transactionCount || 0} total entries
            </p>
          </div>

          <div className="bg-white dark:bg-[#121521] border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Income</span>
              <WalletMinimal size={18} className="text-emerald-600 dark:text-emerald-400" />
            </div>
            <p className="font-mono-num text-2xl font-bold text-slate-950 dark:text-white">
              {formatMoneyCents(summary?.totalIncomeCents || 0, currency, locale)}
            </p>
            <p className="text-xs text-emerald-600 dark:text-emerald-400 mt-1 font-mono-num">
              {formatMoneyCents(summary?.monthIncomeCents || 0, currency, locale)} this month
            </p>
          </div>

          <div className="bg-white dark:bg-[#121521] border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Expenses</span>
              <HandCoins size={18} className="text-rose-600 dark:text-rose-400" />
            </div>
            <p className="font-mono-num text-2xl font-bold text-slate-950 dark:text-white">
              {formatMoneyCents(summary?.totalExpenseCents || 0, currency, locale)}
            </p>
            <p className="text-xs text-rose-600 dark:text-rose-400 mt-1 font-mono-num">
              {formatMoneyCents(summary?.monthExpenseCents || 0, currency, locale)} this month
            </p>
          </div>

          <div className="bg-white dark:bg-[#121521] border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Savings Rate</span>
              <Percent size={18} className="text-violet-700 dark:text-violet-400" />
            </div>
            <p className="font-mono-num text-2xl font-bold text-slate-950 dark:text-white">
              {summary?.savingsRate ?? 0}%
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Share of income retained
            </p>
          </div>
        </div>
      )}

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mb-6">
        <div className="lg:col-span-7 bg-white dark:bg-[#121521] border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display font-semibold text-base text-slate-950 dark:text-white">
              6-Month Cash Flow Trend
            </h2>
            <span className="text-xs text-slate-500 dark:text-slate-400">Income vs Expenses</span>
          </div>
          {trendData.some((d) => d.Income > 0 || d.Expenses > 0) ? (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={trendData} margin={{ top: 10, right: 8, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
                  <XAxis dataKey="month" tick={{ fontSize: 12, fill: "#94a3b8" }} />
                  <YAxis tick={{ fontSize: 12, fill: "#94a3b8" }} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="Income" fill="#6D28D9" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="Expenses" fill="#EF4444" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-72 flex flex-col items-center justify-center text-center px-4">
              <p className="text-sm text-slate-500 dark:text-slate-400 mb-3">
                No cash flow data recorded yet.
              </p>
              <button
                type="button"
                onClick={() => setModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-violet-700 text-white text-xs font-semibold cursor-pointer"
              >
                <Plus size={14} /> Log First Entry
              </button>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 bg-white dark:bg-[#121521] border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display font-semibold text-base text-slate-950 dark:text-white">
              Expense Breakdown
            </h2>
            <span className="text-xs text-slate-500 dark:text-slate-400">By category</span>
          </div>
          {pieData.length > 0 ? (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData}
                    cx="50%"
                    cy="50%"
                    innerRadius={62}
                    outerRadius={92}
                    paddingAngle={4}
                    dataKey="value"
                  >
                    {pieData.map((entry, i) => (
                      <Cell key={entry.name + i} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-72 flex items-center justify-center text-sm text-slate-500 dark:text-slate-400">
              Add expenses to see category distribution.
            </div>
          )}
        </div>
      </div>

      {/* Bottom Row: Recent Transactions & Budget Health */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white dark:bg-[#121521] border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display font-semibold text-base text-slate-950 dark:text-white">
              Recent Transactions
            </h2>
            <Link
              to="/transactions"
              className="text-xs font-medium text-violet-700 dark:text-violet-400 hover:underline flex items-center gap-1"
            >
              View Ledger <ArrowUpRight size={14} />
            </Link>
          </div>
          {summary?.recentTransactions?.length > 0 ? (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {summary.recentTransactions.map((tx) => (
                <li key={tx.id} className="py-3 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="text-xl shrink-0">{tx.icon}</span>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                        {tx.title}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {tx.categoryName} · {formatCalendarDate(tx.date, dateFormat)}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`font-mono-num text-sm font-semibold inline-flex items-center gap-1 shrink-0 ${
                      tx.type === "income"
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-rose-600 dark:text-rose-400"
                    }`}
                  >
                    {tx.type === "income" ? "+" : "-"}
                    {formatMoneyCents(tx.amountCents, currency, locale)}
                    {tx.type === "income" ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-slate-500 dark:text-slate-400 py-8 text-center">
              No transactions logged yet.
            </p>
          )}
        </div>

        <div className="lg:col-span-5 bg-white dark:bg-[#121521] border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display font-semibold text-base text-slate-950 dark:text-white">
              Monthly Budget Progress
            </h2>
            <Link
              to="/budgets"
              className="text-xs font-medium text-violet-700 dark:text-violet-400 hover:underline"
            >
              Manage
            </Link>
          </div>
          {summary?.budgets?.length > 0 ? (
            <ul className="space-y-4">
              {summary.budgets.slice(0, 4).map((b) => (
                <li key={b.id}>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="font-medium text-slate-800 dark:text-slate-200">{b.categoryName}</span>
                    <span className="font-mono-num text-slate-600 dark:text-slate-400">
                      {formatMoneyCents(b.spentCents, currency, locale)} /{" "}
                      {formatMoneyCents(b.limitCents, currency, locale)} ({b.percentage}%)
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        b.status === "exceeded"
                          ? "bg-rose-600"
                          : b.status === "warning"
                          ? "bg-amber-500"
                          : "bg-violet-600"
                      }`}
                      style={{ width: `${Math.min(100, b.percentage)}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <div className="py-8 text-center">
              <p className="text-sm text-slate-500 dark:text-slate-400 mb-3">
                No monthly category budgets set for {formatMonthLabel(month)}.
              </p>
              <Link
                to="/budgets"
                className="inline-flex items-center px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Create Budget
              </Link>
            </div>
          )}
        </div>
      </div>

      <TransactionModal open={modalOpen} onClose={() => setModalOpen(false)} onSaved={loadSummary} />
    </AppShell>
  );
};

export default DashboardOverview;
