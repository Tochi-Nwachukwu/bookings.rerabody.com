import { createHmac, timingSafeEqual } from 'crypto';
import { Injectable } from '@nestjs/common';

/** Signed, expiring session tokens for admin logins (JWT, HS256). */
@Injectable()
export class TokenService {
  private readonly secret = process.env.JWT_SECRET || 'dev-only-secret';
  private readonly ttlSeconds = 12 * 60 * 60;

  sign(
    claims: Record<string, unknown>,
    now = Date.now(),
    ttlSeconds = this.ttlSeconds,
  ): string {
    const iat = Math.floor(now / 1000);
    const header = b64(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
    const payload = b64(
      JSON.stringify({ ...claims, iat, exp: iat + ttlSeconds }),
    );
    return `${header}.${payload}.${this.mac(`${header}.${payload}`)}`;
  }

  /** Returns the claims, or null if the token is forged, malformed or expired. */
  verify<T>(token: string, now = Date.now()): T | null {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const [header, payload, sig] = parts;
    const expected = Buffer.from(this.mac(`${header}.${payload}`));
    const given = Buffer.from(sig);
    if (given.length !== expected.length || !timingSafeEqual(given, expected))
      return null;
    try {
      const h = JSON.parse(Buffer.from(header, 'base64url').toString()) as {
        alg?: string;
      };
      if (h.alg !== 'HS256') return null;
      const claims = JSON.parse(
        Buffer.from(payload, 'base64url').toString(),
      ) as T & {
        exp?: number;
      };
      if (typeof claims.exp !== 'number' || claims.exp * 1000 <= now)
        return null;
      return claims;
    } catch {
      return null;
    }
  }

  private mac(data: string): string {
    return createHmac('sha256', this.secret).update(data).digest('base64url');
  }
}

const b64 = (s: string) => Buffer.from(s).toString('base64url');
