import { z } from "zod";

const isoDateRegex = /^\d{4}-\d{2}-\d{2}$/;
const monthRegex = /^\d{4}-\d{2}$/;

const isValidCalendarDate = (str) => {
  if (!isoDateRegex.test(str)) return false;
  const [y, m, d] = str.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
};

export const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(128, "Password is too long")
  .regex(/[A-Z]/, "Password must include at least one uppercase letter")
  .regex(/[a-z]/, "Password must include at least one lowercase letter")
  .regex(/[^A-Za-z0-9]/, "Password must include at least one special character");

export const registerSchema = z.object({
  fullname: z
    .string()
    .trim()
    .min(3, "Full name must be at least 3 characters")
    .max(80, "Full name must be under 80 characters")
    .regex(/^[a-zA-Z]+(?: [a-zA-Z]+)*$/, "Full name must contain only letters and spaces"),
  email: z.string().trim().toLowerCase().email("Please enter a valid email address").max(160),
  password: passwordSchema,
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Please enter a valid email address"),
  password: z.string().min(1, "Password is required").max(128),
  rememberMe: z.boolean().optional().default(false),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().email("Please enter a valid email address"),
});

export const verifyOtpSchema = z.object({
  email: z.string().trim().toLowerCase().email("Please enter a valid email address"),
  otp: z.string().trim().regex(/^\d{6}$/, "Verification code must be 6 digits"),
});

export const resetPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().email("Please enter a valid email address"),
  resetToken: z.string().min(16, "Reset token is required"),
  newPassword: passwordSchema,
});

export const profileUpdateSchema = z.object({
  fullname: z
    .string()
    .trim()
    .min(3, "Full name must be at least 3 characters")
    .max(80)
    .regex(/^[a-zA-Z]+(?: [a-zA-Z]+)*$/, "Full name must contain only letters and spaces")
    .optional(),
  email: z.string().trim().toLowerCase().email("Invalid email address").max(160).optional(),
  currency: z.enum(["USD", "EUR", "GBP", "PKR", "INR", "CAD", "AUD", "JPY"]).optional(),
  locale: z.string().trim().min(2).max(20).optional(),
  dateFormat: z.enum(["MM/DD/YYYY", "DD/MM/YYYY", "YYYY-MM-DD"]).optional(),
  themePreference: z.enum(["light", "dark", "system"]).optional(),
  notifications: z
    .object({
      budgetAlerts: z.boolean().optional(),
      recurringReminders: z.boolean().optional(),
      monthlyEmailSummary: z.boolean().optional(),
    })
    .optional(),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Current password is required"),
  newPassword: passwordSchema,
});

export const deleteAccountSchema = z.object({
  password: z.string().min(1, "Password is required to delete your account"),
});

export const transactionCreateSchema = z.object({
  type: z.enum(["income", "expense"]),
  title: z.string().trim().min(2, "Title must be at least 2 characters").max(120),
  amount: z.coerce.number().finite().positive("Amount must be greater than 0").max(100000000),
  categoryName: z.string().trim().min(1, "Category is required").max(60),
  icon: z.string().trim().min(1).max(16).optional().default("💳"),
  date: z.string().refine(isValidCalendarDate, "Invalid date (expected YYYY-MM-DD)"),
  note: z.string().trim().max(500).optional().default(""),
  paymentMethod: z
    .enum(["Card", "Cash", "Bank Transfer", "Digital Wallet", "Other"])
    .optional()
    .default("Card"),
  tags: z.array(z.string().trim().min(1).max(30)).max(8).optional().default([]),
});

export const transactionUpdateSchema = transactionCreateSchema.partial();

export const categorySchema = z.object({
  name: z.string().trim().min(2, "Category name must be at least 2 characters").max(60),
  type: z.enum(["income", "expense"]),
  icon: z.string().trim().min(1).max(16).optional().default("🏷️"),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Color must be a valid hex code").optional().default("#7C3AED"),
});

export const budgetSchema = z.object({
  categoryName: z.string().trim().min(1, "Category is required").max(60),
  month: z.string().regex(monthRegex, "Month must be in YYYY-MM format"),
  limitAmount: z.coerce.number().finite().positive("Budget limit must be greater than 0").max(100000000),
  alertThreshold: z.coerce.number().int().min(10).max(100).optional().default(80),
});

export const recurringSchema = z.object({
  type: z.enum(["income", "expense"]),
  title: z.string().trim().min(2).max(120),
  amount: z.coerce.number().finite().positive("Amount must be greater than 0").max(100000000),
  categoryName: z.string().trim().min(1).max(60),
  icon: z.string().trim().min(1).max(16).optional().default("🔁"),
  paymentMethod: z.enum(["Card", "Cash", "Bank Transfer", "Digital Wallet", "Other"]).optional().default("Bank Transfer"),
  frequency: z.enum(["weekly", "biweekly", "monthly", "yearly"]),
  nextDueDate: z.string().refine(isValidCalendarDate, "Invalid next due date"),
  active: z.boolean().optional().default(true),
});

export const goalSchema = z.object({
  title: z.string().trim().min(2, "Goal title is required").max(100),
  targetAmount: z.coerce.number().finite().positive("Target amount must be greater than 0").max(100000000),
  currentAmount: z.coerce.number().finite().min(0).max(100000000).optional().default(0),
  deadline: z
    .string()
    .refine((v) => !v || isValidCalendarDate(v), "Invalid deadline date")
    .nullable()
    .optional(),
  icon: z.string().trim().min(1).max(16).optional().default("🎯"),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional().default("#7C3AED"),
});

export const goalContributeSchema = z.object({
  amount: z.coerce.number().finite().positive("Contribution must be greater than 0").max(100000000),
});

export const validateBody = (schema) => (req, res, next) => {
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    const msg = parsed.error.issues.map((i) => i.message).join(", ");
    return res.status(400).json({ success: false, message: msg });
  }
  req.validated = parsed.data;
  next();
};
