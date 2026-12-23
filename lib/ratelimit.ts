import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
import type { NextRequest } from "next/server";

function getRedis(): Redis | null {
  if (!process.env.UPSTASH_REDIS_REST_URL || !process.env.UPSTASH_REDIS_REST_TOKEN) {
    return null;
  }
  return new Redis({
    url: process.env.UPSTASH_REDIS_REST_URL,
    token: process.env.UPSTASH_REDIS_REST_TOKEN,
    retry: { retries: 1, backoff: () => 100 },
  });
}

const redis = getRedis();

// A limiter that takes longer than this lets the request through.
const TIMEOUT_MS = 1500;

export const ordersLimiter = redis
  ? new Ratelimit({
      redis,
      prefix: "ratelimit:orders",
      timeout: TIMEOUT_MS,
      limiter: Ratelimit.slidingWindow(5, "60 s"),
    })
  : null;

export const couponLimiter = redis
  ? new Ratelimit({
      redis,
      prefix: "ratelimit:coupons",
      timeout: TIMEOUT_MS,
      limiter: Ratelimit.slidingWindow(10, "60 s"),
    })
  : null;

/**
 * Seconds to wait when the visitor is over the limit, otherwise null.
 * If the limiter itself is unreachable the request goes through: losing the limit
 * for a while is better than turning every customer away.
 */
export async function retryAfter(
  limiter: Ratelimit | null,
  request: NextRequest
): Promise<number | null> {
  if (!limiter) return null;
  try {
    const { success, reset } = await limiter.limit(getIP(request));
    if (success) return null;
    return Math.max(1, Math.ceil((reset - Date.now()) / 1000));
  } catch (error) {
    console.error("Rate limiter unavailable, letting the request through:", error);
    return null;
  }
}

function getIP(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0].trim();
  }
  return request.headers.get("x-real-ip") ?? "anonymous";
}
