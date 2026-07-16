/**
 * Identity middleware — tamper-evident single-user identity.
 *
 * The app is intentionally single-user (per the README design), but the
 * original implementation trusted a raw `user-id` header verbatim. Anyone who
 * guessed or set that header could impersonate any user and read/mutate their
 * data. This middleware makes the header tamper-evident without introducing a
 * login system:
 *
 *   - When ENABLE_USER_SIGNING is "true" and USER_SECRET is set, the header
 *     MUST be of the form `<bareId>.<hmac>` where hmac = HMAC-SHA256 of bareId
 *     using USER_SECRET. Unsigned or bad-signature ids are rejected with 401.
 *   - Otherwise (dev, or signing not enabled), a plain bare id is accepted and
 *     a warning is logged on startup. This keeps local dev frictionless while
 *     making the security posture explicit.
 *
 * The verified bare id is exposed both as `req.user.id` (typed) and by
 * overwriting `req.headers['user-id']` with the bare id, so existing
 * `req.headers['user-id']` call sites keep working unchanged.
 */
import { createHmac, timingSafeEqual } from 'crypto';
import type { Request, Response, NextFunction } from 'express';
import { logger } from '../utils/logger';

declare global {
  namespace Express {
    interface Request {
      user?: { id: string };
    }
  }
}

const USER_SECRET = process.env.USER_SECRET || '';
const SIGNING_ENABLED = process.env.ENABLE_USER_SIGNING === 'true' && USER_SECRET.length > 0;

if (process.env.NODE_ENV !== 'test') {
  if (SIGNING_ENABLED) {
    logger.info('User-id signing enabled (tamper-evident identity).');
  } else {
    logger.warn(
      'User-id signing is DISABLED. The user-id header is trusted as-is. ' +
        'Set ENABLE_USER_SIGNING=true and USER_SECRET to harden identity.'
    );
  }
}

function sign(bareId: string): string {
  return createHmac('sha256', USER_SECRET).update(bareId).digest('hex');
}

function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ab.length !== bb.length) return false;
  return timingSafeEqual(ab, bb);
}

/**
 * Verify and extract the bare user id from the incoming header.
 * Returns the bare id if valid, otherwise null.
 */
export function verifyUserId(raw: string | undefined): string | null {
  if (!raw || typeof raw !== 'string' || raw.trim() === '') return null;

  if (!SIGNING_ENABLED) {
    // Unsigned mode: accept the id as-is (already warned on startup).
    return raw.trim();
  }

  const lastDot = raw.lastIndexOf('.');
  if (lastDot === -1) return null;

  const bareId = raw.slice(0, lastDot);
  const sig = raw.slice(lastDot + 1);
  if (!bareId || !sig) return null;

  return safeEqual(sig, sign(bareId)) ? bareId : null;
}

/**
 * Express middleware that requires a valid user-id header.
 */
export function requireUser(req: Request, res: Response, next: NextFunction): void {
  const bareId = verifyUserId(req.headers['user-id'] as string | undefined);
  if (!bareId) {
    res.status(401).json({ status: 'error', statusCode: 401, message: 'Missing or invalid user identity.' });
    return;
  }
  req.user = { id: bareId };
  // Keep the legacy header path working with the verified bare id.
  req.headers['user-id'] = bareId;
  next();
}

/**
 * The matching client-side signer, exported for tests and for any tooling that
 * needs to mint a signed header. In production, the frontend would compute the
 * same HMAC (using a public/non-secret derivation) OR a trusted edge would sign
 * the id. For the single-user POC we simply expose the helper.
 */
export function signUserId(bareId: string): string {
  return SIGNING_ENABLED ? `${bareId}.${sign(bareId)}` : bareId;
}
