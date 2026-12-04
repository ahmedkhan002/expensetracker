import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    fullname: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    url: { type: String, default: null },
    profileID: { type: String, default: null },
    password: { type: String, required: true },
    currency: { type: String, default: "USD", enum: ["USD", "EUR", "GBP", "PKR", "INR", "CAD", "AUD", "JPY"] },
    locale: { type: String, default: "en-US" },
    dateFormat: { type: String, default: "MM/DD/YYYY", enum: ["MM/DD/YYYY", "DD/MM/YYYY", "YYYY-MM-DD"] },
    themePreference: { type: String, default: "system", enum: ["light", "dark", "system"] },
    notifications: {
      budgetAlerts: { type: Boolean, default: true },
      recurringReminders: { type: Boolean, default: true },
      monthlyEmailSummary: { type: Boolean, default: false },
    },
    tokenVersion: { type: Number, default: 0 },
    failedLoginAttempts: { type: Number, default: 0 },
    lockUntil: { type: Date, default: null },
    resetOtpHash: { type: String, default: null },
    resetOtpSalt: { type: String, default: null },
    resetOtpExpiresAt: { type: Date, default: null },
    resetOtpAttempts: { type: Number, default: 0 },
    resetOtpLastSentAt: { type: Date, default: null },
    resetTokenHash: { type: String, default: null },
    resetTokenExpiresAt: { type: Date, default: null },
    legacyMigrated: { type: Boolean, default: false },
    // Retained for seamless migration of legacy records
    UserIncome: [
      {
        IncomeSource: { type: String },
        IncomeAmount: { type: Number },
        IncomeIcon: { type: String },
      },
    ],
    UserExpenses: [
      {
        ExpenseSource: { type: String },
        ExpenseAmount: { type: Number },
        ExpenseIcon: { type: String },
      },
    ],
  },
  { timestamps: true }
);

const userModel = mongoose.models.user || mongoose.model("user", userSchema);

export default userModel;
