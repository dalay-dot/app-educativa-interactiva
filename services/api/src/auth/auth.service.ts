import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { createHash, randomBytes, randomUUID } from 'crypto';
import { ENV, Env } from '../config/env';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../common/audit.service';
import { hashPassword, verifyPassword } from '../common/passwords';

const MAX_FAILED = 5;
const LOCK_MINUTES = 10;
// Hash falso para igualar el tiempo de respuesta cuando el usuario no existe.
let dummyHash: Promise<string> | undefined;

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

const sha256 = (v: string) => createHash('sha256').update(v).digest('hex');

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly audit: AuditService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async login(username: string, password: string, ip?: string) {
    const user = await this.prisma.user.findUnique({ where: { username: username.trim().toLowerCase() } });
    const fail = async (): Promise<never> => {
      await this.audit.record('auth.login_failed', { target: username.slice(0, 40), ip });
      throw new UnauthorizedException('Usuario o contraseña incorrectos');
    };

    if (!user) {
      dummyHash ??= hashPassword('dummy-password-for-timing');
      await verifyPassword(await dummyHash, password);
      return fail();
    }
    if (!user.active) return fail();
    if (user.lockedUntil && user.lockedUntil > new Date()) {
      await verifyPassword(user.passwordHash, password);
      return fail();
    }

    if (!(await verifyPassword(user.passwordHash, password))) {
      const failed = user.failedLogins + 1;
      await this.prisma.user.update({
        where: { id: user.id },
        data: failed >= MAX_FAILED
          ? { failedLogins: 0, lockedUntil: new Date(Date.now() + LOCK_MINUTES * 60_000) }
          : { failedLogins: failed },
      });
      return fail();
    }

    await this.prisma.user.update({ where: { id: user.id }, data: { failedLogins: 0, lockedUntil: null } });
    await this.audit.record('auth.login', { actorId: user.id, ip });
    const tokens = await this.issue(user.id, user.role, randomUUID());
    return {
      ...tokens,
      user: { id: user.id, role: user.role, displayName: user.displayName, avatar: user.avatar, mustChangePassword: user.mustChangePassword },
    };
  }

  async refresh(refreshToken: string) {
    const stored = await this.prisma.refreshToken.findUnique({
      where: { tokenHash: sha256(refreshToken) },
      include: { user: true },
    });
    if (!stored) throw new UnauthorizedException();

    if (stored.revokedAt) {
      // Reutilización de un token ya rotado: posible robo. Se invalida toda la familia.
      await this.prisma.refreshToken.updateMany({ where: { family: stored.family, revokedAt: null }, data: { revokedAt: new Date() } });
      await this.audit.record('auth.refresh_reuse', { actorId: stored.userId, target: stored.family });
      throw new UnauthorizedException();
    }
    if (stored.expiresAt < new Date() || !stored.user.active) throw new UnauthorizedException();

    await this.prisma.refreshToken.update({ where: { id: stored.id }, data: { revokedAt: new Date() } });
    return this.issue(stored.userId, stored.user.role, stored.family);
  }

  async logout(refreshToken: string) {
    const stored = await this.prisma.refreshToken.findUnique({ where: { tokenHash: sha256(refreshToken) } });
    if (stored) {
      await this.prisma.refreshToken.updateMany({ where: { family: stored.family, revokedAt: null }, data: { revokedAt: new Date() } });
    }
  }

  async changePassword(userId: string, current: string, next: string) {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    if (!(await verifyPassword(user.passwordHash, current))) throw new UnauthorizedException('Contraseña actual incorrecta');
    await this.prisma.$transaction([
      this.prisma.user.update({ where: { id: userId }, data: { passwordHash: await hashPassword(next), mustChangePassword: false } }),
      this.prisma.refreshToken.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } }),
    ]);
    await this.audit.record('auth.password_changed', { actorId: userId });
  }

  private async issue(userId: string, role: string, family: string): Promise<TokenPair> {
    const refreshToken = randomBytes(48).toString('base64url');
    await this.prisma.refreshToken.create({
      data: {
        userId,
        family,
        tokenHash: sha256(refreshToken),
        expiresAt: new Date(Date.now() + this.env.refreshTtlDays * 86_400_000),
      },
    });
    const accessToken = await this.jwt.signAsync({ sub: userId, role }, { expiresIn: this.env.jwtAccessTtl });
    return { accessToken, refreshToken, expiresIn: this.env.jwtAccessTtl };
  }
}
