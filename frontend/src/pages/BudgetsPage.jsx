import React, { useCallback, useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, Plus, Trash2 } from "lucide-react";
import toast from "react-hot-toast";
import AppShell from "../components/layout/AppShell";
import SeoMeta from "../components/common/SeoMeta";
import api, { getApiErrorMessage } from "../utils/api";
import { formatMoneyCents, getCurrentMonth } from "../utils/format";
import { useAppContext } from "../context/context";

const BudgetsPage = () => {
  const { user, fetchNotifications } = useAppContext();
  const [month, setMonth] = useState(getCurrentMonth());
  const [budgets, setBudgets] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);

  // Budget form
  const [budgetCategory, setBudgetCategory] = useState("Groceries");
  const [limitAmount, setLimitAmount] = useState("");
  const [alertThreshold, setAlertThreshold] = useState("80");

  // Category form
  const [catName, setCatName] = useState("");
  const [catType, setCatType] = useState("expense");
  const [catIcon, setCatIcon] = useState("🏷️");
  const [catColor, setCatColor] = useState("#7C3AED");

  const currency = user?.currency || "USD";
  const locale = user?.locale || "en-US";

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [bRes, cRes] = await Promise.all([
        api.get("/api/budgets", { params: { month } }),
        api.get("/api/categories"),
      ]);
      if (bRes.data?.success) setBudgets(bRes.data.budgets || []);
      if (cRes.data?.success) setCategories(cRes.data.categories || []);
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Failed to load budgets"));
    } finally {
      setLoading(false);
    }
  }, [month]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const expenseCategories = categories.filter((c) => c.type === "expense");

  const handleSaveBudget = async (e) => {
    e.preventDefault();
    const num = Number(limitAmount);
    if (!Number.isFinite(num) || num <= 0) {
      toast.error("Budget limit must be greater than 0.");
      return;
    }
    try {
      const res = await api.post("/api/budgets", {
        categoryName: budgetCategory,
        month,
        limitAmount: num,
        alertThreshold: Number(alertThreshold) || 80,
      });
      if (res.data?.success) {
        toast.success(`Budget saved for ${budgetCategory}`);
        setLimitAmount("");
        fetchNotifications();
        loadData();
      }
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Could not save budget"));
    }
  };

  const handleDeleteBudget = async (id) => {
    try {
      await api.delete(`/api/budgets/${id}`);
      toast.success("Budget removed");
      loadData();
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Could not delete budget"));
    }
  };

  const handleCreateCategory = async (e) => {
    e.preventDefault();
    if (catName.trim().length < 2) {
      toast.error("Category name must be at least 2 characters.");
      return;
    }
    try {
      const res = await api.post("/api/categories", {
        name: catName.trim(),
        type: catType,
        icon: catIcon || "🏷️",
        color: catColor,
      });
      if (res.data?.success) {
        toast.success("Category created");
        setCatName("");
        loadData();
      }
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Could not create category"));
    }
  };

  const handleDeleteCategory = async (id) => {
    try {
      await api.delete(`/api/categories/${id}`);
      toast.success("Category deleted");
      loadData();
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Could not delete category"));
    }
  };

  return (
    <AppShell title="Budgets & Categories" subtitle="Set monthly spending caps and customize categories">
      <SeoMeta title="Budgets & Categories – Ledgerly" description="Budgets." noindex={true} />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Budgets Column */}
        <section className="lg:col-span-7 space-y-6">
          <div className="bg-white dark:bg-[#121521] border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
              <h2 className="font-display text-base font-bold text-slate-950 dark:text-white">
                Monthly Category Budgets
              </h2>
              <input
                type="month"
                aria-label="Budget month"
                value={month}
                onChange={(e) => setMonth(e.target.value)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#191d2d] text-sm font-mono-num"
              />
            </div>

            <form onSubmit={handleSaveBudget} className="grid grid-cols-1 sm:grid-cols-4 gap-3 pb-5 mb-5 border-b border-slate-200 dark:border-slate-800">
              <select
                value={budgetCategory}
                onChange={(e) => setBudgetCategory(e.target.value)}
                aria-label="Category"
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#191d2d] text-sm"
              >
                {expenseCategories.map((c) => (
                  <option key={c.id || c.name} value={c.name}>
                    {c.icon} {c.name}
                  </option>
                ))}
              </select>
              <input
                type="number"
                step="0.01"
                min="1"
                required
                value={limitAmount}
                onChange={(e) => setLimitAmount(e.target.value)}
                placeholder="Limit amount"
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#191d2d] text-sm font-mono-num"
              />
              <input
                type="number"
                min="10"
                max="100"
                value={alertThreshold}
                onChange={(e) => setAlertThreshold(e.target.value)}
                placeholder="Alert %"
                title="Alert threshold percentage"
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#191d2d] text-sm font-mono-num"
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-violet-700 hover:bg-violet-800 text-white text-sm font-semibold cursor-pointer"
              >
                <Plus size={15} /> Set Budget
              </button>
            </form>

            {loading ? (
              <div className="space-y-3">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="h-16 rounded-xl bg-slate-100 dark:bg-slate-800 animate-pulse" />
                ))}
              </div>
            ) : budgets.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400 py-8 text-center">
                No budgets configured for {month}. Set a category cap above to track spending limits.
              </p>
            ) : (
              <ul className="space-y-5">
                {budgets.map((b) => (
                  <li key={b.id} className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-medium text-sm text-slate-900 dark:text-slate-100 truncate">
                          {b.categoryName}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 text-xs font-medium ${
                            b.status === "exceeded"
                              ? "text-rose-600 dark:text-rose-400"
                              : b.status === "warning"
                              ? "text-amber-600 dark:text-amber-400"
                              : "text-emerald-600 dark:text-emerald-400"
                          }`}
                        >
                          {b.status === "exceeded" ? (
                            <>
                              <AlertTriangle size={13} /> Over limit
                            </>
                          ) : b.status === "warning" ? (
                            <>
                              <AlertTriangle size={13} /> Near limit
                            </>
                          ) : (
                            <>
                              <CheckCircle2 size={13} /> On track
                            </>
                          )}
                        </span>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <span className="font-mono-num text-xs text-slate-600 dark:text-slate-400">
                          {formatMoneyCents(b.spentCents, currency, locale)} /{" "}
                          {formatMoneyCents(b.limitCents, currency, locale)} ({b.percentage}%)
                        </span>
                        <button
                          type="button"
                          aria-label={`Delete ${b.categoryName} budget`}
                          onClick={() => handleDeleteBudget(b.id)}
                          className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>

                    <div className="h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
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
            )}
          </div>
        </section>

        {/* Categories Column */}
        <section className="lg:col-span-5">
          <div className="bg-white dark:bg-[#121521] border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
            <h2 className="font-display text-base font-bold text-slate-950 dark:text-white mb-4">
              Custom Categories
            </h2>

            <form onSubmit={handleCreateCategory} className="space-y-3 pb-5 mb-5 border-b border-slate-200 dark:border-slate-800">
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="text"
                  required
                  value={catName}
                  onChange={(e) => setCatName(e.target.value)}
                  placeholder="Category name"
                  className="col-span-2 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#191d2d] text-sm"
                />
                <select
                  value={catType}
                  onChange={(e) => setCatType(e.target.value)}
                  className="px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#191d2d] text-sm"
                >
                  <option value="expense">Expense</option>
                  <option value="income">Income</option>
                </select>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={catIcon}
                  onChange={(e) => setCatIcon(e.target.value)}
                  maxLength={4}
                  aria-label="Category emoji"
                  className="w-14 text-center px-2 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#191d2d] text-sm"
                />
                <input
                  type="color"
                  value={catColor}
                  onChange={(e) => setCatColor(e.target.value)}
                  aria-label="Category color"
                  className="w-12 h-9 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer"
                />
                <button
                  type="submit"
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-violet-700 hover:bg-violet-800 text-white text-sm font-semibold cursor-pointer"
                >
                  <Plus size={15} /> Add Category
                </button>
              </div>
            </form>

            <ul className="divide-y divide-slate-100 dark:divide-slate-800 max-h-96 overflow-y-auto">
              {categories.map((c) => (
                <li key={c.id} className="py-2.5 flex items-center justify-between text-sm">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="w-3 h-3 rounded-full shrink-0"
                      style={{ backgroundColor: c.color }}
                    />
                    <span className="text-base">{c.icon}</span>
                    <span className="font-medium text-slate-800 dark:text-slate-200 truncate">{c.name}</span>
                    <span className="text-xs text-slate-400">· {c.type}</span>
                  </div>
                  {!c.isDefault && (
                    <button
                      type="button"
                      aria-label={`Delete ${c.name}`}
                      onClick={() => handleDeleteCategory(c.id)}
                      className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </div>
        </section>
      </div>
    </AppShell>
  );
};

export default BudgetsPage;
