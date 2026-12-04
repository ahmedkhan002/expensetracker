import crypto from 'crypto';
import mongoose from 'mongoose';

// In-memory fallback store used automatically when MongoDB is offline
const usersById = new Map();
const userIdByEmail = new Map();

export const isDbConnected = () => mongoose.connection.readyState === 1;

export const memoryUsers = {
  findOneByEmail(email) {
    const normalized = String(email).toLowerCase().trim();
    const id = userIdByEmail.get(normalized);
    return id ? usersById.get(id) || null : null;
  },

  findById(id) {
    return usersById.get(String(id)) || null;
  },

  create({ fullname, email, password, url = null, profileID = null }) {
    const normalized = String(email).toLowerCase().trim();
    const id = crypto.randomUUID();
    const user = {
      _id: id,
      fullname: fullname.trim(),
      email: normalized,
      password,
      url,
      profileID,
      UserIncome: [],
      UserExpenses: [],
    };
    usersById.set(id, user);
    userIdByEmail.set(normalized, id);
    return user;
  },

  addIncome(userId, { IncomeSource, IncomeAmount, IncomeIcon }) {
    const user = usersById.get(String(userId));
    if (!user) return null;
    user.UserIncome.push({
      _id: crypto.randomUUID(),
      IncomeSource,
      IncomeAmount,
      IncomeIcon,
    });
    return user;
  },

  addExpense(userId, { ExpenseSource, ExpenseAmount, ExpenseIcon }) {
    const user = usersById.get(String(userId));
    if (!user) return null;
    user.UserExpenses.push({
      _id: crypto.randomUUID(),
      ExpenseSource,
      ExpenseAmount,
      ExpenseIcon,
    });
    return user;
  },

  updateProfilePhoto(userId, { url, profileID }) {
    const user = usersById.get(String(userId));
    if (!user) return null;
    user.url = url;
    user.profileID = profileID;
    return user;
  },
};
