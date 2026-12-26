import Redis from 'ioredis';
import { env } from './env.js';

let redisClient = null;
let redisReady = false;
const memoryStore = new Map();

export function initRedis() {
  if (!env.redisUrl) {
    console.log('[Redis] REDIS_URL not set — using in-memory TTL store fallback for dev.');
    return null;
  }

  try {
    redisClient = new Redis(env.redisUrl, {
      maxRetriesPerRequest: 1,
      lazyConnect: true,
      retryStrategy: () => null,
    });
    redisClient.on('ready', () => {
      redisReady = true;
      console.log('[Redis] Connected.');
    });
    redisClient.on('error', () => {
      redisReady = false;
    });
    redisClient.connect().catch(() => {
      console.warn('[Redis] Unreachable — falling back to in-memory TTL store.');
    });
  } catch {
    redisReady = false;
  }
  return redisClient;
}

export async function cacheSet(key, value, ttlSeconds = 300) {
  if (redisClient && redisReady) {
    await redisClient.set(key, JSON.stringify(value), 'EX', ttlSeconds);
    return;
  }
  memoryStore.set(key, { value, expiresAt: Date.now() + ttlSeconds * 1000 });
}

export async function cacheGet(key) {
  if (redisClient && redisReady) {
    const raw = await redisClient.get(key);
    return raw ? JSON.parse(raw) : null;
  }
  const entry = memoryStore.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    memoryStore.delete(key);
    return null;
  }
  return entry.value;
}

export async function cacheDel(key) {
  if (redisClient && redisReady) {
    await redisClient.del(key);
    return;
  }
  memoryStore.delete(key);
}

export function isRedisConnected() {
  return Boolean(redisClient && redisReady);
}
