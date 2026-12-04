import fs from "fs";
import {
  budgetStore,
  categoryStore,
  goalStore,
  notificationStore,
  recurringStore,
  transactionStore,
  userStore,
} from "../config/store.js";
import { uploadOnCLoudinary } from "../config/cloudinary.js";

const fileToDataUrl = (file) => {
  if (!file?.path || !fs.existsSync(file.path)) return null;
  try {
    const stat = fs.statSync(file.path);
    if (stat.size <= 512 * 1024) {
      const buf = fs.readFileSync(file.path);
      return `data:${file.mimetype || "image/png"};base64,${buf.toString("base64")}`;
    }
    return null;
  } finally {
    if (fs.existsSync(file.path)) fs.unlinkSync(file.path);
  }
};

const addFrequencyToDate = (isoDate, frequency) => {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (frequency === "weekly") dt.setUTCDate(dt.getUTCDate() + 7);
  else if (frequency === "biweekly") dt.setUTCDate(dt.getUTCDate() + 14);
  else if (frequency === "monthly") dt.setUTCMonth(dt.getUTCMonth() + 1);
  else if (frequency === "yearly") dt.setUTCFullYear(dt.getUTCFullYear() + 1);
  return dt.toISOString().slice(0, 10);
};

// Transactions
export const listTransactions = async (req, res, next) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
    const minAmountCents =
      req.query.minAmount !== undefined && req.query.minAmount !== ""
        ? Math.round(Number(req.query.minAmount) * 100)
        : null;
    const maxAmountCents =
      req.query.maxAmount !== undefined && req.query.maxAmount !== ""
        ? Math.round(Number(req.query.maxAmount) * 100)
        : null;

    const result = await transactionStore.list(req.userId, {
      search: String(req.query.search || ""),
      type: String(req.query.type || "all"),
      category: String(req.query.category || ""),
      startDate: String(req.query.startDate || ""),
      endDate: String(req.query.endDate || ""),
      minAmountCents: Number.isFinite(minAmountCents) ? minAmountCents : null,
      maxAmountCents: Number.isFinite(maxAmountCents) ? maxAmountCents : null,
      sortBy: req.query.sortBy === "amount" ? "amount" : "date",
      sortOrder: req.query.sortOrder === "asc" ? "asc" : "desc",
      page,
      limit,
    });

    return res.json({ success: true, ...result });
  } catch (error) {
    next(error);
  }
};

export const createTransaction = async (req, res, next) => {
  try {
    const data = req.validated;
    const user = await userStore.findById(req.userId);
    let receiptUrl = null;
    if (req.file?.path) {
      const uploaded = await uploadOnCLoudinary(req.file.path);
      receiptUrl = uploaded?.secure_url || fileToDataUrl(req.file);
    }

    const tx = await transactionStore.create(req.userId, {
      type: data.type,
      title: data.title,
      amountCents: Math.round(data.amount * 100),
      currency: user?.currency || "USD",
      categoryName: data.categoryName,
      icon: data.icon || (data.type === "income" ? "💵" : "💸"),
      date: data.date,
      note: data.note || "",
      paymentMethod: data.paymentMethod || "Card",
      tags: data.tags || [],
      receiptUrl,
    });

    return res.status(201).json({ success: true, transaction: tx });
  } catch (error) {
    next(error);
  }
};

export const updateTransaction = async (req, res, next) => {
  try {
    const data = req.validated;
    const updates = { ...data };
    if (data.amount !== undefined) {
      updates.amountCents = Math.round(data.amount * 100);
      delete updates.amount;
    }

    const updated = await transactionStore.update(req.userId, req.params.id, updates);
    if (!updated) {
      return res.status(404).json({ success: false, message: "Transaction not found" });
    }
    return res.json({ success: true, transaction: updated });
  } catch (error) {
    next(error);
  }
};

export const deleteTransaction = async (req, res, next) => {
  try {
    const removed = await transactionStore.softDelete(req.userId, req.params.id);
    if (!removed) {
      return res.status(404).json({ success: false, message: "Transaction not found" });
    }
    return res.json({ success: true, message: "Transaction deleted", deletedId: removed.id });
  } catch (error) {
    next(error);
  }
};

