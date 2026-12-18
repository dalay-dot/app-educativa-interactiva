export interface Env {
  nodeEnv: 'development' | 'test' | 'production';
  port: number;
  databaseUrl: string;
  jwtAccessSecret: string;
  jwtAccessTtl: number;
  refreshTtlDays: number;
  corsOrigins: string[];
  trustProxy: number;
  requireContentReview: boolean;
}

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const nodeEnv = (source.NODE_ENV ?? 'development') as Env['nodeEnv'];
  const errors: string[] = [];
  const need = (key: string): string => {
    const value = source[key];
    if (!value) errors.push(`${key} es obligatoria`);
    return value ?? '';
  };

  const databaseUrl = need('DATABASE_URL');
  const jwtAccessSecret = need('JWT_ACCESS_SECRET');
  if (jwtAccessSecret && jwtAccessSecret.length < 32) {
    errors.push('JWT_ACCESS_SECRET debe tener al menos 32 caracteres');
  }
  if (nodeEnv === 'production' && /cambiar|changeme|secret/i.test(jwtAccessSecret)) {
    errors.push('JWT_ACCESS_SECRET parece un valor de ejemplo');
  }
  if (errors.length) {
    throw new Error(`Configuración inválida: ${errors.join('; ')}`);
  }

  return {
    nodeEnv,
    port: Number(source.PORT ?? 3000),
    databaseUrl,
    jwtAccessSecret,
    jwtAccessTtl: Number(source.JWT_ACCESS_TTL ?? 900),
    refreshTtlDays: Number(source.REFRESH_TTL_DAYS ?? 30),
    corsOrigins: (source.CORS_ORIGINS ?? '').split(',').map((s) => s.trim()).filter(Boolean),
    trustProxy: Number(source.TRUST_PROXY ?? 1),
    requireContentReview: source.CONTENT_REQUIRE_REVIEW === 'true',
  };
}

export const ENV = Symbol('ENV');
