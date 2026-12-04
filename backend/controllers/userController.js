import bcrypt from "bcryptjs";
import fs from "fs";
import { deleteFromCloudinary, uploadOnCLoudinary } from "../config/cloudinary.js";
import { transactionStore, userStore } from "../config/store.js";
import { clearSessionCookies, issueSessionCookies } from "../middleWare/userAuth.js";

const fileToDataUrlIfSmall = (file) => {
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

export const userData = async (req, res, next) => {
  try {
    const user = await userStore.findById(req.userId);
    if (!user) {
      return res.status(404).json({ success: false, message: "No user found" });
    }

    const allTx = await transactionStore.listAllActive(user.id);
    const income = allTx
      .filter((t) => t.type === "income")
      .map((t) => ({
        _id: t.id,
        IncomeSource: t.title,
        IncomeAmount: t.amountCents / 100,
        IncomeIcon: t.icon,
        date: t.date,
      }));
    const expense = allTx
      .filter((t) => t.type === "expense")
      .map((t) => ({
        _id: t.id,
        ExpenseSource: t.title,
        ExpenseAmount: t.amountCents / 100,
        ExpenseIcon: t.icon,
        date: t.date,
      }));

    return res.json({
      success: true,
      userData: {
        id: user.id,
        name: user.fullname,
        fullname: user.fullname,
        profilePhoto: user.url,
        profileID: user.profileID,
        email: user.email,
        currency: user.currency || "USD",
        locale: user.locale || "en-US",
        dateFormat: user.dateFormat || "MM/DD/YYYY",
        themePreference: user.themePreference || "system",
        notifications: user.notifications || {
          budgetAlerts: true,
          recurringReminders: true,
          monthlyEmailSummary: false,
        },
        income,
        expense,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const updateProfile = async (req, res, next) => {
  try {
    const updates = req.validated;
    if (updates.email) {
      const existing = await userStore.findByEmail(updates.email);
      if (existing && existing.id !== req.userId) {
        return res.status(409).json({ success: false, message: "Email is already in use" });
      }
    }

    const currentUser = await userStore.findById(req.userId);
    if (!currentUser) {
      return res.status(404).json({ success: false, message: "No user found" });
    }

    const mergedNotifications = updates.notifications
      ? { ...(currentUser.notifications || {}), ...updates.notifications }
      : currentUser.notifications;

    const updated = await userStore.updateById(req.userId, {
      ...updates,
      notifications: mergedNotifications,
    });

    return res.json({
      success: true,
      message: "Profile updated",
      user: {
        name: updated.fullname,
        email: updated.email,
        currency: updated.currency,
        locale: updated.locale,
        dateFormat: updated.dateFormat,
        themePreference: updated.themePreference,
        notifications: updated.notifications,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.validated;
    const user = await userStore.findById(req.userId);
    if (!user) {
      return res.status(404).json({ success: false, message: "No user found" });
    }

    const matches = await bcrypt.compare(currentPassword, user.password);
    if (!matches) {
      return res.status(400).json({ success: false, message: "Current password is incorrect" });
    }

    const hashedPassword = await bcrypt.hash(newPassword, 12);
    const updated = await userStore.updateById(user.id, {
      password: hashedPassword,
      tokenVersion: (user.tokenVersion || 0) + 1,
    });

    issueSessionCookies(req, res, updated, true);
    return res.json({ success: true, message: "Password updated successfully" });
  } catch (error) {
    next(error);
  }
};

export const deleteAccount = async (req, res, next) => {
  try {
    const { password } = req.validated;
    const user = await userStore.findById(req.userId);
    if (!user) {
      return res.status(404).json({ success: false, message: "No user found" });
    }

    const matches = await bcrypt.compare(password, user.password);
    if (!matches) {
      return res.status(400).json({ success: false, message: "Incorrect password" });
    }

    if (user.profileID) {
      await deleteFromCloudinary(user.profileID).catch(() => {});
    }

    await userStore.deleteById(user.id);
    clearSessionCookies(req, res);

    return res.json({ success: true, message: "Account permanently deleted" });
  } catch (error) {
    next(error);
  }
};

export const uploadFile = async (req, res, next) => {
  try {
    if (!req.file?.path) {
      return res.status(400).json({ success: false, message: "No image file provided" });
    }
    const user = await userStore.findById(req.userId);
    if (!user) {
      return res.status(404).json({ success: false, message: "No user found" });
    }

    let url = null;
    let profileID = null;

    const uploaded = await uploadOnCLoudinary(req.file.path);
    if (uploaded?.secure_url) {
      url = uploaded.secure_url;
      profileID = uploaded.public_id;
    } else {
      url = fileToDataUrlIfSmall(req.file);
    }

    if (!url) {
      return res.status(400).json({ success: false, message: "Image upload failed or file too large" });
    }

    if (user.profileID && profileID && user.profileID !== profileID) {
      await deleteFromCloudinary(user.profileID).catch(() => {});
    }

    await userStore.updateById(user.id, { url, profileID });
    return res.json({ success: true, url, profileID });
  } catch (error) {
    next(error);
  }
};

export const deleteFile = async (req, res, next) => {
  try {
    const user = await userStore.findById(req.userId);
    if (!user) {
      return res.status(404).json({ success: false, message: "No user found" });
    }

    if (user.profileID) {
      await deleteFromCloudinary(user.profileID).catch(() => {});
    }

    await userStore.updateById(user.id, { url: null, profileID: null });
    return res.json({ success: true, message: "Profile photo removed" });
  } catch (error) {
    next(error);
  }
};

// Backward-compatible endpoints delegating to transactionStore
export const UserIncome = async (req, res, next) => {
  try {
    const { incomeSource, incomeAmount, incomeIcon } = req.body;
    const amountNum = Number(incomeAmount);
    if (!incomeSource || !Number.isFinite(amountNum) || amountNum <= 0) {
      return res.status(400).json({ success: false, message: "Valid income source and positive amount are required" });
    }

    await transactionStore.create(req.userId, {
      type: "income",
      title: String(incomeSource).trim().slice(0, 120),
      amountCents: Math.round(amountNum * 100),
      categoryName: String(incomeSource).trim().slice(0, 60),
      icon: String(incomeIcon || "💵").slice(0, 16),
      date: new Date().toISOString().slice(0, 10),
      paymentMethod: "Bank Transfer",
      note: "",
      tags: [],
    });

    return res.json({ success: true, message: "Income added successfully" });
  } catch (error) {
    next(error);
  }
};

export const UserExpense = async (req, res, next) => {
  try {
    const { expenseSource, expenseAmount, expenseIcon } = req.body;
    const amountNum = Number(expenseAmount);
    if (!expenseSource || !Number.isFinite(amountNum) || amountNum <= 0) {
      return res.status(400).json({ success: false, message: "Valid expense source and positive amount are required" });
    }

    await transactionStore.create(req.userId, {
      type: "expense",
      title: String(expenseSource).trim().slice(0, 120),
      amountCents: Math.round(amountNum * 100),
      categoryName: String(expenseSource).trim().slice(0, 60),
      icon: String(expenseIcon || "💸").slice(0, 16),
      date: new Date().toISOString().slice(0, 10),
      paymentMethod: "Card",
      note: "",
      tags: [],
    });

    return res.json({ success: true, message: "Expense added successfully" });
  } catch (error) {
    next(error);
  }
};
