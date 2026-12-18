import { IsString, Length, MaxLength, MinLength } from 'class-validator';

export class LoginDto {
  @IsString() @Length(2, 40) username: string;
  @IsString() @MinLength(4) @MaxLength(128) password: string;
}

export class RefreshDto {
  @IsString() @Length(20, 200) refreshToken: string;
}

export class ChangePasswordDto {
  @IsString() @MaxLength(128) current: string;
  @IsString() @MinLength(8) @MaxLength(128) next: string;
}
