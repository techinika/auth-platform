import crypto from "node:crypto";

const globalSigning = globalThis as unknown as {
  __techinikaEphemeralSigningKey?: string;
};

function getSigningSecret(): string {
  const configured =
    process.env.SESSION_SIGNING_SECRET ||
    process.env.SERVICE_ROLE_KEY ||
    process.env.SERVICE_KEY ||
    process.env.SUPABASE_SECRET_KEY;
  if (configured && configured.trim()) {
    return configured.trim();
  }
  if (!globalSigning.__techinikaEphemeralSigningKey) {
    globalSigning.__techinikaEphemeralSigningKey = crypto
      .randomBytes(32)
      .toString("hex");
  }
  return globalSigning.__techinikaEphemeralSigningKey;
}

export function createEmailVerificationToken(
  userId: string,
  email: string,
  ttlMs = 24 * 60 * 60 * 1000,
): string {
  const payload = Buffer.from(
    JSON.stringify({
      uid: userId,
      email: email.trim().toLowerCase(),
      exp: Date.now() + ttlMs,
    }),
    "utf8",
  ).toString("base64url");

  const sig = crypto
    .createHmac("sha256", getSigningSecret())
    .update(payload)
    .digest("base64url");

  return `${payload}.${sig}`;
}

export function verifyEmailVerificationToken(
  token: string,
): { userId: string; email: string } | null {
  if (!token || !token.includes(".")) return null;
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return null;

  const expectedSig = crypto
    .createHmac("sha256", getSigningSecret())
    .update(payload)
    .digest("base64url");

  const a = Buffer.from(sig, "utf8");
  const b = Buffer.from(expectedSig, "utf8");
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
      uid?: string;
      email?: string;
      exp?: number;
    };
    if (!parsed.uid || !parsed.email || !parsed.exp) return null;
    if (parsed.exp <= Date.now()) return null;
    return { userId: parsed.uid, email: parsed.email };
  } catch {
    return null;
  }
}
