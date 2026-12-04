import jwt from "jsonwebtoken";
import { getAccessSecret, getRefreshSecret } from "../config/authConfig.js";
import { userStore } from "../config/store.js";

export const buildCookieOptions = (req, maxAgeMs) => {
  const isHttps = req.secure || req.headers["x-forwarded-proto"] === "https";
  const isCrossSite = req.headers["sec-fetch-site"] === "cross-site";
  const opts = {
    httpOnly: true,
    secure: isHttps,
    sameSite: isCrossSite && isHttps ? "none" : "lax",
    path: "/",
  };
  if (isCrossSite && isHttps) opts.partitioned = true;
  if (typeof maxAgeMs === "number") opts.maxAge = maxAgeMs;
  return opts;
};

export const issueSessionCookies = (req, res, user, rememberMe = false) => {
  const accessPayload = { id: user.id, tv: user.tokenVersion || 0, type: "access" };
  const refreshPayload = { id: user.id, tv: user.tokenVersion || 0, rm: Boolean(rememberMe), type: "refresh" };

  const accessToken = jwt.sign(accessPayload, getAccessSecret(), { expiresIn: "15m" });
  const refreshDays = rememberMe ? 30 : 7;
  const refreshToken = jwt.sign(refreshPayload, getRefreshSecret(), { expiresIn: `${refreshDays}d` });

  res.cookie("accessToken", accessToken, buildCookieOptions(req, 15 * 60 * 1000));
  res.cookie("refreshToken", refreshToken, buildCookieOptions(req, refreshDays * 24 * 60 * 60 * 1000));
  // Clear legacy cookie if present
  res.clearCookie("token", buildCookieOptions(req));
};

export const clearSessionCookies = (req, res) => {
  res.clearCookie("accessToken", buildCookieOptions(req));
  res.clearCookie("refreshToken", buildCookieOptions(req));
  res.clearCookie("token", buildCookieOptions(req));
};

const userAuth = async (req, res, next) => {
  const accessToken = req.cookies?.accessToken || req.cookies?.token;
  const refreshToken = req.cookies?.refreshToken;

  if (accessToken) {
    try {
      const decoded = jwt.verify(accessToken, getAccessSecret());
      if (decoded?.id) {
        const user = await userStore.findById(decoded.id);
        if (user && (decoded.tv ?? 0) === (user.tokenVersion ?? 0)) {
          req.userId = user.id;
          req.user = user;
          return next();
        }
      }
    } catch {
      // Fall through to refresh token check if access token expired
    }
  }

  if (refreshToken) {
    try {
      const decoded = jwt.verify(refreshToken, getRefreshSecret());
      if (decoded?.id && decoded?.type === "refresh") {
        const user = await userStore.findById(decoded.id);
        if (user && (decoded.tv ?? 0) === (user.tokenVersion ?? 0)) {
          issueSessionCookies(req, res, user, Boolean(decoded.rm));
          req.userId = user.id;
          req.user = user;
          return next();
        }
      }
    } catch {
      // Invalid or expired refresh token
    }
  }

  return res.status(401).json({ success: false, message: "User Not Authorized" });
};

export default userAuth;