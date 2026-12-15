// In-memory failed-attempt limiter for server functions that call `auth.api` directly
// (Better-Auth's own limiter only covers requests through its HTTP handler).
// State is per server process: it resets on restart and is not shared between
// instances. Move it to the database or Redis before running more than one instance.

type Entry = { count: number; resetAt: number };

const store = new Map<string, Entry>();
const MAX_KEYS = 10_000;

function prune(now: number) {
  for (const [key, entry] of store) {
    if (entry.resetAt <= now) store.delete(key);
  }
}

/** Seconds until the key is allowed again, or 0 if it isn't currently blocked. */
export function blockedFor(key: string, max: number): number {
  const entry = store.get(key);
  const now = Date.now();
  if (!entry || entry.resetAt <= now || entry.count < max) return 0;
  return Math.ceil((entry.resetAt - now) / 1000);
}

/** Record one failed attempt. The window starts at the first failure. */
export function recordFailure(key: string, windowMs: number): void {
  const now = Date.now();
  if (store.size >= MAX_KEYS) prune(now);
  const entry = store.get(key);
  if (!entry || entry.resetAt <= now) {
    store.set(key, { count: 1, resetAt: now + windowMs });
  } else {
    entry.count += 1;
  }
}

export function clearFailures(key: string): void {
  store.delete(key);
}
