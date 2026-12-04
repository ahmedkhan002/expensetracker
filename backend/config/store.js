import crypto from "crypto";
import { isDbConnected } from "./mongodb.js";
import userModel from "../models/UserModel.js";
import {
  TransactionModel,
  CategoryModel,
  BudgetModel,
  RecurringModel,
  SavingsGoalModel,
  NotificationModel,
} from "../models/FinanceModels.js";

const DEFAULT_CATEGORIES = [
  { name: "Salary", type: "income", icon: "💼", color: "#7C3AED" },
  { name: "Freelance", type: "income", icon: "💻", color: "#8B5CF6" },
  { name: "Investments", type: "income", icon: "📈", color: "#10B981" },
  { name: "Gift", type: "income", icon: "🎁", color: "#0EA5E9" },
  { name: "Other Income", type: "income", icon: "💵", color: "#6366F1" },
  { name: "Groceries", type: "expense", icon: "🛒", color: "#7C3AED" },
  { name: "Dining Out", type: "expense", icon: "🍽️", color: "#F59E0B" },
  { name: "Rent & Housing", type: "expense", icon: "🏠", color: "#EF4444" },
  { name: "Transport", type: "expense", icon: "🚗", color: "#3B82F6" },
  { name: "Utilities", type: "expense", icon: "⚡", color: "#14B8A6" },
  { name: "Subscriptions", type: "expense", icon: "🔁", color: "#EC4899" },
  { name: "Healthcare", type: "expense", icon: "🩺", color: "#10B981" },
  { name: "Entertainment", type: "expense", icon: "🎬", color: "#A855F7" },
  { name: "Shopping", type: "expense", icon: "🛍️", color: "#F97316" },
];

// In-memory fallback stores when MongoDB is unavailable
const mem = {
  users: new Map(),
  emailToId: new Map(),
  transactions: new Map(),
  categories: new Map(),
  budgets: new Map(),
  recurring: new Map(),
  goals: new Map(),
  notifications: new Map(),
};

const todayIso = () => new Date().toISOString().slice(0, 10);

const toPlain = (doc) => {
  if (!doc) return null;
  const obj = typeof doc.toObject === "function" ? doc.toObject() : { ...doc };
  obj.id = String(obj._id || obj.id);
  return obj;
};

export const seedDefaultCategories = async (userId) => {
  const uid = String(userId);
  if (isDbConnected()) {
    const existing = await CategoryModel.countDocuments({ userId: uid });
    if (existing === 0) {
      await CategoryModel.insertMany(
        DEFAULT_CATEGORIES.map((c) => ({ ...c, userId: uid, isDefault: true }))
      );
    }
    return;
  }
  const hasAny = Array.from(mem.categories.values()).some((c) => c.userId === uid);
  if (!hasAny) {
    for (const c of DEFAULT_CATEGORIES) {
      const id = crypto.randomUUID();
      mem.categories.set(id, { _id: id, id, userId: uid, ...c, isDefault: true, createdAt: new Date() });
    }
  }
};

export const migrateLegacyTransactions = async (userDoc) => {
  if (!userDoc || userDoc.legacyMigrated) return;
  const uid = String(userDoc._id || userDoc.id);
  const legacyIncomes = Array.isArray(userDoc.UserIncome) ? userDoc.UserIncome : [];
  const legacyExpenses = Array.isArray(userDoc.UserExpenses) ? userDoc.UserExpenses : [];

  if (legacyIncomes.length === 0 && legacyExpenses.length === 0) {
    if (isDbConnected() && typeof userDoc.save === "function") {
      userDoc.legacyMigrated = true;
      await userDoc.save();
    }
    return;
  }

  const docs = [];
  for (const inc of legacyIncomes) {
    const cents = Math.round(Math.abs(Number(inc.IncomeAmount || 0)) * 100);
    if (cents > 0) {
      docs.push({
        userId: uid,
        type: "income",
        title: String(inc.IncomeSource || "Income").slice(0, 120),
        amountCents: cents,
        currency: userDoc.currency || "USD",
        categoryName: String(inc.IncomeSource || "Other Income").slice(0, 60),
        icon: inc.IncomeIcon || "💵",
        date: todayIso(),
        note: "Migrated from legacy income entry",
        paymentMethod: "Bank Transfer",
        tags: [],
      });
    }
  }
  for (const exp of legacyExpenses) {
    const cents = Math.round(Math.abs(Number(exp.ExpenseAmount || 0)) * 100);
    if (cents > 0) {
      docs.push({
        userId: uid,
        type: "expense",
        title: String(exp.ExpenseSource || "Expense").slice(0, 120),
        amountCents: cents,
        currency: userDoc.currency || "USD",
        categoryName: String(exp.ExpenseSource || "Shopping").slice(0, 60),
        icon: exp.ExpenseIcon || "💸",
        date: todayIso(),
        note: "Migrated from legacy expense entry",
        paymentMethod: "Card",
        tags: [],
      });
    }
  }

  if (isDbConnected()) {
    if (docs.length > 0) await TransactionModel.insertMany(docs);
    await userModel.updateOne({ _id: uid }, { $set: { legacyMigrated: true } });
  }
};

