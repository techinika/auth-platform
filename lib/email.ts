const COMMS_WORKER_URL = (
  process.env.NEXT_PUBLIC_COMMS_WORKER_URL || "http://localhost:8789"
).replace(/\/+$/, "");

const DEFAULT_FROM = "Techinika <no-reply@techinika.com>";

export function escapeHtml(str: unknown): string {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

export async function sendEmailViaWorker(opts: {
  to: string;
  subject: string;
  html: string;
  from?: string;
  replyTo?: string;
}): Promise<void> {
  if (!process.env.NEXT_PUBLIC_COMMS_WORKER_URL) {
    console.warn(
      `[AI Studio] NEXT_PUBLIC_COMMS_WORKER_URL not configured — skipping email send to ${opts.to} (${opts.subject})`,
    );
    return;
  }

  const res = await fetch(`${COMMS_WORKER_URL}/api/send-email`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-API-Key": process.env.WORKER_API_KEY || "",
    },
    signal: AbortSignal.timeout(8000),
    body: JSON.stringify({
      toEmail: opts.to,
      subject: opts.subject,
      message: opts.html,
      html: opts.html,
      from: opts.from || DEFAULT_FROM,
      replyTo: opts.replyTo,
    }),
  });

  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || `Email send failed (${res.status})`);
  }
}

export async function sendPasswordResetEmail(opts: {
  to: string;
  resetLink: string;
}): Promise<void> {
  const safeLink = escapeHtml(opts.resetLink);

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <div style="background: linear-gradient(to right, #38b6ff, #3182ce); padding: 20px; text-align: center;">
        <h1 style="color: white; margin: 0;">Reset Your Password</h1>
      </div>
      <div style="padding: 20px; border: 1px solid #e2e8f0; border-top: none;">
        <p>Hi there,</p>
        <p>We received a request to reset your Techinika password. Click the button below to choose a new password:</p>
        <p style="margin: 24px 0; text-align: center;">
          <a href="${safeLink}" style="display: inline-block; background-color: #007bff; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold;">Reset Password</a>
        </p>
        <p style="color: #718096; font-size: 14px;">If the button does not work, copy and paste this link into your browser:</p>
        <p style="color: #3182ce; font-size: 13px; word-break: break-all;">${safeLink}</p>
        <p style="color: #718096; font-size: 14px;">If you did not request this, you can safely ignore this email. This link expires after a short time.</p>
        <p style="color: #718096; font-size: 14px; margin-top: 24px;">Best regards,<br/>The Techinika Team</p>
      </div>
      <div style="text-align: center; padding: 15px; background: #f7fafc; font-size: 12px; color: #a0aec0;">
        This is an automated message from Techinika. For support, contact support@techinika.com
      </div>
    </div>
  `;

  await sendEmailViaWorker({
    to: opts.to,
    subject: "Reset Your Password",
    html,
  });
}

export async function sendEmailVerificationEmail(opts: {
  to: string;
  verifyLink: string;
  name?: string | null;
}): Promise<void> {
  const safeLink = escapeHtml(opts.verifyLink);
  const safeName = escapeHtml(opts.name || "there");

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <div style="background: linear-gradient(to right, #38b6ff, #3182ce); padding: 20px; text-align: center;">
        <h1 style="color: white; margin: 0;">Verify Your Techinika Email</h1>
      </div>
      <div style="padding: 20px; border: 1px solid #e2e8f0; border-top: none;">
        <p>Hi ${safeName},</p>
        <p>Welcome to Techinika! Confirm your email address to activate your account across all Techinika services:</p>
        <p style="margin: 24px 0; text-align: center;">
          <a href="${safeLink}" style="display: inline-block; background-color: #2563eb; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold;">Verify Email Address</a>
        </p>
        <p style="color: #718096; font-size: 14px;">Or copy and paste this link into your browser:</p>
        <p style="color: #3182ce; font-size: 13px; word-break: break-all;">${safeLink}</p>
        <p style="color: #718096; font-size: 14px;">If you did not create this account, you can safely ignore this message.</p>
      </div>
    </div>
  `;

  await sendEmailViaWorker({
    to: opts.to,
    subject: "Verify Your Techinika Email",
    html,
  });
}
