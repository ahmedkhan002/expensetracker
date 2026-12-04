import crypto from "crypto";
import bcrypt from "bcryptjs";
import fs from "fs";
import transporter, {
  buildOtpEmailHtml,
  buildWelcomeEmailHtml,
  isEmailConfigured,
} from "../config/nodeMailer.js";
import { uploadOnCLoudinary } from "../config/cloudinary.js";
import { getOtpSecret } from "../config/authConfig.js";
import { userStore } from "../config/store.js";
import { clearSessionCookies, issueSessionCookies } from "../middleWare/userAuth.js";

const hashOtp = (otp, salt) =>
  crypto.createHmac("sha256", getOtpSecret()).update(`${salt}:${otp}`).digest("hex");

const hashToken = (token) =>
  crypto.createHash("sha256").update(token).digest("hex");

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

export const register = async (req, res, next) => {
  try {
    const { fullname, email, password } = req.validated;

    const existingUser = await userStore.findByEmail(email);
    if (existingUser) {
      if (req.file?.path && fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
      return res.status(409).json({
        success: false,
        message: "An account with this email already exists.",
      });
    }

    let profileUrl = null;
    let profileID = null;
    if (req.file?.path) {
      const uploaded = await uploadOnCLoudinary(req.file.path);
      if (uploaded?.secure_url) {
        profileUrl = uploaded.secure_url;
        profileID = uploaded.public_id;
      } else {
        profileUrl = fileToDataUrlIfSmall(req.file);
      }
    }

    const hashedPassword = await bcrypt.hash(password, 12);
    const user = await userStore.create({
      fullname,
      email,
      password: hashedPassword,
      url: profileUrl,
      profileID,
    });

    if (isEmailConfigured()) {
      transporter
        .sendMail({
          from: process.env.SENDER_EMAIL,
          to: email,
          subject: "Welcome to Ledgerly",
          html: buildWelcomeEmailHtml({ name: fullname }),
        })
        .catch((err) => console.warn("[Mail] Welcome email skipped:", err.message));
    }

    return res.status(201).json({
      success: true,
      message: "Account created successfully. You can now log in.",
      user: {
        id: user.id,
        fullname: user.fullname,
        email: user.email,
        profileUrl: user.url,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const login = async (req, res, next) => {
  try {
    const { email, password, rememberMe } = req.validated;
    const user = await userStore.findByEmail(email);

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password.",
      });
    }

    if (user.lockUntil && new Date(user.lockUntil).getTime() > Date.now()) {
      const minutesLeft = Math.ceil((new Date(user.lockUntil).getTime() - Date.now()) / 60000);
      return res.status(423).json({
        success: false,
        message: `Account temporarily locked due to repeated failed attempts. Try again in ${minutesLeft} minute(s).`,
      });
    }

    const match = await bcrypt.compare(password, user.password);
    if (!match) {
      const attempts = (user.failedLoginAttempts || 0) + 1;
      const updates = { failedLoginAttempts: attempts };
      if (attempts >= 5) {
        updates.lockUntil = new Date(Date.now() + 15 * 60 * 1000);
        updates.failedLoginAttempts = 0;
      }
      await userStore.updateById(user.id, updates);

      return res.status(401).json({
        success: false,
        message:
          attempts >= 5
            ? "Too many failed login attempts. Your account is locked for 15 minutes."
            : "Invalid email or password.",
      });
    }

    if (user.failedLoginAttempts > 0 || user.lockUntil) {
      await userStore.updateById(user.id, { failedLoginAttempts: 0, lockUntil: null });
    }

    issueSessionCookies(req, res, user, rememberMe);

    return res.json({
      success: true,
      message: "Login successful!",
    });
  } catch (error) {
    next(error);
  }
};

export const refreshSession = async (req, res) => {
  return res.json({ success: true, userId: req.userId });
};

export const logout = async (req, res) => {
  clearSessionCookies(req, res);
  return res.json({ success: true, message: "Logged out successfully" });
};

export const isAuthenticated = async (req, res) => {
  return res.json({ success: true, userId: req.userId });
};

// Generic response prevents account enumeration
const GENERIC_OTP_MSG =
  "If an account with that email exists, a 6-digit verification code has been sent.";

export const forgotPassword = async (req, res, next) => {
  try {
    const { email } = req.validated;
    const user = await userStore.findByEmail(email);

    if (!user) {
      return res.json({ success: true, message: GENERIC_OTP_MSG, cooldownSeconds: 60 });
    }

    const now = Date.now();
    if (user.resetOtpLastSentAt) {
      const elapsedSec = Math.floor((now - new Date(user.resetOtpLastSentAt).getTime()) / 1000);
      if (elapsedSec < 60) {
        return res.status(429).json({
          success: false,
          message: `Please wait ${60 - elapsedSec} seconds before requesting another code.`,
          retryAfter: 60 - elapsedSec,
        });
      }
    }

    const code = String(crypto.randomInt(100000, 1000000));
    const salt = crypto.randomBytes(16).toString("hex");
    const otpHash = hashOtp(code, salt);

    await userStore.updateById(user.id, {
      resetOtpHash: otpHash,
      resetOtpSalt: salt,
      resetOtpExpiresAt: new Date(now + 10 * 60 * 1000),
      resetOtpAttempts: 0,
      resetOtpLastSentAt: new Date(now),
      resetTokenHash: null,
      resetTokenExpiresAt: null,
    });

    if (isEmailConfigured()) {
      try {
        await transporter.sendMail({
          from: process.env.SENDER_EMAIL,
          to: user.email,
          subject: "Your Ledgerly password reset code",
          html: buildOtpEmailHtml({ name: user.fullname, code }),
        });
      } catch (mailErr) {
        console.warn("[Mail] OTP delivery failed:", mailErr.message);
      }
    }

    return res.json({
      success: true,
      message: GENERIC_OTP_MSG,
      cooldownSeconds: 60,
      expiresInSeconds: 600,
    });
  } catch (error) {
    next(error);
  }
};

export const verifyOtp = async (req, res, next) => {
  try {
    const { email, otp } = req.validated;
    const user = await userStore.findByEmail(email);

    if (!user || !user.resetOtpHash || !user.resetOtpSalt || !user.resetOtpExpiresAt) {
      return res.status(400).json({
        success: false,
        message: "Invalid or expired verification code.",
      });
    }

    if (new Date(user.resetOtpExpiresAt).getTime() < Date.now()) {
      await userStore.updateById(user.id, {
        resetOtpHash: null,
        resetOtpSalt: null,
        resetOtpExpiresAt: null,
        resetOtpAttempts: 0,
      });
      return res.status(400).json({
        success: false,
        message: "This verification code has expired. Please request a new one.",
      });
    }

    if ((user.resetOtpAttempts || 0) >= 5) {
      await userStore.updateById(user.id, {
        resetOtpHash: null,
        resetOtpSalt: null,
        resetOtpExpiresAt: null,
      });
      return res.status(429).json({
        success: false,
        message: "Too many incorrect attempts. Please request a new verification code.",
      });
    }

    const candidateHash = hashOtp(otp, user.resetOtpSalt);
    const matches =
      candidateHash.length === user.resetOtpHash.length &&
      crypto.timingSafeEqual(Buffer.from(candidateHash, "hex"), Buffer.from(user.resetOtpHash, "hex"));

    if (!matches) {
      const nextAttempts = (user.resetOtpAttempts || 0) + 1;
      const invalidate = nextAttempts >= 5;
      await userStore.updateById(user.id, {
        resetOtpAttempts: nextAttempts,
        ...(invalidate
          ? { resetOtpHash: null, resetOtpSalt: null, resetOtpExpiresAt: null }
          : {}),
      });
      return res.status(400).json({
        success: false,
        message: invalidate
          ? "Maximum verification attempts exceeded. Please request a new code."
          : `Incorrect verification code. ${5 - nextAttempts} attempt(s) remaining.`,
      });
    }

    // Single-use OTP: invalidate OTP immediately and issue short-lived resetToken
    const resetToken = crypto.randomBytes(32).toString("hex");
    await userStore.updateById(user.id, {
      resetOtpHash: null,
      resetOtpSalt: null,
      resetOtpExpiresAt: null,
      resetOtpAttempts: 0,
      resetTokenHash: hashToken(resetToken),
      resetTokenExpiresAt: new Date(Date.now() + 10 * 60 * 1000),
    });

    return res.json({
      success: true,
      message: "Verification code confirmed.",
      resetToken,
    });
  } catch (error) {
    next(error);
  }
};

export const resetPassword = async (req, res, next) => {
  try {
    const { email, resetToken, newPassword } = req.validated;
    const user = await userStore.findByEmail(email);

    if (!user || !user.resetTokenHash || !user.resetTokenExpiresAt) {
      return res.status(400).json({
        success: false,
        message: "Invalid or expired password reset session. Please start over.",
      });
    }

    if (new Date(user.resetTokenExpiresAt).getTime() < Date.now()) {
      await userStore.updateById(user.id, { resetTokenHash: null, resetTokenExpiresAt: null });
      return res.status(400).json({
        success: false,
        message: "Password reset session expired. Please request a new code.",
      });
    }

    const candidateHash = hashToken(resetToken);
    const valid =
      candidateHash.length === user.resetTokenHash.length &&
      crypto.timingSafeEqual(Buffer.from(candidateHash, "hex"), Buffer.from(user.resetTokenHash, "hex"));

    if (!valid) {
      return res.status(400).json({
        success: false,
        message: "Invalid password reset token.",
      });
    }

    const hashedPassword = await bcrypt.hash(newPassword, 12);
    await userStore.updateById(user.id, {
      password: hashedPassword,
      tokenVersion: (user.tokenVersion || 0) + 1, // Invalidate all existing sessions
      failedLoginAttempts: 0,
      lockUntil: null,
      resetOtpHash: null,
      resetOtpSalt: null,
      resetOtpExpiresAt: null,
      resetOtpAttempts: 0,
      resetTokenHash: null,
      resetTokenExpiresAt: null,
    });

    clearSessionCookies(req, res);

    return res.json({
      success: true,
      message: "Password reset successful. Please log in with your new password.",
    });
  } catch (error) {
    next(error);
  }
};
