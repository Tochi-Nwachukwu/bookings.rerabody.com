import { TokenService } from './token';

describe('TokenService', () => {
  const tokens = new TokenService();
  const now = Date.UTC(2030, 0, 1);

  it('round-trips claims', () => {
    const t = tokens.sign({ sub: 'a1', email: 'o@x.com' }, now);
    expect(tokens.verify(t, now + 1000)).toMatchObject({
      sub: 'a1',
      email: 'o@x.com',
    });
  });

  it('rejects expired tokens', () => {
    const t = tokens.sign({ sub: 'a1' }, now);
    expect(tokens.verify(t, now + 12 * 3600_000 + 1)).toBeNull();
  });

  it('rejects tampered payloads and garbage', () => {
    const [h, , s] = tokens.sign({ sub: 'a1' }, now).split('.');
    const forged = Buffer.from(
      JSON.stringify({ sub: 'evil', exp: 9e9 }),
    ).toString('base64url');
    expect(tokens.verify(`${h}.${forged}.${s}`, now)).toBeNull();
    expect(tokens.verify('a.b', now)).toBeNull();
    expect(tokens.verify('', now)).toBeNull();
  });

  it('rejects alg:none tokens', () => {
    const h = Buffer.from(JSON.stringify({ alg: 'none' })).toString(
      'base64url',
    );
    const p = Buffer.from(JSON.stringify({ sub: 'x', exp: 9e9 })).toString(
      'base64url',
    );
    expect(tokens.verify(`${h}.${p}.`, now)).toBeNull();
  });
});
