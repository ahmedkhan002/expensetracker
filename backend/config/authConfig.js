import crypto from 'crypto';

// Ephemeral per-process fallback secrets for local/preview execution when env vars are unset
const fallbackAccessSecret = crypto.randomBytes(32).toString('hex');
const fallbackRefreshSecret = crypto.randomBytes(32).toString('hex');
const fallbackOtpSecret = crypto.randomBytes(32).toString('hex');

if (process.env.VERCEL && !process.env.JWT_SECRET) {
  console.error(
    "[AUTH] JWT_SECRET is not set in Vercel Environment Variables — sessions will invalidate across serverless cold starts."
  );
}

export const getAccessSecret = () => process.env.JWT_SECRET || fallbackAccessSecret;
export const getRefreshSecret = () => process.env.JWT_REFRESH_SECRET || process.env.JWT_SECRET || fallbackRefreshSecret;
export const getOtpSecret = () => process.env.OTP_SECRET || process.env.JWT_SECRET || fallbackOtpSecret;

// Keep legacy export name for backward compatibility
export const getJwtSecret = getAccessSecret;
