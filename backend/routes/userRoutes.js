import express from "express";
import {
  changePassword,
  deleteAccount,
  deleteFile,
  updateProfile,
  uploadFile,
  userData,
  UserExpense,
  UserIncome,
} from "../controllers/userController.js";
import userAuth from "../middleWare/userAuth.js";
import { upload } from "../middleWare/multer.js";
import {
  changePasswordSchema,
  deleteAccountSchema,
  profileUpdateSchema,
  validateBody,
} from "../validators/schemas.js";

const userRouter = express.Router();

userRouter.get("/user-data", userAuth, userData);
userRouter.patch("/profile", userAuth, validateBody(profileUpdateSchema), updateProfile);
userRouter.patch("/change-password", userAuth, validateBody(changePasswordSchema), changePassword);
userRouter.delete("/account", userAuth, validateBody(deleteAccountSchema), deleteAccount);
userRouter.post("/upload", userAuth, upload.single("image"), uploadFile);
userRouter.post("/delete-file", userAuth, deleteFile);

// Legacy endpoints preserved
userRouter.post("/add-income", userAuth, UserIncome);
userRouter.post("/add-expense", userAuth, UserExpense);

export default userRouter;