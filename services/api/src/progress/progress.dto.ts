import { IsInt, IsOptional, IsString, IsUUID, Max, Min } from 'class-validator';

export class SubmitAttemptDto {
  @IsString() lessonId: string;
  @IsInt() @Min(0) @Max(100) correct: number;
  @IsInt() @Min(1) @Max(100) total: number;
  @IsInt() @Min(0) @Max(7200) durationSec: number;
  /** UUID generado en el dispositivo: hace idempotente el reenvío tras trabajar sin conexión. */
  @IsOptional() @IsUUID() clientId?: string;
}

export class DailyLimitDto {
  @IsOptional() @IsInt() @Min(5) @Max(240) minutes: number | null;
}
