import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { IsEmail, IsString, MaxLength } from 'class-validator';
import type { Request } from 'express';
import { PrismaService } from '../prisma/prisma.service';
import { TokenService } from './token';

export class LoginDto {
  @IsEmail()
  email!: string;

  @IsString()
  @MaxLength(200)
  password!: string;
}

export interface AdminClaims {
  sub: string;
  email: string;
}

const MAX_FAILURES = 5;
const LOCK_MS = 15 * 60_000;
// Compared against when the email is unknown, so timing doesn't reveal which emails exist.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 10);

@Injectable()
export class AdminAuthService {
  private readonly failures = new Map<
    string,
    { count: number; until: number }
  >();

  constructor(
    private readonly prisma: PrismaService,
    private readonly tokens: TokenService,
  ) {}

  async login(dto: LoginDto, now = Date.now()): Promise<{ token: string }> {
    const email = dto.email.trim().toLowerCase();
    const f = this.failures.get(email);
    if (f && f.count >= MAX_FAILURES && f.until > now) {
      throw new HttpException(
        'Too many failed attempts. Try again in 15 minutes.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const user = await this.prisma.adminUser.findUnique({ where: { email } });
    const ok = await bcrypt.compare(
      dto.password,
      user?.passwordHash ?? DUMMY_HASH,
    );
    if (!user || !ok) {
      const count = f && f.until > now ? f.count + 1 : 1;
      this.failures.set(email, { count, until: now + LOCK_MS });
      throw new UnauthorizedException('Email or password is incorrect');
    }

    this.failures.delete(email);
    const claims: AdminClaims = { sub: user.id, email: user.email };
    return { token: this.tokens.sign({ ...claims }) };
  }
}

/** Requires `Authorization: Bearer <token>` from /admin/auth/login. */
@Injectable()
export class AdminGuard implements CanActivate {
  constructor(private readonly tokens: TokenService) {}

  canActivate(ctx: ExecutionContext): boolean {
    const req = ctx
      .switchToHttp()
      .getRequest<Request & { admin?: AdminClaims }>();
    const [scheme, token] = (req.headers.authorization ?? '').split(' ');
    if (scheme !== 'Bearer' || !token) throw new UnauthorizedException();
    const claims = this.tokens.verify<AdminClaims>(token);
    if (!claims) throw new UnauthorizedException();
    req.admin = claims;
    return true;
  }
}
