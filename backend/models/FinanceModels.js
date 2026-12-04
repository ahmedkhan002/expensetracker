import mongoose from "mongoose";

const transactionSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true, index: true },
    type: { type: String, required: true, enum: ["income", "expense"], index: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    amountCents: { type: Number, required: true, min: 1 },
    currency: { type: String, default: "USD" },
    categoryId: { type: String, default: null },
    categoryName: { type: String, required: true, trim: true, maxlength: 60 },
    icon: { type: String, default: "💳" },
    date: { type: String, required: true, index: true }, // YYYY-MM-DD
    note: { type: String, default: "", maxlength: 500 },
    paymentMethod: {
      type: String,
      default: "Card",
      enum: ["Card", "Cash", "Bank Transfer", "Digital Wallet", "Other"],
    },
    tags: [{ type: String, trim: true, maxlength: 30 }],
    receiptUrl: { type: String, default: null },
    deletedAt: { type: Date, default: null, index: true },
  },
  { timestamps: true }
);

transactionSchema.index({ userId: 1, deletedAt: 1, date: -1 });
transactionSchema.index({ userId: 1, type: 1, date: -1 });

const categorySchema = new mongoose.Schema(
  {
    userId: { type: String, required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 60 },
    type: { type: String, required: true, enum: ["income", "expense"] },
    icon: { type: String, default: "🏷️" },
    color: { type: String, default: "#7C3AED" },
    isDefault: { type: Boolean, default: false },
  },
  { timestamps: true }
);
categorySchema.index({ userId: 1, type: 1, name: 1 });

const budgetSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true, index: true },
    categoryName: { type: String, required: true, trim: true, maxlength: 60 },
    month: { type: String, required: true }, // YYYY-MM
    limitCents: { type: Number, required: true, min: 100 },
    alertThreshold: { type: Number, default: 80, min: 10, max: 100 },
  },
  { timestamps: true }
);
budgetSchema.index({ userId: 1, month: 1, categoryName: 1 }, { unique: true });

const recurringSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true, index: true },
    type: { type: String, required: true, enum: ["income", "expense"] },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    amountCents: { type: Number, required: true, min: 1 },
    categoryName: { type: String, required: true, trim: true, maxlength: 60 },
    icon: { type: String, default: "🔁" },
    paymentMethod: { type: String, default: "Bank Transfer" },
    frequency: { type: String, required: true, enum: ["weekly", "biweekly", "monthly", "yearly"] },
    nextDueDate: { type: String, required: true }, // YYYY-MM-DD
    active: { type: Boolean, default: true },
    lastRunAt: { type: Date, default: null },
  },
  { timestamps: true }
);
recurringSchema.index({ userId: 1, active: 1, nextDueDate: 1 });

const savingsGoalSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 100 },
    targetCents: { type: Number, required: true, min: 100 },
    currentCents: { type: Number, default: 0, min: 0 },
    deadline: { type: String, default: null }, // YYYY-MM-DD
    icon: { type: String, default: "🎯" },
    color: { type: String, default: "#7C3AED" },
  },
  { timestamps: true }
);
savingsGoalSchema.index({ userId: 1, createdAt: -1 });

const notificationSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true, index: true },
    title: { type: String, required: true, maxlength: 120 },
    message: { type: String, required: true, maxlength: 300 },
    severity: { type: String, default: "info", enum: ["info", "warning", "danger", "success"] },
    read: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);
notificationSchema.index({ userId: 1, read: 1, createdAt: -1 });

export const TransactionModel = mongoose.models.Transaction || mongoose.model("Transaction", transactionSchema);
export const CategoryModel = mongoose.models.Category || mongoose.model("Category", categorySchema);
export const BudgetModel = mongoose.models.Budget || mongoose.model("Budget", budgetSchema);
export const RecurringModel = mongoose.models.RecurringItem || mongoose.model("RecurringItem", recurringSchema);
export const SavingsGoalModel = mongoose.models.SavingsGoal || mongoose.model("SavingsGoal", savingsGoalSchema);
export const NotificationModel = mongoose.models.Notification || mongoose.model("Notification", notificationSchema);