export const restoreTransaction = async (req, res, next) => {
  try {
    const restored = await transactionStore.restore(req.userId, req.params.id);
    if (!restored) {
      return res.status(404).json({ success: false, message: "Transaction not found" });
    }
    return res.json({ success: true, transaction: restored });
  } catch (error) {
    next(error);
  }
};

export const importTransactions = async (req, res, next) => {
  try {
    const rows = Array.isArray(req.body?.transactions) ? req.body.transactions.slice(0, 200) : [];
    if (rows.length === 0) {
      return res.status(400).json({ success: false, message: "No valid transactions to import" });
    }

    const user = await userStore.findById(req.userId);
    const created = [];
    for (const row of rows) {
      const amount = Number(row.amount);
      const type = row.type === "income" ? "income" : "expense";
      const title = String(row.title || row.description || "").trim().slice(0, 120);
      const categoryName = String(row.categoryName || row.category || "Other").trim().slice(0, 60);
      const date = /^\d{4}-\d{2}-\d{2}$/.test(String(row.date || ""))
        ? String(row.date)
        : new Date().toISOString().slice(0, 10);

      if (!title || !Number.isFinite(amount) || amount <= 0) continue;

      const tx = await transactionStore.create(req.userId, {
        type,
        title,
        amountCents: Math.round(amount * 100),
        currency: user?.currency || "USD",
        categoryName,
        icon: type === "income" ? "💵" : "💳",
        date,
        note: String(row.note || "").slice(0, 500),
        paymentMethod: "Card",
        tags: [],
      });
      created.push(tx);
    }

    return res.status(201).json({
      success: true,
      importedCount: created.length,
      message: `Imported ${created.length} transaction(s)`,
    });
  } catch (error) {
    next(error);
  }
};

// Categories
export const listCategories = async (req, res, next) => {
  try {
    const categories = await categoryStore.list(req.userId);
    return res.json({ success: true, categories });
  } catch (error) {
    next(error);
  }
};

export const createCategory = async (req, res, next) => {
  try {
    const category = await categoryStore.create(req.userId, req.validated);
    return res.status(201).json({ success: true, category });
  } catch (error) {
    next(error);
  }
};

export const updateCategory = async (req, res, next) => {
  try {
    const updated = await categoryStore.update(req.userId, req.params.id, req.validated);
    if (!updated) {
      return res.status(404).json({ success: false, message: "Category not found" });
    }
    return res.json({ success: true, category: updated });
  } catch (error) {
    next(error);
  }
};

export const deleteCategory = async (req, res, next) => {
  try {
    const ok = await categoryStore.remove(req.userId, req.params.id);
    if (!ok) {
      return res.status(404).json({ success: false, message: "Category not found" });
    }
    return res.json({ success: true, message: "Category deleted" });
  } catch (error) {
    next(error);
  }
};

// Budgets
export const listBudgets = async (req, res, next) => {
  try {
    const month = /^\d{4}-\d{2}$/.test(String(req.query.month || ""))
      ? String(req.query.month)
      : new Date().toISOString().slice(0, 7);
    const budgets = await budgetStore.list(req.userId, month);
    return res.json({ success: true, month, budgets });
  } catch (error) {
    next(error);
  }
};

export const upsertBudget = async (req, res, next) => {
  try {
    const { categoryName, month, limitAmount, alertThreshold } = req.validated;
    const budget = await budgetStore.upsert(req.userId, {
      categoryName,
      month,
      limitCents: Math.round(limitAmount * 100),
      alertThreshold,
    });
    return res.status(201).json({ success: true, budget });
  } catch (error) {
    next(error);
  }
};

export const deleteBudget = async (req, res, next) => {
  try {
    const ok = await budgetStore.remove(req.userId, req.params.id);
    if (!ok) {
      return res.status(404).json({ success: false, message: "Budget not found" });
    }
    return res.json({ success: true, message: "Budget deleted" });
  } catch (error) {
    next(error);
  }
};

