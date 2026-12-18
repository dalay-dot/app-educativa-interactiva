import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { Actor } from '../common/auth.types';
import { CurrentActor, Roles } from '../common/decorators';
import { CreateUserDto, LinkDto, ListUsersDto, UpdateUserDto } from './users.dto';
import { UsersService } from './users.service';

@Controller()
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Roles('ADMIN') @Post('users')
  create(@CurrentActor() a: Actor, @Body() dto: CreateUserDto) { return this.users.create(a, dto); }

  @Roles('ADMIN') @Get('users')
  list(@Query() q: ListUsersDto) { return this.users.list(q); }

  @Roles('ADMIN') @Patch('users/:id')
  update(@CurrentActor() a: Actor, @Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateUserDto) { return this.users.update(a, id, dto); }

  @Roles('ADMIN') @Post('users/:id/reset-password')
  reset(@CurrentActor() a: Actor, @Param('id', ParseUUIDPipe) id: string) { return this.users.resetPassword(a, id); }

  @Roles('ADMIN') @HttpCode(204) @Post('guardian-links')
  async link(@CurrentActor() a: Actor, @Body() dto: LinkDto) { await this.users.link(a, dto.guardianId, dto.studentId); }

  @Roles('GUARDIAN') @Get('guardians/me/students')
  children(@CurrentActor() a: Actor) { return this.users.childrenOf(a.id); }
}
