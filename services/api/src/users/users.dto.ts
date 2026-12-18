import { Type } from 'class-transformer';
import { IsBoolean, IsDateString, IsEmail, IsEnum, IsInt, IsOptional, IsString, IsUUID, Length, Matches, Max, Min, MinLength } from 'class-validator';
import { Role } from '../generated/prisma/client';

export class CreateUserDto {
  @IsEnum(Role) role: Role;
  @IsString() @Matches(/^[a-z0-9._-]{3,40}$/, { message: 'usuario: 3-40 caracteres en minúscula, números, . _ -' }) username: string;
  @IsString() @Length(2, 80) displayName: string;
  @IsOptional() @IsString() @MinLength(8) password?: string;
  @IsOptional() @IsUUID() classroomId?: string;
  @IsOptional() @IsString() @Length(2, 24) avatar?: string;
  @IsOptional() @IsString() @Matches(/^[0-9A-Za-z-]{5,20}$/) documentId?: string;
  @IsOptional() @IsEmail() email?: string;
  @IsOptional() @IsString() @Matches(/^[0-9+ ]{7,20}$/) phone?: string;
  @IsOptional() @IsDateString() birthDate?: string;
  @IsOptional() @IsBoolean() isDemo?: boolean;
}

export class UpdateUserDto {
  @IsOptional() @IsString() @Length(2, 80) displayName?: string;
  @IsOptional() @IsBoolean() active?: boolean;
  @IsOptional() @IsString() @Length(2, 24) avatar?: string;
  @IsOptional() @IsEmail() email?: string;
  @IsOptional() @IsString() @Matches(/^[0-9+ ]{7,20}$/) phone?: string;
}

export class ListUsersDto {
  @IsOptional() @IsString() @Length(1, 40) q?: string;
  @IsOptional() @IsUUID() classroomId?: string;
  @IsOptional() @IsEnum(Role) role?: Role;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) page?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) pageSize?: number;
}

export class LinkDto {
  @IsUUID() guardianId: string;
  @IsUUID() studentId: string;
}