// Recurring transactions
export const listRecurring = async (req, res, next) => {
  try {
    const items = await recurringStore.list(req.userId);
    return res.json({ success: true, items });
  } catch (error) {
    next(error);
  }
};

export const createRecurring = async (req, res, next) => {
  try {
    const d = req.validated;
    const item = await recurringStore.create(req.userId, {
      type: d.type,
      title: d.title,
      amountCents: Math.round(d.amount * 100),
      categoryName: d.categoryName,
      icon: d.icon,
      paymentMethod: d.paymentMethod,
      frequency: d.frequency,
      nextDueDate: d.nextDueDate,
      active: d.active,
    });
    return res.status(201).json({ success: true, item });
  } catch (error) {
    next(error);
  }
};

export const updateRecurring = async (req, res, next) => {
  try {
    const d = req.validated;
    const updates = { ...d };
    if (d.amount !== undefined) {
      updates.amountCents = Math.round(d.amount * 100);
      delete updates.amount;
    }
    const updated = await recurringStore.update(req.userId, req.params.id, updates);
    if (!updated) {
      return res.status(404).json({ success: false, message: "Recurring item not found" });
    }
    return res.json({ success: true, item: updated });
  } catch (error) {
    next(error);
  }
};

export const runRecurringNow = async (req, res, next) => {
  try {
    const item = await recurringStore.findOne(req.userId, req.params.id);
    if (!item) {
      return res.status(404).json({ success: false, message: "Recurring item not found" });
    }
    const user = await userStore.findById(req.userId);
    const tx = await transactionStore.create(req.userId, {
      type: item.type,
      title: item.title,
      amountCents: item.amountCents,
      currency: user?.currency || "USD",
      categoryName: item.categoryName,
      icon: item.icon,
      date: new Date().toISOString().slice(0, 10),
      paymentMethod: item.paymentMethod || "Bank Transfer",
      note: `Recurring (${item.frequency})`,
      tags: ["recurring"],
    });

    const nextDueDate = addFrequencyToDate(item.nextDueDate, item.frequency);
    const updated = await recurringStore.update(req.userId, item.id, {
      nextDueDate,
      lastRunAt: new Date(),
    });

    return res.json({ success: true, transaction: tx, item: updated });
  } catch (error) {
    next(error);
  }
};

export const deleteRecurring = async (req, res, next) => {
  try {
    const ok = await recurringStore.remove(req.userId, req.params.id);
    if (!ok) {
      return res.status(404).json({ success: false, message: "Recurring item not found" });
    }
    return res.json({ success: true, message: "Recurring rule deleted" });
  } catch (error) {
    next(error);
  }
};

// Savings Goals
export const listGoals = async (req, res, next) => {
  try {
    const goals = await goalStore.list(req.userId);
    return res.json({ success: true, goals });
  } catch (error) {
    next(error);
  }
};

export const createGoal = async (req, res, next) => {
  try {
    const d = req.validated;
    const goal = await goalStore.create(req.userId, {
      title: d.title,
      targetCents: Math.round(d.targetAmount * 100),
      currentCents: Math.round((d.currentAmount || 0) * 100),
      deadline: d.deadline || null,
      icon: d.icon,
      color: d.color,
    });
    return res.status(201).json({ success: true, goal });
  } catch (error) {
    next(error);
  }
};

export const contributeGoal = async (req, res, next) => {
  try {
    const addCents = Math.round(req.validated.amount * 100);
    const goal = await goalStore.contribute(req.userId, req.params.id, addCents);
    if (!goal) {
      return res.status(404).json({ success: false, message: "Savings goal not found" });
    }
    return res.json({ success: true, goal });
  } catch (error) {
    next(error);
  }
};

export const deleteGoal = async (req, res, next) => {
  try {
    const ok = await goalStore.remove(req.userId, req.params.id);
    if (!ok) {
      return res.status(404).json({ success: false, message: "Savings goal not found" });
    }
    return res.json({ success: true, message: "Savings goal deleted" });
  } catch (error) {
    next(error);
  }
};

