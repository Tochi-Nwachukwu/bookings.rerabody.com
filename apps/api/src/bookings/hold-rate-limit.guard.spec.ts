import { HttpException } from '@nestjs/common';
import { HoldRateLimitGuard } from './hold-rate-limit.guard';

const ctx = (ip: string) =>
  ({ switchToHttp: () => ({ getRequest: () => ({ ip }) }) }) as never;

describe('HoldRateLimitGuard', () => {
  it('allows 10 holds per 10 minutes per visitor', () => {
    const g = new HoldRateLimitGuard();
    const t0 = 1_000_000;
    for (let i = 0; i < 10; i++)
      expect(g.canActivate(ctx('1.1.1.1'), t0 + i)).toBe(true);
    expect(() => g.canActivate(ctx('1.1.1.1'), t0 + 11)).toThrow(HttpException);
    expect(g.canActivate(ctx('2.2.2.2'), t0 + 12)).toBe(true);
    expect(g.canActivate(ctx('1.1.1.1'), t0 + 10 * 60_000 + 1)).toBe(true);
  });
});
