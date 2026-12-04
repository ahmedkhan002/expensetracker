import express from "express";
import {
  forgotPassword,
  isAuthenticated,
  login,
  logout,
  refreshSession,
  register,
  resetPassword,
  verifyOtp,
} from "../controllers/authController.js";
import userAuth from "../middleWare/userAuth.js";
import { upload } from "../middleWare/multer.js";
import { authRateLimiter, otpRequestRateLimit } from "../middleWare/security.js";
import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  validateBody,
  verifyOtpSchema,
} from "../validators/schemas.js";

const router = express.Router();

router.post("/register", authRateLimiter, upload.single("profileImage"), validateBody(registerSchema), register);
router.post("/login", authRateLimiter, validateBody(loginSchema), login);
router.post("/refresh", userAuth, refreshSession);
router.post("/logout", logout);
router.get("/is-auth", userAuth, isAuthenticated);

router.post("/forgot-password", authRateLimiter, validateBody(forgotPasswordSchema), otpRequestRateLimit, forgotPassword);
router.post("/verify-otp", authRateLimiter, validateBody(verifyOtpSchema), verifyOtp);
router.post("/reset-password", authRateLimiter, validateBody(resetPasswordSchema), resetPassword);

export default router;