// Notifications
export const listNotifications = async (req, res, next) => {
  try {
    const notifications = await notificationStore.list(req.userId);
    return res.json({ success: true, notifications });
  } catch (error) {
    next(error);
  }
};

export const markNotificationRead = async (req, res, next) => {
  try {
    const item = await notificationStore.markRead(req.userId, req.params.id);
    if (!item) return res.status(404).json({ success: false, message: "Notification not found" });
    return res.json({ success: true, notification: item });
  } catch (error) {
    next(error);
  }
};

export const markAllNotificationsRead = async (req, res, next) => {
  try {
    await notificationStore.markAllRead(req.userId);
    return res.json({ success: true });
  } catch (error) {
    next(error);
  }
};

// Analytics Summary (computed strictly in integer cents)
export const getAnalyticsSummary = async (req, res, next) => {
  try {
    const month = /^\d{4}-\d{2}$/.test(String(req.query.month || ""))
      ? String(req.query.month)
      : new Date().toISOString().slice(0, 7);

    const allTx = await transactionStore.listAllActive(req.userId);
    let totalIncomeCents = 0;
    let totalExpenseCents = 0;
    let monthIncomeCents = 0;
    let monthExpenseCents = 0;

    const expenseByCategory = new Map();
    const incomeByCategory = new Map();
    const monthlyMap = new Map();

    // Pre-populate last 6 months for clean trend charts
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const dt = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
      const key = dt.toISOString().slice(0, 7);
      monthlyMap.set(key, { month: key, incomeCents: 0, expenseCents: 0 });
    }

    for (const tx of allTx) {
      const txMonth = tx.date.slice(0, 7);
      if (tx.type === "income") {
        totalIncomeCents += tx.amountCents;
        if (txMonth === month) monthIncomeCents += tx.amountCents;
        incomeByCategory.set(tx.categoryName, (incomeByCategory.get(tx.categoryName) || 0) + tx.amountCents);
      } else {
        totalExpenseCents += tx.amountCents;
        if (txMonth === month) monthExpenseCents += tx.amountCents;
        expenseByCategory.set(tx.categoryName, (expenseByCategory.get(tx.categoryName) || 0) + tx.amountCents);
      }

      if (monthlyMap.has(txMonth)) {
        const bucket = monthlyMap.get(txMonth);
        if (tx.type === "income") bucket.incomeCents += tx.amountCents;
        else bucket.expenseCents += tx.amountCents;
      }
    }

    const totalBalanceCents = totalIncomeCents - totalExpenseCents;
    const savingsRate =
      totalIncomeCents > 0
        ? Math.round(((totalIncomeCents - totalExpenseCents) / totalIncomeCents) * 1000) / 10
        : 0;

    const [budgets, goals, categories] = await Promise.all([
      budgetStore.list(req.userId, month),
      goalStore.list(req.userId),
      categoryStore.list(req.userId),
    ]);

    const colorLookup = new Map(categories.map((c) => [c.name.toLowerCase(), c.color]));

    const expenseBreakdown = Array.from(expenseByCategory.entries())
      .map(([name, cents]) => ({
        name,
        amountCents: cents,
        color: colorLookup.get(name.toLowerCase()) || "#7C3AED",
      }))
      .sort((a, b) => b.amountCents - a.amountCents);

    const incomeBreakdown = Array.from(incomeByCategory.entries())
      .map(([name, cents]) => ({
        name,
        amountCents: cents,
        color: colorLookup.get(name.toLowerCase()) || "#10B981",
      }))
      .sort((a, b) => b.amountCents - a.amountCents);

    return res.json({
      success: true,
      summary: {
        month,
        totalBalanceCents,
        totalIncomeCents,
        totalExpenseCents,
        monthIncomeCents,
        monthExpenseCents,
        savingsRate,
        transactionCount: allTx.length,
        recentTransactions: allTx.slice(0, 6),
        expenseBreakdown,
        incomeBreakdown,
        monthlyTrends: Array.from(monthlyMap.values()),
        budgets,
        goals,
      },
    });
  } catch (error) {
    next(error);
  }
};
