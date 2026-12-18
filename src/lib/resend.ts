import { Resend } from "resend";

const globalForResend = globalThis as unknown as {
  resend: Resend | undefined;
};

const SANDBOX_SENDER_EMAIL = "onboarding@resend.dev";
const DEFAULT_FROM_NAME = "Role-Radar";

export const resend =
  globalForResend.resend ??
  new Resend(process.env.RESEND_API_KEY || "re_placeholder");

function normalizeFromAddress(raw: string): string {
  const trimmed = raw.trim().replace(/^["']|["']$/g, "");
  if (!trimmed) {
    return `${DEFAULT_FROM_NAME} <${SANDBOX_SENDER_EMAIL}>`;
  }
  if (trimmed.includes("<") && trimmed.includes(">")) {
    return trimmed;
  }
  return `${DEFAULT_FROM_NAME} <${trimmed}>`;
}

export function getResendFromAddress(): string {
  const configured =
    process.env.RESEND_FROM_EMAIL?.trim() ||
    process.env.EMAIL_FROM?.trim() ||
    "";

  if (!configured) {
    return `${DEFAULT_FROM_NAME} <${SANDBOX_SENDER_EMAIL}>`;
  }

  return normalizeFromAddress(configured);
}

export function isResendSandboxSender(fromAddress: string): boolean {
  return fromAddress.toLowerCase().includes(SANDBOX_SENDER_EMAIL);
}

export function getResendReplyTo(): string | undefined {
  const replyTo =
    process.env.RESEND_REPLY_TO?.trim() ||
    process.env.ALERT_EMAIL?.trim() ||
    "";
  return replyTo || undefined;
}

if (process.env.NODE_ENV !== "production") {
  globalForResend.resend = resend;
}
