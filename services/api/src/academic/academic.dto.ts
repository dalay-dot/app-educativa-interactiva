import { Type } from 'class-transformer';
import { ArrayMaxSize, ArrayMinSize, IsArray, IsBoolean, IsDateString, IsEnum, IsInt, IsOptional, IsString, IsUUID, Length, Matches, Max, Min } from 'class-validator';
import { EnrollmentStatus, LevelCode, Shift, TeacherRole, YearStatus } from '../generated/prisma/client';

const PARALLEL = /^[A-Z0-9]{1,4}$/;

export class CreateYearDto {
  @IsString() @Matches(/^\d{4}-\d{4}$/, { message: 'nombre: formato 2026-2027' }) name: string;
  @IsDateString() startsOn: string;
  @IsDateString() endsOn: string;
}
export class UpdateYearDto {
  @IsOptional() @IsDateString() startsOn?: string;
  @IsOptional() @IsDateString() endsOn?: string;
  @IsOptional() @IsEnum(YearStatus) status?: YearStatus;
}

export class CreateClassroomDto {
  @IsUUID() schoolYearId: string;
  @IsEnum(LevelCode) level: LevelCode;
  @IsString() @Matches(PARALLEL, { message: 'paralelo: 1-4 letras o números en mayúscula' }) parallel: string;
  @IsOptional() @IsEnum(Shift) shift?: Shift;
  @IsOptional() @IsInt() @Min(1) @Max(60) capacity?: number;
  @IsOptional() @IsString() @Length(1, 40) room?: string;
}
export class UpdateClassroomDto {
  @IsOptional() @IsEnum(Shift) shift?: Shift;
  @IsOptional() @IsInt() @Min(1) @Max(60) capacity?: number;
  @IsOptional() @IsString() @Length(1, 40) room?: string;
  @IsOptional() @IsBoolean() active?: boolean;
}
export class GenerateClassroomsDto {
  @IsArray() @ArrayMinSize(1) @IsEnum(LevelCode, { each: true }) levels: LevelCode[];
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(12) @Matches(PARALLEL, { each: true }) parallels: string[];
  @IsOptional() @IsEnum(Shift) shift?: Shift;
  @IsOptional() @IsInt() @Min(1) @Max(60) capacity?: number;
}
export class ClassroomQuery {
  @IsOptional() @IsUUID() schoolYearId?: string;
}

export class AssignTeacherDto {
  @IsUUID() teacherId: string;
  @IsUUID() classroomId: string;
  @IsEnum(TeacherRole) role: TeacherRole;
  @IsOptional() @IsString() @Matches(/^[A-Z]{3,24}$/) areaCode?: string;
}

export class EnrollDto {
  @IsUUID() studentId: string;
  @IsUUID() classroomId: string;
  @IsOptional() @IsString() @Length(1, 200) note?: string;
}
export class CloseEnrollmentDto {
  @IsEnum(EnrollmentStatus) status: EnrollmentStatus;
  @IsOptional() @IsString() @Length(1, 200) note?: string;
}

export class PromoteDto {
  @IsUUID() fromYearId: string;
  @IsUUID() toYearId: string;
  @IsOptional() @IsArray() @IsUUID('all', { each: true }) repeatStudentIds?: string[];
  @IsOptional() @IsBoolean() dryRun?: boolean;
}

export class SettingDto {
  @Type(() => Object) value: unknown;
}
