import React, { useEffect, useState } from "react";
import { Loader2, Upload, X } from "lucide-react";
import toast from "react-hot-toast";
import api, { getApiErrorMessage } from "../../utils/api";
import { getCurrentIsoDate } from "../../utils/format";
import { useAppContext } from "../../context/context";

const PAYMENT_METHODS = ["Card", "Cash", "Bank Transfer", "Digital Wallet", "Other"];
const EMOJI_CHOICES = ["💳", "🛒", "🍽️", "🏠", "🚗", "⚡", "🔁", "🩺", "🎬", "🛍️", "💼", "💻", "📈", "🎁", "💵"];

const TransactionModal = ({ open, onClose, onSaved, initialTx = null, defaultType = "expense" }) => {
  const { user, getUser } = useAppContext();
  const isEditing = Boolean(initialTx?.id);

  const [type, setType] = useState(defaultType);
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [categoryName, setCategoryName] = useState("");
  const [icon, setIcon] = useState("💳");
  const [date, setDate] = useState(getCurrentIsoDate());
  const [paymentMethod, setPaymentMethod] = useState("Card");
  const [tagsText, setTagsText] = useState("");
  const [note, setNote] = useState("");
  const [receiptFile, setReceiptFile] = useState(null);
  const [categories, setCategories] = useState([]);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    api
      .get("/api/categories")
      .then((res) => {
        if (res.data?.success) setCategories(res.data.categories || []);
      })
      .catch(() => {});
  }, [open]);

  useEffect(() => {
    if (!open) return;
    if (initialTx) {
      setType(initialTx.type || "expense");
      setTitle(initialTx.title || "");
      setAmount(initialTx.amountCents ? (initialTx.amountCents / 100).toString() : "");
      setCategoryName(initialTx.categoryName || "");
      setIcon(initialTx.icon || "💳");
      setDate(initialTx.date || getCurrentIsoDate());
      setPaymentMethod(initialTx.paymentMethod || "Card");
      setTagsText((initialTx.tags || []).join(", "));
      setNote(initialTx.note || "");
      setReceiptFile(null);
    } else {
      setType(defaultType);
      setTitle("");
      setAmount("");
      setCategoryName(defaultType === "income" ? "Salary" : "Groceries");
      setIcon(defaultType === "income" ? "💼" : "🛒");
      setDate(getCurrentIsoDate());
      setPaymentMethod(defaultType === "income" ? "Bank Transfer" : "Card");
      setTagsText("");
      setNote("");
      setReceiptFile(null);
    }
  }, [open, initialTx, defaultType]);

  const filteredCategories = categories.filter((c) => c.type === type);

  if (!open) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    const numericAmount = Number(amount);
    if (!title.trim() || title.trim().length < 2) {
      toast.error("Please enter a title (at least 2 characters).");
      return;
    }
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      toast.error("Amount must be greater than 0.");
      return;
    }
    if (!categoryName.trim()) {
      toast.error("Please select a category.");
      return;
    }

    const tags = tagsText
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean)
      .slice(0, 8);

    setSubmitting(true);
    try {
      if (isEditing) {
        const res = await api.patch(`/api/transactions/${initialTx.id}`, {
          type,
          title: title.trim(),
          amount: numericAmount,
          categoryName: categoryName.trim(),
          icon,
          date,
          paymentMethod,
          tags,
          note: note.trim(),
        });
        if (res.data?.success) {
          toast.success("Transaction updated");
          await getUser();
          onSaved?.();
          onClose();
        }
      } else if (receiptFile) {
        const fd = new FormData();
        fd.append("type", type);
        fd.append("title", title.trim());
        fd.append("amount", String(numericAmount));
        fd.append("categoryName", categoryName.trim());
        fd.append("icon", icon);
        fd.append("date", date);
        fd.append("paymentMethod", paymentMethod);
        fd.append("note", note.trim());
        tags.forEach((tag) => fd.append("tags[]", tag));
        fd.append("receipt", receiptFile);
        const res = await api.post("/api/transactions", fd, {
          headers: { "Content-Type": "multipart/form-data" },
        });
        if (res.data?.success) {
          toast.success("Transaction logged");
          await getUser();
          onSaved?.();
          onClose();
        }
      } else {
        const res = await api.post("/api/transactions", {
          type,
          title: title.trim(),
          amount: numericAmount,
          categoryName: categoryName.trim(),
          icon,
          date,
          paymentMethod,
          tags,
          note: note.trim(),
        });
        if (res.data?.success) {
          toast.success("Transaction logged");
          await getUser();
          onSaved?.();
          onClose();
        }
      }
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Could not save transaction."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="tx-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
    >
      <div className="bg-white dark:bg-[#121521] border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto p-6">
        <div className="flex items-center justify-between mb-5">
          <h2 id="tx-modal-title" className="font-display text-lg font-bold text-slate-950 dark:text-white">
            {isEditing ? "Edit Transaction" : "Add Transaction"}
          </h2>
          <button
            type="button"
            aria-label="Close modal"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Type Switcher */}
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#191d2d]">
            {["expense", "income"].map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => {
                  setType(t);
                  const matching = categories.filter((c) => c.type === t);
                  if (matching.length > 0) {
                    setCategoryName(matching[0].name);
                    setIcon(matching[0].icon);
                  }
                }}
                className={`py-2 text-sm font-medium rounded-lg transition-colors capitalize cursor-pointer ${
                  type === t
                    ? "bg-white dark:bg-[#121521] text-violet-700 dark:text-violet-400 shadow-sm"
                    : "text-slate-600 dark:text-slate-400"
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Title
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={type === "income" ? "e.g., Monthly Salary" : "e.g., Grocery Run"}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#191d2d] text-sm focus:outline-none focus:ring-2 focus:ring-violet-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Amount ({user?.currency || "USD"})
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#191d2d] text-sm font-mono-num focus:outline-none focus:ring-2 focus:ring-violet-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Category
              </label>
              <select
                value={categoryName}
                onChange={(e) => {
                  const val = e.target.value;
                  setCategoryName(val);
                  const found = filteredCategories.find((c) => c.name === val);
                  if (found) setIcon(found.icon);
                }}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#191d2d] text-sm focus:outline-none focus:ring-2 focus:ring-violet-600"
              >
                {filteredCategories.map((c) => (
                  <option key={c.id || c.name} value={c.name}>
                    {c.icon} {c.name}
                  </option>
                ))}
                {!filteredCategories.some((c) => c.name === categoryName) && categoryName && (
                  <option value={categoryName}>{categoryName}</option>
                )}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Date
              </label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#191d2d] text-sm font-mono-num focus:outline-none focus:ring-2 focus:ring-violet-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Payment Method
              </label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#191d2d] text-sm focus:outline-none focus:ring-2 focus:ring-violet-600"
              >
                {PAYMENT_METHODS.map((pm) => (
                  <option key={pm} value={pm}>
                    {pm}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Tags (comma separated)
              </label>
              <input
                type="text"
                value={tagsText}
                onChange={(e) => setTagsText(e.target.value)}
                placeholder="e.g., food, weekly"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#191d2d] text-sm focus:outline-none focus:ring-2 focus:ring-violet-600"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Icon
            </label>
            <div className="flex flex-wrap gap-1.5">
              {EMOJI_CHOICES.map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => setIcon(em)}
                  className={`w-8 h-8 rounded-lg text-base flex items-center justify-center border cursor-pointer ${
                    icon === em
                      ? "border-violet-600 bg-violet-50 dark:bg-violet-950/50"
                      : "border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
                  }`}
                >
                  {em}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Note (optional)
            </label>
            <textarea
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Add any extra context..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#191d2d] text-sm focus:outline-none focus:ring-2 focus:ring-violet-600"
            />
          </div>

          {!isEditing && (
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Receipt image (optional, max 2MB)
              </label>
              <label className="flex items-center gap-2 px-3 py-2 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-400 cursor-pointer hover:border-violet-500">
                <Upload size={14} />
                <span className="truncate">{receiptFile ? receiptFile.name : "Attach JPEG, PNG, or WebP"}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => setReceiptFile(e.target.files?.[0] || null)}
                />
              </label>
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-300 cursor-pointer"
            >
              Cancel
            </button>
            <button
              disabled={submitting}
              type="submit"
              className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-violet-700 hover:bg-violet-800 disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
            >
              {submitting && <Loader2 size={15} className="animate-spin" />}
              {isEditing ? "Save Changes" : "Save Entry"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default TransactionModal;
