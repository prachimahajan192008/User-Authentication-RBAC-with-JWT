import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { getUserById, recordAuditLog } from './db.ts';

export interface JwtClaims {
  sub: string;
  email: string;
  full_name: string;
  role: 'reader' | 'admin';
  iat: number;
  exp: number;
  jti: string;
}

export interface AuthenticatedRequest extends Request {
  user?: JwtClaims;
}

// Use environment secret when provided, otherwise generate an ephemeral 256-bit runtime secret.
const JWT_SIGNING_SECRET =
  process.env.JWT_SECRET && process.env.JWT_SECRET.trim().length >= 16
    ? process.env.JWT_SECRET.trim()
    : crypto.randomBytes(32).toString('hex');

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 3 || parts[0] !== 'scrypt') {
    return false;
  }
  const [, salt, originalHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const original = Buffer.from(originalHex, 'hex');
  if (derived.length !== original.length) {
    return false;
  }
  return crypto.timingSafeEqual(derived, original);
}

function base64UrlEncode(input: Buffer | string): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function base64UrlDecode(input: string): string {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/');
  const padLength = (4 - (padded.length % 4)) % 4;
  return Buffer.from(padded + '='.repeat(padLength), 'base64').toString('utf8');
}

export function signJwt(payload: {
  sub: string;
  email: string;
  full_name: string;
  role: 'reader' | 'admin';
}): { token: string; claims: JwtClaims } {
  const now = Math.floor(Date.now() / 1000);
  const claims: JwtClaims = {
    sub: payload.sub,
    email: payload.email,
    full_name: payload.full_name,
    role: payload.role,
    iat: now,
    exp: now + 60 * 60 * 8,
    jti: crypto.randomUUID(),
  };

  const headerEncoded = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payloadEncoded = base64UrlEncode(JSON.stringify(claims));
  const signingInput = `${headerEncoded}.${payloadEncoded}`;

  const signature = crypto
    .createHmac('sha256', JWT_SIGNING_SECRET)
    .update(signingInput)
    .digest();
  const signatureEncoded = base64UrlEncode(signature);

  return {
    token: `${signingInput}.${signatureEncoded}`,
    claims,
  };
}

export function verifyJwt(token: string): JwtClaims | null {
  const segments = token.split('.');
  if (segments.length !== 3) {
    return null;
  }
  const [headerEncoded, payloadEncoded, signatureEncoded] = segments;
  const signingInput = `${headerEncoded}.${payloadEncoded}`;
  const expectedSig = base64UrlEncode(
    crypto.createHmac('sha256', JWT_SIGNING_SECRET).update(signingInput).digest()
  );

  const sigBuffer = Buffer.from(signatureEncoded);
  const expectedBuffer = Buffer.from(expectedSig);
  if (
    sigBuffer.length !== expectedBuffer.length ||
    !crypto.timingSafeEqual(sigBuffer, expectedBuffer)
  ) {
    return null;
  }

  try {
    const header = JSON.parse(base64UrlDecode(headerEncoded)) as { alg?: string; typ?: string };
    if (header.alg !== 'HS256') {
      return null;
    }
    const claims = JSON.parse(base64UrlDecode(payloadEncoded)) as JwtClaims;
    const now = Math.floor(Date.now() / 1000);
    if (typeof claims.exp !== 'number' || claims.exp <= now) {
      return null;
    }
    return claims;
  } catch {
    return null;
  }
}

export function getCurrentUser(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    recordAuditLog({
      actor_email: 'anonymous',
      actor_role: 'none',
      action: req.method,
      resource: req.path,
      status_code: 401,
      detail: 'Missing Bearer token in Authorization header',
    });
    res.status(401).json({
      detail: 'Not authenticated. Provide a valid Authorization: Bearer <token> header.',
    });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  const claims = verifyJwt(token);
  if (!claims) {
    recordAuditLog({
      actor_email: 'invalid-token',
      actor_role: 'none',
      action: req.method,
      resource: req.path,
      status_code: 401,
      detail: 'Invalid or expired JWT signature',
    });
    res.status(401).json({
      detail: 'Could not validate credentials. Token signature invalid or expired.',
    });
    return;
  }

  const user = getUserById(Number(claims.sub));
  if (!user || user.is_active !== 1) {
    res.status(401).json({ detail: 'User account not found or inactive.' });
    return;
  }

  req.user = {
    ...claims,
    role: user.role,
    email: user.email,
    full_name: user.full_name,
  };
  next();
}

export function requireAdmin(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  getCurrentUser(req, res, () => {
    if (!req.user || req.user.role !== 'admin') {
      recordAuditLog({
        actor_email: req.user?.email ?? 'unknown',
        actor_role: req.user?.role ?? 'reader',
        action: req.method,
        resource: req.path,
        status_code: 403,
        detail: 'RBAC denied: admin role required',
      });
      res.status(403).json({
        detail: 'Insufficient privileges. Required role: admin.',
      });
      return;
    }
    next();
  });
}

export function verifyConfiguredAdminPasscode(passcode: string): boolean {
  const configured = process.env.ADMIN_PASSCODE?.trim();
  if (!configured) {
    return false;
  }
  const a = Buffer.from(passcode);
  const b = Buffer.from(configured);
  if (a.length !== b.length) {
    return false;
  }
  return crypto.timingSafeEqual(a, b);
}
