import { createHash } from "node:crypto";

type WindowState = { start: number; count: number };
const windows = new Map<string, WindowState>();
let operations = 0;

function identity(request: Request) {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const address = request.headers.get("x-real-ip") || forwarded || "unknown";
  return createHash("sha256").update(address).digest("hex").slice(0, 20);
}

/** Best-effort per-process limiter. For globally consistent Vercel limits, use a shared store. */
export function takeRateLimit(request: Request, key: string, limit: number, windowMs: number) {
  const now = Date.now();
  const id = `${key}:${identity(request)}`;
  let current = windows.get(id);
  if (!current || now - current.start >= windowMs) {
    current = { start: now, count: 0 };
    windows.set(id, current);
  }
  current.count += 1;
  operations += 1;
  if (operations % 256 === 0) {
    for (const [entry, value] of windows) if (now - value.start > windowMs * 2) windows.delete(entry);
  }
  const retryAfter = Math.max(1, Math.ceil((current.start + windowMs - now) / 1000));
  return { allowed: current.count <= limit, remaining: Math.max(0, limit - current.count), retryAfter };
}
