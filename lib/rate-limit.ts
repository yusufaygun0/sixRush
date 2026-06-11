type RateBucket = {
  count: number;
  resetAt: number;
};

type RateLimitResult = {
  allowed: boolean;
  remaining: number;
  resetAt: number;
};

export const ROLL_SUBMISSION_COOLDOWN_MS = 4000;
const WINDOW_MS = 60_000;
const MAX_ROLLS = 10;

const globalForRateLimit = globalThis as typeof globalThis & {
  __sixRushRateLimit?: Map<string, RateBucket>;
  __sixRushSubmissionCooldown?: Map<string, number>;
};

const buckets =
  globalForRateLimit.__sixRushRateLimit ??
  new Map<string, RateBucket>();

const submissionCooldowns =
  globalForRateLimit.__sixRushSubmissionCooldown ??
  new Map<string, number>();

globalForRateLimit.__sixRushRateLimit = buckets;
globalForRateLimit.__sixRushSubmissionCooldown = submissionCooldowns;

export function checkSubmissionCooldown(key: string): RateLimitResult {
  const now = Date.now();
  const resetAt = submissionCooldowns.get(key);

  if (resetAt && resetAt > now) {
    return {
      allowed: false,
      remaining: 0,
      resetAt
    };
  }

  return {
    allowed: true,
    remaining: 1,
    resetAt: now + ROLL_SUBMISSION_COOLDOWN_MS
  };
}

export function recordSubmission(key: string) {
  submissionCooldowns.set(key, Date.now() + ROLL_SUBMISSION_COOLDOWN_MS);
  pruneExpiredSubmissionCooldowns(Date.now());
}

export function checkRollRateLimit(key: string): RateLimitResult {
  const now = Date.now();
  const existing = buckets.get(key);

  if (!existing || existing.resetAt <= now) {
    const resetAt = now + WINDOW_MS;
    buckets.set(key, { count: 1, resetAt });
    pruneExpiredBuckets(now);

    return {
      allowed: true,
      remaining: MAX_ROLLS - 1,
      resetAt
    };
  }

  if (existing.count >= MAX_ROLLS) {
    return {
      allowed: false,
      remaining: 0,
      resetAt: existing.resetAt
    };
  }

  existing.count += 1;

  return {
    allowed: true,
    remaining: MAX_ROLLS - existing.count,
    resetAt: existing.resetAt
  };
}

function pruneExpiredBuckets(now: number) {
  for (const [key, bucket] of buckets.entries()) {
    if (bucket.resetAt <= now) {
      buckets.delete(key);
    }
  }
}

function pruneExpiredSubmissionCooldowns(now: number) {
  for (const [key, resetAt] of submissionCooldowns.entries()) {
    if (resetAt <= now) {
      submissionCooldowns.delete(key);
    }
  }
}
