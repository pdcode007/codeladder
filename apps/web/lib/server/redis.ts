import { Redis } from "ioredis";
import { env } from "./env";

const g = globalThis as unknown as { __redis?: Redis };

/** Shared Redis client (BullMQ queues, health checks). Null when REDIS_URL is not set. */
export function redis(): Redis | null {
  if (!env.redisUrl) return null;
  if (!g.__redis) {
    g.__redis = new Redis(env.redisUrl, { maxRetriesPerRequest: null, lazyConnect: true, enableOfflineQueue: false, retryStrategy: (n) => (n > 3 ? null : 500 * n) });
    // Connection errors surface through the calls that use Redis; don't crash or spam the log.
    g.__redis.on("error", () => undefined);
  }
  return g.__redis;
}
