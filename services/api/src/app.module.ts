import { Global, Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { LoggerModule } from 'nestjs-pino';
import { AuthModule } from './auth/auth.module';
import { CommonModule } from './common/common.module';
import { JwtAuthGuard, RolesGuard } from './common/guards';
import { ENV, loadEnv } from './config/env';
import { CurriculumModule } from './curriculum/curriculum.module';
import { HealthModule } from './health/health.controller';
import { InstitutionModule } from './institution/institution';
import { PrismaModule } from './prisma/prisma.module';
import { ProgressModule } from './progress/progress.module';
import { ReportsModule } from './reports/reports.controller';
import { UsersModule } from './users/users.module';

const env = loadEnv();

@Global()
@Module({ providers: [{ provide: ENV, useValue: env }], exports: [ENV] })
class ConfigModule {}

@Module({
  imports: [
    ConfigModule,
    LoggerModule.forRoot({
      pinoHttp: {
        level: env.nodeEnv === 'production' ? 'info' : 'debug',
        redact: ['req.headers.authorization', 'req.headers.cookie', 'req.body.password', 'req.body.refreshToken'],
        autoLogging: { ignore: (req) => (req.url ?? '').startsWith('/health') },
        serializers: { req: (r) => ({ id: r.id, method: r.method, url: r.url }) },
      },
    }),
    ThrottlerModule.forRoot({ throttlers: [{ ttl: 60_000, limit: 120 }], skipIf: () => env.nodeEnv === 'test' }),
    PrismaModule,
    CommonModule,
    AuthModule,
    UsersModule,
    InstitutionModule,
    CurriculumModule,
    ProgressModule,
    ReportsModule,
    HealthModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
})
export class AppModule {}
