import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";

export type GameMode = "LIVE" | "SIM";
export type SignedGameSession = { sessionId: string; startedAt: string; mode: GameMode; signature: string };
const localSessions = new Map<string, { userId: string; expiresAt: number; consumed: boolean }>();

function secret() { const value = process.env.GAME_SESSION_SECRET?.trim(); return value && value.length >= 32 ? value : null; }
function canonical(session: Pick<SignedGameSession, "sessionId" | "startedAt" | "mode">, userId: string) {
  return [session.sessionId, session.startedAt, session.mode, userId].join("\n");
}
export function createSignedGameSession(mode: GameMode, userId: string): SignedGameSession | null {
  const key = secret();
  if (!key) return null;
  const session = { sessionId: randomUUID(), startedAt: new Date().toISOString(), mode };
  const signature = createHmac("sha256", key).update(canonical(session, userId)).digest("hex");
  localSessions.set(session.sessionId, { userId, expiresAt: Date.now() + 6 * 60 * 60 * 1000, consumed: false });
  return { ...session, signature };
}

export function verifyGameSignature(session: SignedGameSession, userId: string) {
  const key = secret();
  if (!key || !/^[0-9a-f-]{36}$/i.test(session.sessionId) || !Number.isFinite(Date.parse(session.startedAt))) return false;
  const expected = createHmac("sha256", key).update(canonical(session, userId)).digest();
  let supplied: Buffer;
  try { supplied = Buffer.from(session.signature, "hex"); } catch { return false; }
  return supplied.length === expected.length && timingSafeEqual(supplied, expected);
}

export function consumeLocalSession(sessionId: string, userId: string) {
  const entry = localSessions.get(sessionId);
  if (!entry || entry.userId !== userId || entry.consumed || Date.now() > entry.expiresAt) return false;
  entry.consumed = true;
  localSessions.delete(sessionId);
  return true;
}

export function validGameResult(input: { startedAt: string; mode: GameMode; durationSec: number; score: number }) {
  const duration = Number(input.durationSec);
  const startedAt = Date.parse(input.startedAt);
  const elapsed = (Date.now() - startedAt) / 1000;
  return Number.isFinite(startedAt) && Number.isFinite(duration) && duration >= 10 && duration <= 21_600 &&
    elapsed >= Math.max(0, duration - 20) && elapsed <= 21_600 && Number.isInteger(input.score) &&
    input.score >= 0 && input.score <= Math.min(100_000, duration * 140) && ["LIVE", "SIM"].includes(input.mode);
}
