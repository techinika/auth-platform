const WINDOW_MS = 60_000;
const MAX_REQUESTS = 10;

const buckets = new Map<string, { count: number; resetAt: number }>();

function pruneExpiredBuckets(now: number) {
  if (buckets.size < 500) return;
  for (const [key, bucket] of buckets.entries()) {
    if (bucket.resetAt <= now) {
      buckets.delete(key);
    }
  }
}

export function isRateLimited(
  key: string,
  max = MAX_REQUESTS,
  windowMs = WINDOW_MS,
): boolean {
  const now = Date.now();
  pruneExpiredBuckets(now);
  const bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return false;
  }
  bucket.count += 1;
  return bucket.count > max;
}

export async function checkRateLimit(
  key: string,
  max = MAX_REQUESTS,
  windowMs = WINDOW_MS,
): Promise<boolean> {
  const redisUrl = process.env.UPSTASH_REDIS_REST_URL?.replace(/\/+$/, "");
  const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN;

  if (redisUrl && redisToken) {
    try {
      const encodedKey = encodeURIComponent(`rl:${key}`);
      const res = await fetch(`${redisUrl}/incr/${encodedKey}`, {
        method: "POST",
        headers: { Authorization: `Bearer ${redisToken}` },
        signal: AbortSignal.timeout(2000),
      });
      if (res.ok) {
        const data = (await res.json()) as { result?: number };
        const count = Number(data?.result || 0);
        if (count === 1) {
          await fetch(
            `${redisUrl}/pexpire/${encodedKey}/${Math.max(1000, windowMs)}`,
            {
              method: "POST",
              headers: { Authorization: `Bearer ${redisToken}` },
              signal: AbortSignal.timeout(2000),
            },
          ).catch(() => {});
        }
        return count > max;
      }
    } catch {
      // Fall back to in-memory limiter if Redis is temporarily unreachable
    }
  }

  return isRateLimited(key, max, windowMs);
}

export function rateLimitKey(req: Request, scope: string, subject?: string): string {
  const ip =
    req.headers.get("cf-connecting-ip")?.trim() ||
    req.headers.get("x-real-ip")?.trim() ||
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "unknown";
  return subject ? `${scope}:${ip}:${subject}` : `${scope}:${ip}`;
}
