import React, { useCallback, useEffect, useState } from "react";
import { Play, Plus, Target, Trash2 } from "lucide-react";
import toast from "react-hot-toast";
import AppShell from "../components/layout/AppShell";
import SeoMeta from "../components/common/SeoMeta";
import api, { getApiErrorMessage } from "../utils/api";
import { formatCalendarDate, formatMoneyCents, getCurrentIsoDate } from "../utils/format";
import { useAppContext } from "../context/context";

const RecurringGoalsPage = () => {
  const { user, getUser } = useAppContext();
  const [recurring, setRecurring] = useState([]);
  const [goals, setGoals] = useState([]);
  const [loading, setLoading] = useState(true);

  // Recurring form
  const [recType, setRecType] = useState("expense");
  const [recTitle, setRecTitle] = useState("");
  const [recAmount, setRecAmount] = useState("");
  const [recCategory, setRecCategory] = useState("Subscriptions");
  const [recFreq, setRecFreq] = useState("monthly");
  const [recDate, setRecDate] = useState(getCurrentIsoDate());

  // Goal form
  const [goalTitle, setGoalTitle] = useState("");
  const [goalTarget, setGoalTarget] = useState("");
  const [goalCurrent, setGoalCurrent] = useState("");
  const [goalDeadline, setGoalDeadline] = useState("");
  const [contribAmounts, setContribAmounts] = useState({});

  const currency = user?.currency || "USD";
  const locale = user?.locale || "en-US";
  const dateFormat = user?.dateFormat || "MM/DD/YYYY";

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [rRes, gRes] = await Promise.all([api.get("/api/recurring"), api.get("/api/goals")]);
      if (rRes.data?.success) setRecurring(rRes.data.items || []);
      if (gRes.data?.success) setGoals(gRes.data.goals || []);
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Failed to load recurring items and goals"));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleAddRecurring = async (e) => {
    e.preventDefault();
    const num = Number(recAmount);
    if (!recTitle.trim() || !Number.isFinite(num) || num <= 0) {
      toast.error("Provide a valid title and positive amount.");
      return;
    }
    try {
      const res = await api.post("/api/recurring", {
        type: recType,
        title: recTitle.trim(),
        amount: num,
        categoryName: recCategory.trim() || "Subscriptions",
        frequency: recFreq,
        nextDueDate: recDate,
      });
      if (res.data?.success) {
        toast.success("Recurring rule created");
        setRecTitle("");
        setRecAmount("");
        loadAll();
      }
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Could not create recurring rule"));
    }
  };

  const handleRunRecurring = async (id) => {
    try {
      const res = await api.post(`/api/recurring/${id}/run`);
      if (res.data?.success) {
        toast.success("Logged occurrence to ledger and updated next due date");
        await getUser();
        loadAll();
      }
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Could not run recurring entry"));
    }
  };

  const handleDeleteRecurring = async (id) => {
    try {
      await api.delete(`/api/recurring/${id}`);
      toast.success("Recurring rule deleted");
      loadAll();
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Delete failed"));
    }
  };

  const handleAddGoal = async (e) => {
    e.preventDefault();
    const target = Number(goalTarget);
    const current = Number(goalCurrent || 0);
    if (!goalTitle.trim() || !Number.isFinite(target) || target <= 0) {
      toast.error("Provide a goal title and positive target amount.");
      return;
    }
    try {
      const res = await api.post("/api/goals", {
        title: goalTitle.trim(),
        targetAmount: target,
        currentAmount: Number.isFinite(current) && current >= 0 ? current : 0,
        deadline: goalDeadline || null,
      });
      if (res.data?.success) {
        toast.success("Savings goal added");
        setGoalTitle("");
        setGoalTarget("");
        setGoalCurrent("");
        setGoalDeadline("");
        loadAll();
      }
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Could not create savings goal"));
    }
  };

  const handleContribute = async (goalId) => {
    const val = Number(contribAmounts[goalId]);
    if (!Number.isFinite(val) || val <= 0) {
      toast.error("Enter a positive contribution amount.");
      return;
    }
    try {
      const res = await api.post(`/api/goals/${goalId}/contribute`, { amount: val });
      if (res.data?.success) {
        toast.success("Contribution added");
        setContribAmounts((prev) => ({ ...prev, [goalId]: "" }));
        loadAll();
      }
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Contribution failed"));
    }
  };

  const handleDeleteGoal = async (id) => {
    try {
      await api.delete(`/api/goals/${id}`);
      toast.success("Goal removed");
      loadAll();
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Delete failed"));
    }
  };

  return (
    <AppShell title="Goals & Recurring Bills" subtitle="Automate repeating income/bills and track savings targets">
      <SeoMeta title="Goals & Recurring – Ledgerly" description="Recurring transactions and savings goals." noindex={true} />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recurring Transactions */}
        <section className="bg-white dark:bg-[#121521] border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <h2 className="font-display text-base font-bold text-slate-950 dark:text-white mb-4">
            Recurring Bills &amp; Income
          </h2>

          <form onSubmit={handleAddRecurring} className="space-y-3 pb-5 mb-5 border-b border-slate-200 dark:border-slate-800">
            <div className="grid grid-cols-2 gap-2">
              <select
                value={recType}
                onChange={(e) => {
                  setRecType(e.target.value);
                  setRecCategory(e.target.value === "income" ? "Salary" : "Subscriptions");
                }}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#191d2d] text-sm"
              >
                <option value="expense">Expense (Rent, Sub)</option>
                <option value="income">Income (Salary)</option>
              </select>
              <select
                value={recFreq}
                onChange={(e) => setRecFreq(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#191d2d] text-sm"
              >
                <option value="weekly">Weekly</option>
                <option value="biweekly">Biweekly</option>
                <option value="monthly">Monthly</option>
                <option value="yearly">Yearly</option>
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="text"
                required
                value={recTitle}
                onChange={(e) => setRecTitle(e.target.value)}
                placeholder="e.g., Apartment Rent"
                className="sm:col-span-2 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#191d2d] text-sm"
              />
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={recAmount}
                onChange={(e) => setRecAmount(e.target.value)}
                placeholder="Amount"
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#191d2d] text-sm font-mono-num"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="text"
                value={recCategory}
                onChange={(e) => setRecCategory(e.target.value)}
                placeholder="Category"
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#191d2d] text-sm"
              />
              <input
                type="date"
                value={recDate}
                onChange={(e) => setRecDate(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#191d2d] text-sm font-mono-num"
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-violet-700 hover:bg-violet-800 text-white text-sm font-semibold cursor-pointer"
              >
                <Plus size={15} /> Add Rule
              </button>
            </div>
          </form>

          {loading ? (
            <div className="h-24 rounded-xl bg-slate-100 dark:bg-slate-800 animate-pulse" />
          ) : recurring.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 py-8 text-center">
              No recurring transactions yet. Add your salary, rent, or subscriptions above.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {recurring.map((r) => (
                <li key={r.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">{r.title}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {r.frequency} · Next: {formatCalendarDate(r.nextDueDate, dateFormat)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`font-mono-num text-sm font-semibold ${
                        r.type === "income"
                          ? "text-emerald-600 dark:text-emerald-400"
                          : "text-rose-600 dark:text-rose-400"
                      }`}
                    >
                      {r.type === "income" ? "+" : "-"}
                      {formatMoneyCents(r.amountCents, currency, locale)}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRunRecurring(r.id)}
                      title="Log transaction now"
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-violet-50 dark:bg-violet-950/50 text-violet-700 dark:text-violet-300 text-xs font-medium hover:bg-violet-100 cursor-pointer"
                    >
                      <Play size={12} /> Log
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete ${r.title}`}
                      onClick={() => handleDeleteRecurring(r.id)}
                      className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Savings Goals */}
        <section className="bg-white dark:bg-[#121521] border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <h2 className="font-display text-base font-bold text-slate-950 dark:text-white mb-4">
            Savings Goals
          </h2>

          <form onSubmit={handleAddGoal} className="space-y-3 pb-5 mb-5 border-b border-slate-200 dark:border-slate-800">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="text"
                required
                value={goalTitle}
                onChange={(e) => setGoalTitle(e.target.value)}
                placeholder="e.g., Emergency Fund"
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#191d2d] text-sm"
              />
              <input
                type="number"
                step="0.01"
                min="1"
                required
                value={goalTarget}
                onChange={(e) => setGoalTarget(e.target.value)}
                placeholder="Target amount"
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#191d2d] text-sm font-mono-num"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="number"
                step="0.01"
                min="0"
                value={goalCurrent}
                onChange={(e) => setGoalCurrent(e.target.value)}
                placeholder="Saved so far"
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#191d2d] text-sm font-mono-num"
              />
              <input
                type="date"
                value={goalDeadline}
                onChange={(e) => setGoalDeadline(e.target.value)}
                aria-label="Target deadline"
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#191d2d] text-sm font-mono-num"
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-violet-700 hover:bg-violet-800 text-white text-sm font-semibold cursor-pointer"
              >
                <Target size={15} /> Add Goal
              </button>
            </div>
          </form>

          {loading ? (
            <div className="h-24 rounded-xl bg-slate-100 dark:bg-slate-800 animate-pulse" />
          ) : goals.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 py-8 text-center">
              No savings goals yet. Create your first target above.
            </p>
          ) : (
            <ul className="space-y-5">
              {goals.map((g) => {
                const pct = Math.min(100, Math.round((g.currentCents / g.targetCents) * 100));
                return (
                  <li key={g.id} className="space-y-2 pb-4 border-b last:border-b-0 border-slate-100 dark:border-slate-800">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {g.icon} {g.title}
                        </p>
                        {g.deadline && (
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            Target date: {formatCalendarDate(g.deadline, dateFormat)}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono-num text-xs text-slate-600 dark:text-slate-300">
                          {formatMoneyCents(g.currentCents, currency, locale)} /{" "}
                          {formatMoneyCents(g.targetCents, currency, locale)} ({pct}%)
                        </span>
                        <button
                          type="button"
                          aria-label={`Delete ${g.title}`}
                          onClick={() => handleDeleteGoal(g.id)}
                          className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>

                    <div className="h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-violet-600 transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <input
                        type="number"
                        step="0.01"
                        min="0.01"
                        value={contribAmounts[g.id] || ""}
                        onChange={(e) =>
                          setContribAmounts((prev) => ({ ...prev, [g.id]: e.target.value }))
                        }
                        placeholder="Add funds"
                        className="w-32 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#191d2d] text-xs font-mono-num"
                      />
                      <button
                        type="button"
                        onClick={() => handleContribute(g.id)}
                        className="px-3 py-1.5 rounded-lg bg-violet-50 dark:bg-violet-950/50 text-violet-700 dark:text-violet-300 text-xs font-semibold hover:bg-violet-100 cursor-pointer"
                      >
                        + Contribute
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </AppShell>
  );
};

export default RecurringGoalsPage;
