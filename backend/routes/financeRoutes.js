import express from "express";
import userAuth from "../middleWare/userAuth.js";
import { upload } from "../middleWare/multer.js";
import {
  budgetSchema,
  categorySchema,
  goalContributeSchema,
  goalSchema,
  recurringSchema,
  transactionCreateSchema,
  transactionUpdateSchema,
  validateBody,
} from "../validators/schemas.js";
import {
  contributeGoal,
  createCategory,
  createGoal,
  createRecurring,
  createTransaction,
  deleteBudget,
  deleteCategory,
  deleteGoal,
  deleteRecurring,
  deleteTransaction,
  getAnalyticsSummary,
  importTransactions,
  listBudgets,
  listCategories,
  listGoals,
  listNotifications,
  listRecurring,
  listTransactions,
  markAllNotificationsRead,
  markNotificationRead,
  restoreTransaction,
  runRecurringNow,
  updateCategory,
  updateRecurring,
  updateTransaction,
  upsertBudget,
} from "../controllers/financeController.js";

const financeRouter = express.Router();

financeRouter.use(userAuth);

// Analytics
financeRouter.get("/analytics/summary", getAnalyticsSummary);

// Transactions
financeRouter.get("/transactions", listTransactions);
financeRouter.post("/transactions", upload.single("receipt"), validateBody(transactionCreateSchema), createTransaction);
financeRouter.post("/transactions/import", importTransactions);
financeRouter.patch("/transactions/:id", validateBody(transactionUpdateSchema), updateTransaction);
financeRouter.delete("/transactions/:id", deleteTransaction);
financeRouter.post("/transactions/:id/restore", restoreTransaction);

// Categories
financeRouter.get("/categories", listCategories);
financeRouter.post("/categories", validateBody(categorySchema), createCategory);
financeRouter.patch("/categories/:id", validateBody(categorySchema.partial()), updateCategory);
financeRouter.delete("/categories/:id", deleteCategory);

// Budgets
financeRouter.get("/budgets", listBudgets);
financeRouter.post("/budgets", validateBody(budgetSchema), upsertBudget);
financeRouter.delete("/budgets/:id", deleteBudget);

// Recurring
financeRouter.get("/recurring", listRecurring);
financeRouter.post("/recurring", validateBody(recurringSchema), createRecurring);
financeRouter.patch("/recurring/:id", validateBody(recurringSchema.partial()), updateRecurring);
financeRouter.post("/recurring/:id/run", runRecurringNow);
financeRouter.delete("/recurring/:id", deleteRecurring);

// Savings Goals
financeRouter.get("/goals", listGoals);
financeRouter.post("/goals", validateBody(goalSchema), createGoal);
financeRouter.post("/goals/:id/contribute", validateBody(goalContributeSchema), contributeGoal);
financeRouter.delete("/goals/:id", deleteGoal);

// Notifications
financeRouter.get("/notifications", listNotifications);
financeRouter.patch("/notifications/:id/read", markNotificationRead);
financeRouter.post("/notifications/read-all", markAllNotificationsRead);

export default financeRouter;
