import React, { useCallback, useEffect, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  FileSpreadsheet,
  Pencil,
  Search,
  Trash2,
  Upload,
} from "lucide-react";
import toast from "react-hot-toast";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import AppShell from "../components/layout/AppShell";
import SeoMeta from "../components/common/SeoMeta";
import TransactionModal from "../components/transactions/TransactionModal";
import api, { getApiErrorMessage } from "../utils/api";
import { formatCalendarDate, formatMoneyCents } from "../utils/format";
import { useAppContext } from "../context/context";

const TransactionsPage = () => {
  const { user, getUser } = useAppContext();
  const [items, setItems] = useState([]);
  const [categories, setCategories] = useState([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [sortOption, setSortOption] = useState("date:desc");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState(null);
  const [confirmDeleteTx, setConfirmDeleteTx] = useState(null);

  const currency = user?.currency || "USD";
  const locale = user?.locale || "en-US";
  const dateFormat = user?.dateFormat || "MM/DD/YYYY";

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(searchInput);
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  useEffect(() => {
    api
      .get("/api/categories")
      .then((res) => {
        if (res.data?.success) setCategories(res.data.categories || []);
      })
      .catch(() => {});
  }, []);

  const loadTransactions = useCallback(async () => {
    setLoading(true);
    const [sortBy, sortOrder] = sortOption.split(":");
    try {
      const res = await api.get("/api/transactions", {
        params: {
          search: debouncedSearch,
          type: typeFilter,
          category: categoryFilter,
          startDate,
          endDate,
          sortBy,
          sortOrder,
          page,
          limit: 15,
        },
      });
      if (res.data?.success) {
        setItems(res.data.items || []);
        setTotal(res.data.total || 0);
        setTotalPages(res.data.totalPages || 1);
      }
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Failed to load transactions"));
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, typeFilter, categoryFilter, startDate, endDate, sortOption, page]);

  useEffect(() => {
    loadTransactions();
  }, [loadTransactions]);

  const handleUndoDelete = async (id) => {
    try {
      const res = await api.post(`/api/transactions/${id}/restore`);
      if (res.data?.success) {
        toast.success("Transaction restored");
        await getUser();
        loadTransactions();
      }
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Unable to restore transaction"));
    }
  };

  const confirmAndDelete = async () => {
    if (!confirmDeleteTx) return;
    const target = confirmDeleteTx;
    setConfirmDeleteTx(null);
    // Optimistic removal
    setItems((prev) => prev.filter((item) => item.id !== target.id));
    try {
      const res = await api.delete(`/api/transactions/${target.id}`);
      if (res.data?.success) {
        await getUser();
        toast(
          (t) => (
            <div className="flex items-center gap-3 text-sm">
              <span>Deleted &ldquo;{target.title}&rdquo;</span>
              <button
                type="button"
                onClick={() => {
                  toast.dismiss(t.id);
                  handleUndoDelete(target.id);
                }}
                className="font-semibold text-violet-600 hover:underline cursor-pointer"
              >
                Undo
              </button>
            </div>
          ),
          { duration: 5000 }
        );
        loadTransactions();
      }
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Could not delete transaction"));
      loadTransactions();
    }
  };

  const exportCsv = () => {
    if (items.length === 0) {
      toast.error("No transactions in view to export.");
      return;
    }
    const header = ["Date", "Type", "Title", "Category", "Payment Method", "Amount", "Note"];
    const escapeCell = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const rows = items.map((tx) =>
      [
        tx.date,
        tx.type,
        tx.title,
        tx.categoryName,
        tx.paymentMethod,
        (tx.amountCents / 100).toFixed(2),
        tx.note || "",
      ]
        .map(escapeCell)
        .join(",")
    );
    const csv = [header.join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ledgerly-transactions-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportPdf = () => {
    if (items.length === 0) {
      toast.error("No transactions in view to export.");
      return;
    }
    const doc = new jsPDF();
    doc.setFontSize(16);
    doc.text("Ledgerly Transaction Statement", 14, 18);
    doc.setFontSize(10);
    doc.text(`Account: ${user?.email || ""} · Generated ${new Date().toLocaleDateString()}`, 14, 25);

    autoTable(doc, {
      startY: 32,
      head: [["Date", "Type", "Title", "Category", "Method", "Amount"]],
      body: items.map((tx) => [
        formatCalendarDate(tx.date, dateFormat),
        tx.type.toUpperCase(),
        tx.title,
        tx.categoryName,
        tx.paymentMethod,
        `${tx.type === "income" ? "+" : "-"}${formatMoneyCents(tx.amountCents, currency, locale)}`,
      ]),
    });
    doc.save(`ledgerly-statement-${new Date().toISOString().slice(0, 10)}.pdf`);
  };

  const handleImportCsv = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const text = await file.text();
      const lines = text.split(/\r?\n/).filter((l) => l.trim());
      if (lines.length < 2) {
        toast.error("CSV file must include a header row and at least one entry.");
        return;
      }
      const parsed = lines.slice(1).map((line) => {
        const cols = line.split(",").map((c) => c.replace(/^"|"$/g, "").trim());
        return {
          date: cols[0],
          type: cols[1]?.toLowerCase() === "income" ? "income" : "expense",
          title: cols[2] || "Imported Entry",
          categoryName: cols[3] || "Other",
          amount: Math.abs(Number(cols[5] ?? cols[4] ?? 0)),
          note: cols[6] || "",
        };
      });
      const valid = parsed.filter((r) => r.title && Number.isFinite(r.amount) && r.amount > 0);
      if (valid.length === 0) {
        toast.error("No valid rows found. Expected columns: Date,Type,Title,Category,Method,Amount,Note");
        return;
      }
      const res = await api.post("/api/transactions/import", { transactions: valid });
      if (res.data?.success) {
        toast.success(res.data.message);
        await getUser();
        loadTransactions();
      }
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Failed to import CSV"));
    }
  };

  return (
    <AppShell
      title="Transactions Ledger"
      subtitle={`${total} recorded transaction(s)`}
      onQuickAdd={() => {
        setEditingTx(null);
        setModalOpen(true);
      }}
    >
      <SeoMeta title="Transactions – Ledgerly" description="Transaction ledger." noindex={true} />

      {/* Filter & Export Controls */}
      <div className="bg-white dark:bg-[#121521] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 mb-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#191d2d]">
            {[
              { id: "all", label: "All" },
              { id: "income", label: "Income" },
              { id: "expense", label: "Expenses" },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setTypeFilter(tab.id);
                  setPage(1);
                }}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  typeFilter === tab.id
                    ? "bg-white dark:bg-[#121521] text-violet-700 dark:text-violet-400 shadow-sm"
                    : "text-slate-600 dark:text-slate-400"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
              <Upload size={14} /> Import CSV
              <input type="file" accept=".csv,text/csv" className="hidden" onChange={handleImportCsv} />
            </label>
            <button
              type="button"
              onClick={exportCsv}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <FileSpreadsheet size={14} /> CSV
            </button>
            <button
              type="button"
              onClick={exportPdf}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Download size={14} /> PDF
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="relative lg:col-span-2">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search title, category, or note..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#191d2d] text-sm focus:outline-none focus:ring-2 focus:ring-violet-600"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by category"
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#191d2d] text-sm"
          >
            <option value="">All Categories</option>
            {categories.map((c) => (
              <option key={c.id || c.name} value={c.name}>
                {c.name}
              </option>
            ))}
          </select>

          <input
            type="date"
            aria-label="Start date"
            value={startDate}
            onChange={(e) => {
              setStartDate(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#191d2d] text-sm font-mono-num"
          />

          <select
            aria-label="Sort transactions"
            value={sortOption}
            onChange={(e) => setSortOption(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#191d2d] text-sm"
          >
            <option value="date:desc">Newest first</option>
            <option value="date:asc">Oldest first</option>
            <option value="amount:desc">Highest amount</option>
            <option value="amount:asc">Lowest amount</option>
          </select>
        </div>

        {(startDate || endDate || categoryFilter || debouncedSearch || typeFilter !== "all") && (
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Filters active</span>
            <button
              type="button"
              onClick={() => {
                setSearchInput("");
                setDebouncedSearch("");
                setTypeFilter("all");
                setCategoryFilter("");
                setStartDate("");
                setEndDate("");
                setPage(1);
              }}
              className="text-violet-700 dark:text-violet-400 hover:underline cursor-pointer"
            >
              Reset filters
            </button>
          </div>
        )}
      </div>

      {/* Table / List */}
      <div className="bg-white dark:bg-[#121521] border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3">
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className="h-11 rounded-lg bg-slate-100 dark:bg-slate-800 animate-pulse" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm text-slate-600 dark:text-slate-400 mb-4">
              No transactions match your current view.
            </p>
            <button
              type="button"
              onClick={() => {
                setEditingTx(null);
                setModalOpen(true);
              }}
              className="px-4 py-2 rounded-lg bg-violet-700 text-white text-xs font-semibold cursor-pointer"
            >
              Add Transaction
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4">Entry</th>
                  <th className="py-3 px-4 hidden sm:table-cell">Category</th>
                  <th className="py-3 px-4 hidden md:table-cell">Method</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4 text-right">Amount</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-sm">
                {items.map((tx) => (
                  <tr key={tx.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="text-lg shrink-0">{tx.icon}</span>
                        <div className="min-w-0">
                          <p className="font-medium text-slate-900 dark:text-slate-100 truncate max-w-[200px]">
                            {tx.title}
                          </p>
                          {tx.note && (
                            <p className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-[200px]">
                              {tx.note}
                            </p>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 hidden sm:table-cell text-slate-600 dark:text-slate-300">
                      {tx.categoryName}
                    </td>
                    <td className="py-3 px-4 hidden md:table-cell text-slate-500 dark:text-slate-400">
                      {tx.paymentMethod}
                    </td>
                    <td className="py-3 px-4 font-mono-num text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      {formatCalendarDate(tx.date, dateFormat)}
                    </td>
                    <td
                      className={`py-3 px-4 text-right font-mono-num font-semibold whitespace-nowrap ${
                        tx.type === "income"
                          ? "text-emerald-600 dark:text-emerald-400"
                          : "text-rose-600 dark:text-rose-400"
                      }`}
                    >
                      {tx.type === "income" ? "+" : "-"}
                      {formatMoneyCents(tx.amountCents, currency, locale)}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        aria-label={`Edit ${tx.title}`}
                        onClick={() => {
                          setEditingTx(tx);
                          setModalOpen(true);
                        }}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-violet-700 hover:bg-violet-50 dark:hover:bg-violet-950/40 cursor-pointer"
                      >
                        <Pencil size={15} />
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${tx.title}`}
                        onClick={() => setConfirmDeleteTx(tx)}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer ml-1"
                      >
                        <Trash2 size={15} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
            <span className="font-mono-num">
              Page {page} of {totalPages}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft size={14} />
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 cursor-pointer"
              >
                <ChevronRight size={14} />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Delete Confirmation Dialog */}
      {confirmDeleteTx && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <div className="bg-white dark:bg-[#121521] border border-slate-200 dark:border-slate-800 rounded-2xl max-w-sm w-full p-6">
            <h2 className="font-display text-base font-bold text-slate-950 dark:text-white mb-2">
              Delete transaction?
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 mb-5">
              Remove &ldquo;{confirmDeleteTx.title}&rdquo;? You can undo immediately after deleting.
            </p>
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setConfirmDeleteTx(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmAndDelete}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold cursor-pointer"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      <TransactionModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onSaved={loadTransactions}
        initialTx={editingTx}
      />
    </AppShell>
  );
};

export default TransactionsPage;
