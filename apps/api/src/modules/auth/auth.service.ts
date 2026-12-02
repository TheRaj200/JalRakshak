import { createHash, randomBytes } from 'node:crypto';
import type { authRepository } from './auth.repository';
import { AppError } from '../../lib/errors';

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');
export function authService(repo: ReturnType<typeof authRepository>, ttlHours: number) {
  const attempts = new Map<string, { count: number; reset: number }>();
  // An in-process account throttle is suitable for this single-instance MVP.
  return {
    async register(input: { name: string; email: string; password: string }) {
      if (!(await repo.registrationAllowed())) throw new AppError(403, 'REGISTRATION_DISABLED', 'Registration is currently closed. Contact your community administrator.');
      if (await repo.emailExists(input.email)) throw new AppError(409, 'EMAIL_EXISTS', 'An account with this email already exists.');
      const hash = await Bun.password.hash(input.password, { algorithm: 'argon2id' });
      await repo.register(crypto.randomUUID(), input.name, input.email, hash);
    },
    async login(email: string, password: string) {
      const now = Date.now();
      for (const [key, value] of attempts) if (value.reset <= now) attempts.delete(key);
      const entry = attempts.get(email) ?? { count: 0, reset: now + 10 * 60_000 };
      if (entry.count >= 8 || attempts.size >= 10000) throw new AppError(429, 'RATE_LIMITED', 'Too many sign-in attempts. Try again in 10 minutes.');
      entry.count++;
      attempts.set(email, entry);
      const record = await repo.credentials(email);
      if (!record || !(await Bun.password.verify(password, String(record.password_hash)))) throw new AppError(401, 'INVALID_LOGIN', 'Email or password is incorrect.');
      attempts.delete(email);
      const token = randomBytes(32).toString('hex');
      const expiresAt = new Date(Date.now() + ttlHours * 3600_000).toISOString();
      await repo.saveSession(hashToken(token), String(record.id), expiresAt);
      return { token, expiresAt, user: (await repo.userById(String(record.id)))! };
    },
    async authenticate(token: string) {
      if (!/^[a-f0-9]{64}$/.test(token)) throw new AppError(401, 'UNAUTHORIZED', 'Please sign in to continue.');
      const user = await repo.sessionUser(hashToken(token));
      if (!user) throw new AppError(401, 'UNAUTHORIZED', 'Your session has expired. Please sign in again.');
      return user;
    },
    async logout(token: string) { await repo.revoke(hashToken(token)); },
  };
}
