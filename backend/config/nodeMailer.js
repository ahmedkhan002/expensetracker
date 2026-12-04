import nodemailer from "nodemailer";
import "dotenv/config";

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST || "smtp-relay.brevo.com",
  port: Number(process.env.SMTP_PORT || 587),
  secure: false,
  connectionTimeout: 4000,
  greetingTimeout: 4000,
  socketTimeout: 5000,
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASSWORD,
  },
});

export const isEmailConfigured = () =>
  Boolean(process.env.SMTP_USER && process.env.SMTP_PASSWORD && process.env.SENDER_EMAIL);

export const buildOtpEmailHtml = ({ name, code }) => `
  <div style="font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background:#f8f7fc; padding:32px 16px; color:#111827;">
    <div style="max-width:480px; margin:0 auto; background:#ffffff; border:1px solid #e5e7eb; border-radius:16px; padding:32px;">
      <div style="font-size:18px; font-weight:700; color:#6d28d9; margin-bottom:16px;">Ledgerly Expense Tracker</div>
      <h1 style="font-size:20px; font-weight:700; margin:0 0 12px; color:#111827;">Password Reset Verification Code</h1>
      <p style="font-size:14px; line-height:1.6; color:#4b5563; margin:0 0 24px;">
        Hi ${String(name || "there").replace(/[<>&"']/g, "")}, use the 6-digit verification code below to reset your password. This code expires in 10 minutes and can only be used once.
      </p>
      <div style="background:#f5f3ff; border:1px solid #ddd6fe; border-radius:12px; padding:20px; text-align:center; margin-bottom:24px;">
        <span style="font-family: 'JetBrains Mono', monospace; font-size:32px; font-weight:700; letter-spacing:8px; color:#5b21b6;">${code}</span>
      </div>
      <p style="font-size:12px; line-height:1.5; color:#6b7280; margin:0;">
        If you did not request a password reset, you can safely ignore this email. Your existing password remains unchanged.
      </p>
    </div>
  </div>
`;

export const buildWelcomeEmailHtml = ({ name }) => `
  <div style="font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background:#f8f7fc; padding:32px 16px; color:#111827;">
    <div style="max-width:480px; margin:0 auto; background:#ffffff; border:1px solid #e5e7eb; border-radius:16px; padding:32px;">
      <div style="font-size:18px; font-weight:700; color:#6d28d9; margin-bottom:16px;">Ledgerly Expense Tracker</div>
      <h1 style="font-size:20px; font-weight:700; margin:0 0 12px; color:#111827;">Welcome to Ledgerly</h1>
      <p style="font-size:14px; line-height:1.6; color:#4b5563; margin:0;">
        Hi ${String(name || "there").replace(/[<>&"']/g, "")}, your account is ready. Track income, expenses, budgets, and savings goals in one workspace.
      </p>
    </div>
  </div>
`;

export default transporter;