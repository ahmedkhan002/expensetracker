import crypto from "crypto";
import path from "path";
import fs from "fs";
import multer from "multer";

const tempDir = "/tmp/ledgerly-uploads";
if (!fs.existsSync(tempDir)) {
  fs.mkdirSync(tempDir, { recursive: true });
}

const ALLOWED_MIME = new Map([
  ["image/jpeg", ".jpg"],
  ["image/png", ".png"],
  ["image/webp", ".webp"],
]);

const storage = multer.diskStorage({
  destination: function (_req, _file, cb) {
    cb(null, tempDir);
  },
  filename: function (_req, file, cb) {
    const ext = ALLOWED_MIME.get(file.mimetype) || ".bin";
    const safeName = `${crypto.randomUUID()}${ext}`;
    const resolved = path.resolve(tempDir, safeName);
    if (!resolved.startsWith(path.resolve(tempDir) + path.sep)) {
      return cb(new Error("Invalid upload path"));
    }
    cb(null, safeName);
  },
});

const fileFilter = (_req, file, cb) => {
  if (!ALLOWED_MIME.has(file.mimetype)) {
    return cb(new Error("Only JPEG, PNG, and WebP images are allowed"));
  }
  cb(null, true);
};

export const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 2 * 1024 * 1024, // 2MB
    files: 1,
  },
});
