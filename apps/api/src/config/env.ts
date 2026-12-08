/** True when an env value is a real key rather than an .env.example placeholder. */
export function isRealValue(value: string | undefined): value is string {
  return !!value && !/(^|_)x{3,}$|change-me|^xxx/.test(value);
}

export function webUrl(): string {
  return (process.env.WEB_URL ?? 'http://localhost:3000').replace(/\/$/, '');
}

export function isProduction(): boolean {
  return process.env.NODE_ENV === 'production';
}

/** Settings the API cannot run without in production. */
const REQUIRED_IN_PRODUCTION = [
  'DATABASE_URL',
  'WEB_URL',
  'JWT_SECRET',
  'STRIPE_SECRET_KEY',
  'STRIPE_WEBHOOK_SECRET',
  'RESEND_API_KEY',
  'EMAIL_FROM',
];

/** Fails fast at startup instead of failing a customer's booking later. */
export function assertProductionEnv(): void {
  if (!isProduction()) return;
  const missing = REQUIRED_IN_PRODUCTION.filter(
    (k) => !isRealValue(process.env[k]),
  );
  if (missing.length) {
    throw new Error(`Missing production settings: ${missing.join(', ')}`);
  }
  if ((process.env.JWT_SECRET ?? '').length < 32) {
    throw new Error('JWT_SECRET must be at least 32 characters in production');
  }
}
