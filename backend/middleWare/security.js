import helmet from "helmet";
import rateLimit from "express-rate-limit";

export const securityHeaders = helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
      fontSrc: ["'self'", "https://fonts.gstatic.com", "data:"],
      imgSrc: ["'self'", "data:", "blob:", "https://res.cloudinary.com"],
      connectSrc: ["'self'"],
      objectSrc: ["'none'"],
      frameAncestors: ["'self'", "https://aistudio.google.com", "https://*.google.com"],
    },
  },
  crossOriginEmbedderPolicy: false,
  frameguard: false,
});

// Strip MongoDB operator injection keys ($gt, $where, dotted paths) recursively
const cleanValue = (val) => {
  if (Array.isArray(val)) return val.map(cleanValue);
  if (val && typeof val === "object") {
    const out = {};
    for (const [k, v] of Object.entries(val)) {
      if (k.startsWith("$") || k.includes(".")) continue;
      out[k] = cleanValue(v);
    }
    return out;
  }
  return val;
};

export const sanitizeRequest = (req, _res, next) => {
  if (req.body && typeof req.body === "object") {
    req.body = cleanValue(req.body);
  }
  if (req.params && typeof req.params === "object") {
    req.params = cleanValue(req.params);
  }
  if (req.query && typeof req.query === "object") {
    for (const key of Object.keys(req.query)) {
      if (key.startsWith("$") || key.includes(".")) {
        delete req.query[key];
      }
    }
  }
  next();
};

// CSRF protection for cookie-authenticated state-changing requests
export const csrfGuard = (req, res, next) => {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return next();

  const origin = req.headers.origin;
  const forwardedHost = req.headers["x-forwarded-host"] || req.headers.host;
  const hasCustomHeader = req.headers["x-requested-with"] === "XMLHttpRequest";

  if (origin && forwardedHost) {
    try {
      const originHost = new URL(origin).host;
      if (originHost === forwardedHost) return next();
    } catch {
      return res.status(403).json({ success: false, message: "Invalid request origin" });
    }
    return res.status(403).json({ success: false, message: "Cross-origin request blocked" });
  }

  if (hasCustomHeader || !req.cookies?.accessToken) {
    return next();
  }

  return res.status(403).json({ success: false, message: "Missing CSRF verification header" });
};

export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many authentication attempts. Please try again in 15 minutes.",
  },
});

// Per-email + IP limiter for OTP requests
const otpEmailWindow = new Map();
export const otpRequestRateLimit = (req, res, next) => {
  const email = String(req.body?.email || "").toLowerCase().trim();
  const key = `${req.ip}:${email}`;
  const now = Date.now();
  const windowMs = 15 * 60 * 1000;
  const entry = otpEmailWindow.get(key) || { count: 0, resetAt: now + windowMs };

  if (now > entry.resetAt) {
    entry.count = 0;
    entry.resetAt = now + windowMs;
  }

  entry.count += 1;
  otpEmailWindow.set(key, entry);

  if (entry.count > 5) {
    return res.status(429).json({
      success: false,
      message: "Too many verification code requests. Please wait before trying again.",
    });
  }
  next();
};

export const apiRateLimiter = rateLimit({
  windowMs: 1 * 60 * 1000,
  max: 180,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: "Too many requests, please slow down." },
});

export const structuredLogger = (req, res, next) => {
  const start = Date.now();
  res.on("finish", () => {
    if (req.path.startsWith("/assets")) return;
    console.log(
      JSON.stringify({
        ts: new Date().toISOString(),
        method: req.method,
        path: req.path,
        status: res.statusCode,
        ms: Date.now() - start,
      })
    );
  });
  next();
};
