import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import "dotenv/config";
import cookieParser from "cookie-parser";
import cors from "cors";
import compression from "compression";
import connectDB from "./config/mongodb.js";
import authRoutes from "./routes/authRoutes.js";
import userRoutes from "./routes/userRoutes.js";
import financeRoutes from "./routes/financeRoutes.js";
import {
  apiRateLimiter,
  csrfGuard,
  sanitizeRequest,
  securityHeaders,
  structuredLogger,
} from "./middleWare/security.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.set("trust proxy", 1);

const port = Number(process.env.PORT) || 3000;

app.use(securityHeaders);
app.use(compression());
app.use(
  cors({
    origin: (origin, callback) => {
      // Allow same-origin requests and explicit APP_URL / localhost dev origins
      if (!origin) return callback(null, true);
      try {
        const parsed = new URL(origin);
        const allowedHosts = new Set(["localhost", "127.0.0.1"]);
        if (process.env.APP_URL) {
          allowedHosts.add(new URL(process.env.APP_URL).hostname);
        }
        if (
          allowedHosts.has(parsed.hostname) ||
          parsed.hostname.endsWith(".run.app") ||
          parsed.hostname.endsWith(".vercel.app") ||
          parsed.hostname.endsWith(".google.com")
        ) {
          return callback(null, true);
        }
      } catch {
        // invalid origin
      }
      return callback(new Error("Origin not allowed by CORS"));
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "X-Requested-With"],
  })
);
app.use(cookieParser());
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true, limit: "1mb" }));
app.use(sanitizeRequest);
app.use(structuredLogger);
app.use(csrfGuard);
app.use(["/auth", "/user", "/api"], apiRateLimiter);
app.use(async (_req, _res, next) => {
  if (process.env.VERCEL) {
    await connectDB();
  }
  next();
});

app.use("/auth", authRoutes);
app.use("/user", userRoutes);
app.use("/api", financeRoutes);

const frontendDist = path.resolve(__dirname, "../frontend/dist");
if (!process.env.VERCEL) {
  app.use(
    express.static(frontendDist, {
      maxAge: "1h",
      setHeaders: (res, filePath) => {
        if (filePath.endsWith("index.html")) {
          res.setHeader("Cache-Control", "no-cache");
        }
      },
    })
  );
}

// Centralized error handling middleware (no stack traces or secrets leaked)
app.use((err, req, res, _next) => {
  if (err?.code === "LIMIT_FILE_SIZE") {
    return res.status(400).json({ success: false, message: "Uploaded file exceeds 2MB limit." });
  }
  if (err?.message?.includes("Only JPEG, PNG, and WebP")) {
    return res.status(400).json({ success: false, message: err.message });
  }
  if (err?.message?.includes("CORS")) {
    return res.status(403).json({ success: false, message: "Cross-origin request denied." });
  }
  if (err?.type === "entity.parse.failed") {
    return res.status(400).json({ success: false, message: "Malformed JSON request body." });
  }
  console.error(JSON.stringify({ ts: new Date().toISOString(), level: "error", path: req.path, msg: err?.message }));
  return res.status(err?.status || 500).json({
    success: false,
    message: err?.status && err.status < 500 ? err.message : "An unexpected server error occurred.",
  });
});

// Return JSON 404 for unmatched API/Auth/User endpoints or serverless fallback
app.use((req, res) => {
  if (
    process.env.VERCEL ||
    req.path === "/api" ||
    req.path.startsWith("/api/") ||
    req.path === "/auth" ||
    req.path.startsWith("/auth/") ||
    req.path === "/user" ||
    req.path.startsWith("/user/")
  ) {
    return res.status(404).json({ success: false, message: "Endpoint not found" });
  }
  return res.sendFile(path.join(frontendDist, "index.html"));
});

if (!process.env.VERCEL) {
  connectDB();
  app.listen(port, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${port}`);
  });
}

export { connectDB };
export default app;