export const userStore = {
  async findByEmail(email) {
    const normalized = String(email).toLowerCase().trim();
    if (isDbConnected()) {
      const doc = await userModel.findOne({ email: normalized });
      return doc ? toPlain(doc) : null;
    }
    const id = mem.emailToId.get(normalized);
    return id ? toPlain(mem.users.get(id)) : null;
  },

  async findById(id) {
    const uid = String(id);
    if (isDbConnected()) {
      const doc = await userModel.findById(uid).catch(() => null);
      if (doc && !doc.legacyMigrated) {
        await migrateLegacyTransactions(doc);
      }
      return doc ? toPlain(doc) : null;
    }
    return mem.users.has(uid) ? toPlain(mem.users.get(uid)) : null;
  },

  async create(data) {
    const normalizedEmail = String(data.email).toLowerCase().trim();
    if (isDbConnected()) {
      const doc = await userModel.create({
        ...data,
        email: normalizedEmail,
        legacyMigrated: true,
      });
      await seedDefaultCategories(doc._id);
      return toPlain(doc);
    }
    const id = crypto.randomUUID();
    const record = {
      _id: id,
      id,
      fullname: data.fullname,
      email: normalizedEmail,
      password: data.password,
      url: data.url || null,
      profileID: data.profileID || null,
      currency: data.currency || "USD",
      locale: data.locale || "en-US",
      dateFormat: data.dateFormat || "MM/DD/YYYY",
      themePreference: data.themePreference || "system",
      notifications: {
        budgetAlerts: true,
        recurringReminders: true,
        monthlyEmailSummary: false,
      },
      tokenVersion: 0,
      failedLoginAttempts: 0,
      lockUntil: null,
      resetOtpHash: null,
      resetOtpSalt: null,
      resetOtpExpiresAt: null,
      resetOtpAttempts: 0,
      resetOtpLastSentAt: null,
      resetTokenHash: null,
      resetTokenExpiresAt: null,
      legacyMigrated: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    mem.users.set(id, record);
    mem.emailToId.set(normalizedEmail, id);
    await seedDefaultCategories(id);
    return toPlain(record);
  },

  async updateById(id, updates) {
    const uid = String(id);
    if (isDbConnected()) {
      const doc = await userModel.findByIdAndUpdate(uid, { $set: updates }, { new: true });
      if (updates.email && doc) {
        // email updated in DB
      }
      return doc ? toPlain(doc) : null;
    }
    const existing = mem.users.get(uid);
    if (!existing) return null;
    if (updates.email && updates.email !== existing.email) {
      mem.emailToId.delete(existing.email);
      mem.emailToId.set(String(updates.email).toLowerCase().trim(), uid);
    }
    const updated = { ...existing, ...updates, updatedAt: new Date() };
    mem.users.set(uid, updated);
    return toPlain(updated);
  },

  async deleteById(id) {
    const uid = String(id);
    if (isDbConnected()) {
      const user = await userModel.findByIdAndDelete(uid);
      await Promise.all([
        TransactionModel.deleteMany({ userId: uid }),
        CategoryModel.deleteMany({ userId: uid }),
        BudgetModel.deleteMany({ userId: uid }),
        RecurringModel.deleteMany({ userId: uid }),
        SavingsGoalModel.deleteMany({ userId: uid }),
        NotificationModel.deleteMany({ userId: uid }),
      ]);
      return Boolean(user);
    }
    const existing = mem.users.get(uid);
    if (!existing) return false;
    mem.emailToId.delete(existing.email);
    mem.users.delete(uid);
    for (const map of [mem.transactions, mem.categories, mem.budgets, mem.recurring, mem.goals, mem.notifications]) {
      for (const [k, v] of map.entries()) {
        if (v.userId === uid) map.delete(k);
      }
    }
    return true;
  },
};

export const notificationStore = {
  async list(userId) {
    const uid = String(userId);
    if (isDbConnected()) {
      const docs = await NotificationModel.find({ userId: uid }).sort({ createdAt: -1 }).limit(30);
      return docs.map(toPlain);
    }
    return Array.from(mem.notifications.values())
      .filter((n) => n.userId === uid)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .slice(0, 30)
      .map(toPlain);
  },

  async create(userId, payload) {
    const uid = String(userId);
    if (isDbConnected()) {
      const doc = await NotificationModel.create({ userId: uid, ...payload });
      return toPlain(doc);
    }
    const id = crypto.randomUUID();
    const rec = { _id: id, id, userId: uid, read: false, createdAt: new Date(), ...payload };
    mem.notifications.set(id, rec);
    return toPlain(rec);
  },

  async markRead(userId, notifId) {
    const uid = String(userId);
    if (isDbConnected()) {
      const doc = await NotificationModel.findOneAndUpdate(
        { _id: notifId, userId: uid },
        { $set: { read: true } },
        { new: true }
      );
      return doc ? toPlain(doc) : null;
    }
    const item = mem.notifications.get(String(notifId));
    if (!item || item.userId !== uid) return null;
    item.read = true;
    return toPlain(item);
  },

  async markAllRead(userId) {
    const uid = String(userId);
    if (isDbConnected()) {
      await NotificationModel.updateMany({ userId: uid, read: false }, { $set: { read: true } });
      return true;
    }
    for (const item of mem.notifications.values()) {
      if (item.userId === uid) item.read = true;
    }
    return true;
  },
};

export const checkBudgetThresholds = async (userId, categoryName, month) => {
  const uid = String(userId);
  const user = await userStore.findById(uid);
  if (!user?.notifications?.budgetAlerts) return;

  const budgets = await budgetStore.list(uid, month);
  const matching = budgets.find(
    (b) => b.categoryName.toLowerCase() === String(categoryName).toLowerCase()
  );
  if (!matching) return;

  const pct = Math.round((matching.spentCents / matching.limitCents) * 100);
  if (pct >= 100) {
    await notificationStore.create(uid, {
      title: `Budget exceeded: ${matching.categoryName}`,
      message: `You have spent ${pct}% of your ${matching.categoryName} budget for ${month}.`,
      severity: "danger",
    });
  } else if (pct >= matching.alertThreshold) {
    await notificationStore.create(uid, {
      title: `Approaching budget: ${matching.categoryName}`,
      message: `You have reached ${pct}% of your ${matching.categoryName} budget for ${month}.`,
      severity: "warning",
    });
  }
};

export const transactionStore = {
  async list(userId, filters = {}) {
    const uid = String(userId);
    const {
      search = "",
      type = "all",
      category = "",
      startDate = "",
      endDate = "",
      minAmountCents = null,
      maxAmountCents = null,
      sortBy = "date",
      sortOrder = "desc",
      page = 1,
      limit = 20,
    } = filters;

    let items = [];
    if (isDbConnected()) {
      const query = { userId: uid, deletedAt: null };
      if (type === "income" || type === "expense") query.type = type;
      if (category) query.categoryName = category;
      if (startDate || endDate) {
        query.date = {};
        if (startDate) query.date.$gte = startDate;
        if (endDate) query.date.$lte = endDate;
      }
      if (minAmountCents !== null || maxAmountCents !== null) {
        query.amountCents = {};
        if (minAmountCents !== null) query.amountCents.$gte = minAmountCents;
        if (maxAmountCents !== null) query.amountCents.$lte = maxAmountCents;
      }
      if (search) {
        const escaped = String(search).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        query.$or = [
          { title: { $regex: escaped, $options: "i" } },
          { categoryName: { $regex: escaped, $options: "i" } },
          { note: { $regex: escaped, $options: "i" } },
        ];
      }
      const sortField = sortBy === "amount" ? "amountCents" : "date";
      const dir = sortOrder === "asc" ? 1 : -1;
      const total = await TransactionModel.countDocuments(query);
      const docs = await TransactionModel.find(query)
        .sort({ [sortField]: dir, createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit);
      return {
        items: docs.map(toPlain),
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      };
    }

    const q = String(search).toLowerCase().trim();
    items = Array.from(mem.transactions.values())
      .filter((t) => {
        if (t.userId !== uid || t.deletedAt) return false;
        if ((type === "income" || type === "expense") && t.type !== type) return false;
        if (category && t.categoryName !== category) return false;
        if (startDate && t.date < startDate) return false;
        if (endDate && t.date > endDate) return false;
        if (minAmountCents !== null && t.amountCents < minAmountCents) return false;
        if (maxAmountCents !== null && t.amountCents > maxAmountCents) return false;
        if (q) {
          const hay = `${t.title} ${t.categoryName} ${t.note} ${(t.tags || []).join(" ")}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const cmp =
          sortBy === "amount"
            ? a.amountCents - b.amountCents
            : a.date.localeCompare(b.date) || new Date(a.createdAt) - new Date(b.createdAt);
        return sortOrder === "asc" ? cmp : -cmp;
      });

    const total = items.length;
    const paged = items.slice((page - 1) * limit, page * limit).map(toPlain);
    return {
      items: paged,
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    };
  },

  async listAllActive(userId) {
    const uid = String(userId);
    if (isDbConnected()) {
      const docs = await TransactionModel.find({ userId: uid, deletedAt: null }).sort({ date: -1, createdAt: -1 });
      return docs.map(toPlain);
    }
    return Array.from(mem.transactions.values())
      .filter((t) => t.userId === uid && !t.deletedAt)
      .sort((a, b) => b.date.localeCompare(a.date))
      .map(toPlain);
  },

  async create(userId, payload) {
    const uid = String(userId);
    let created;
    if (isDbConnected()) {
      const doc = await TransactionModel.create({ ...payload, userId: uid, deletedAt: null });
      created = toPlain(doc);
    } else {
      const id = crypto.randomUUID();
      const rec = {
        _id: id,
        id,
        userId: uid,
        deletedAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        ...payload,
      };
      mem.transactions.set(id, rec);
      created = toPlain(rec);
    }
    if (created.type === "expense") {
      await checkBudgetThresholds(uid, created.categoryName, created.date.slice(0, 7));
    }
    return created;
  },

  async update(userId, txId, updates) {
    const uid = String(userId);
    if (isDbConnected()) {
      const doc = await TransactionModel.findOneAndUpdate(
        { _id: txId, userId: uid, deletedAt: null },
        { $set: updates },
        { new: true }
      );
      return doc ? toPlain(doc) : null;
    }
    const existing = mem.transactions.get(String(txId));
    if (!existing || existing.userId !== uid || existing.deletedAt) return null;
    const updated = { ...existing, ...updates, updatedAt: new Date() };
    mem.transactions.set(String(txId), updated);
    return toPlain(updated);
  },

  async softDelete(userId, txId) {
    const uid = String(userId);
    if (isDbConnected()) {
      const doc = await TransactionModel.findOneAndUpdate(
        { _id: txId, userId: uid, deletedAt: null },
        { $set: { deletedAt: new Date() } },
        { new: true }
      );
      return doc ? toPlain(doc) : null;
    }
    const existing = mem.transactions.get(String(txId));
    if (!existing || existing.userId !== uid || existing.deletedAt) return null;
    existing.deletedAt = new Date();
    return toPlain(existing);
  },

  async restore(userId, txId) {
    const uid = String(userId);
    if (isDbConnected()) {
      const doc = await TransactionModel.findOneAndUpdate(
        { _id: txId, userId: uid },
        { $set: { deletedAt: null } },
        { new: true }
      );
      return doc ? toPlain(doc) : null;
    }
    const existing = mem.transactions.get(String(txId));
    if (!existing || existing.userId !== uid) return null;
    existing.deletedAt = null;
    return toPlain(existing);
  },
};

export const categoryStore = {
  async list(userId) {
    const uid = String(userId);
    await seedDefaultCategories(uid);
    if (isDbConnected()) {
      const docs = await CategoryModel.find({ userId: uid }).sort({ isDefault: -1, name: 1 });
      return docs.map(toPlain);
    }
    return Array.from(mem.categories.values())
      .filter((c) => c.userId === uid)
      .sort((a, b) => Number(b.isDefault) - Number(a.isDefault) || a.name.localeCompare(b.name))
      .map(toPlain);
  },

  async create(userId, payload) {
    const uid = String(userId);
    if (isDbConnected()) {
      const doc = await CategoryModel.create({ ...payload, userId: uid, isDefault: false });
      return toPlain(doc);
    }
    const id = crypto.randomUUID();
    const rec = { _id: id, id, userId: uid, isDefault: false, createdAt: new Date(), ...payload };
    mem.categories.set(id, rec);
    return toPlain(rec);
  },

  async update(userId, catId, updates) {
    const uid = String(userId);
    if (isDbConnected()) {
      const doc = await CategoryModel.findOneAndUpdate(
        { _id: catId, userId: uid },
        { $set: updates },
        { new: true }
      );
      return doc ? toPlain(doc) : null;
    }
    const existing = mem.categories.get(String(catId));
    if (!existing || existing.userId !== uid) return null;
    const updated = { ...existing, ...updates };
    mem.categories.set(String(catId), updated);
    return toPlain(updated);
  },

  async remove(userId, catId) {
    const uid = String(userId);
    if (isDbConnected()) {
      const doc = await CategoryModel.findOneAndDelete({ _id: catId, userId: uid });
      return Boolean(doc);
    }
    const existing = mem.categories.get(String(catId));
    if (!existing || existing.userId !== uid) return false;
    mem.categories.delete(String(catId));
    return true;
  },
};

export const budgetStore = {
  async list(userId, month) {
    const uid = String(userId);
    const targetMonth = month || new Date().toISOString().slice(0, 7);
    const allTx = await transactionStore.listAllActive(uid);
    const spentByCategory = new Map();
    for (const tx of allTx) {
      if (tx.type === "expense" && tx.date.startsWith(targetMonth)) {
        const key = tx.categoryName.toLowerCase();
        spentByCategory.set(key, (spentByCategory.get(key) || 0) + tx.amountCents);
      }
    }

    let budgets;
    if (isDbConnected()) {
      const docs = await BudgetModel.find({ userId: uid, month: targetMonth }).sort({ categoryName: 1 });
      budgets = docs.map(toPlain);
    } else {
      budgets = Array.from(mem.budgets.values())
        .filter((b) => b.userId === uid && b.month === targetMonth)
        .map(toPlain);
    }

    return budgets.map((b) => {
      const spentCents = spentByCategory.get(b.categoryName.toLowerCase()) || 0;
      const pct = Math.round((spentCents / b.limitCents) * 100);
      const status = pct >= 100 ? "exceeded" : pct >= b.alertThreshold ? "warning" : "ok";
      return { ...b, spentCents, percentage: pct, status };
    });
  },

  async upsert(userId, payload) {
    const uid = String(userId);
    if (isDbConnected()) {
      const doc = await BudgetModel.findOneAndUpdate(
        { userId: uid, month: payload.month, categoryName: payload.categoryName },
        { $set: { limitCents: payload.limitCents, alertThreshold: payload.alertThreshold ?? 80 } },
        { new: true, upsert: true }
      );
      return toPlain(doc);
    }
    const existing = Array.from(mem.budgets.values()).find(
      (b) => b.userId === uid && b.month === payload.month && b.categoryName === payload.categoryName
    );
    if (existing) {
      existing.limitCents = payload.limitCents;
      existing.alertThreshold = payload.alertThreshold ?? 80;
      return toPlain(existing);
    }
    const id = crypto.randomUUID();
    const rec = {
      _id: id,
      id,
      userId: uid,
      alertThreshold: 80,
      createdAt: new Date(),
      ...payload,
    };
    mem.budgets.set(id, rec);
    return toPlain(rec);
  },

  async update(userId, budgetId, updates) {
    const uid = String(userId);
    if (isDbConnected()) {
      const doc = await BudgetModel.findOneAndUpdate(
        { _id: budgetId, userId: uid },
        { $set: updates },
        { new: true }
      );
      return doc ? toPlain(doc) : null;
    }
    const existing = mem.budgets.get(String(budgetId));
    if (!existing || existing.userId !== uid) return null;
    const updated = { ...existing, ...updates };
    mem.budgets.set(String(budgetId), updated);
    return toPlain(updated);
  },

  async remove(userId, budgetId) {
    const uid = String(userId);
    if (isDbConnected()) {
      const doc = await BudgetModel.findOneAndDelete({ _id: budgetId, userId: uid });
      return Boolean(doc);
    }
    const existing = mem.budgets.get(String(budgetId));
    if (!existing || existing.userId !== uid) return false;
    mem.budgets.delete(String(budgetId));
    return true;
  },
};

export const recurringStore = {
  async list(userId) {
    const uid = String(userId);
    if (isDbConnected()) {
      const docs = await RecurringModel.find({ userId: uid }).sort({ nextDueDate: 1 });
      return docs.map(toPlain);
    }
    return Array.from(mem.recurring.values())
      .filter((r) => r.userId === uid)
      .sort((a, b) => a.nextDueDate.localeCompare(b.nextDueDate))
      .map(toPlain);
  },

  async create(userId, payload) {
    const uid = String(userId);
    if (isDbConnected()) {
      const doc = await RecurringModel.create({ ...payload, userId: uid });
      return toPlain(doc);
    }
    const id = crypto.randomUUID();
    const rec = { _id: id, id, userId: uid, active: true, lastRunAt: null, createdAt: new Date(), ...payload };
    mem.recurring.set(id, rec);
    return toPlain(rec);
  },

  async update(userId, recId, updates) {
    const uid = String(userId);
    if (isDbConnected()) {
      const doc = await RecurringModel.findOneAndUpdate(
        { _id: recId, userId: uid },
        { $set: updates },
        { new: true }
      );
      return doc ? toPlain(doc) : null;
    }
    const existing = mem.recurring.get(String(recId));
    if (!existing || existing.userId !== uid) return null;
    const updated = { ...existing, ...updates };
    mem.recurring.set(String(recId), updated);
    return toPlain(updated);
  },

  async findOne(userId, recId) {
    const uid = String(userId);
    if (isDbConnected()) {
      const doc = await RecurringModel.findOne({ _id: recId, userId: uid });
      return doc ? toPlain(doc) : null;
    }
    const existing = mem.recurring.get(String(recId));
    return existing && existing.userId === uid ? toPlain(existing) : null;
  },

  async remove(userId, recId) {
    const uid = String(userId);
    if (isDbConnected()) {
      const doc = await RecurringModel.findOneAndDelete({ _id: recId, userId: uid });
      return Boolean(doc);
    }
    const existing = mem.recurring.get(String(recId));
    if (!existing || existing.userId !== uid) return false;
    mem.recurring.delete(String(recId));
    return true;
  },
};

export const goalStore = {
  async list(userId) {
    const uid = String(userId);
    if (isDbConnected()) {
      const docs = await SavingsGoalModel.find({ userId: uid }).sort({ createdAt: -1 });
      return docs.map(toPlain);
    }
    return Array.from(mem.goals.values())
      .filter((g) => g.userId === uid)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .map(toPlain);
  },

  async create(userId, payload) {
    const uid = String(userId);
    if (isDbConnected()) {
      const doc = await SavingsGoalModel.create({ ...payload, userId: uid });
      return toPlain(doc);
    }
    const id = crypto.randomUUID();
    const rec = { _id: id, id, userId: uid, currentCents: 0, createdAt: new Date(), ...payload };
    mem.goals.set(id, rec);
    return toPlain(rec);
  },

  async update(userId, goalId, updates) {
    const uid = String(userId);
    if (isDbConnected()) {
      const doc = await SavingsGoalModel.findOneAndUpdate(
        { _id: goalId, userId: uid },
        { $set: updates },
        { new: true }
      );
      return doc ? toPlain(doc) : null;
    }
    const existing = mem.goals.get(String(goalId));
    if (!existing || existing.userId !== uid) return null;
    const updated = { ...existing, ...updates };
    mem.goals.set(String(goalId), updated);
    return toPlain(updated);
  },

  async contribute(userId, goalId, addCents) {
    const uid = String(userId);
    if (isDbConnected()) {
      const doc = await SavingsGoalModel.findOneAndUpdate(
        { _id: goalId, userId: uid },
        { $inc: { currentCents: addCents } },
        { new: true }
      );
      return doc ? toPlain(doc) : null;
    }
    const existing = mem.goals.get(String(goalId));
    if (!existing || existing.userId !== uid) return null;
    existing.currentCents = (existing.currentCents || 0) + addCents;
    return toPlain(existing);
  },

  async remove(userId, goalId) {
    const uid = String(userId);
    if (isDbConnected()) {
      const doc = await SavingsGoalModel.findOneAndDelete({ _id: goalId, userId: uid });
      return Boolean(doc);
    }
    const existing = mem.goals.get(String(goalId));
    if (!existing || existing.userId !== uid) return false;
    mem.goals.delete(String(goalId));
    return true;
  },
};
