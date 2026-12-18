import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Put } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Actor } from '../common/auth.types';
import { CurrentActor, Roles } from '../common/decorators';
import { DailyLimitDto, SubmitAttemptDto } from './progress.dto';
import { ProgressService } from './progress.service';

@Controller('progress')
export class ProgressController {
  constructor(private readonly progress: ProgressService) {}

  @Roles('STUDENT') @Throttle({ default: { limit: 60, ttl: 60_000 } }) @Post('attempts')
  submit(@CurrentActor() a: Actor, @Body() dto: SubmitAttemptDto) { return this.progress.submit(a, dto); }

  @Roles('STUDENT') @Get('me')
  me(@CurrentActor() a: Actor) { return this.progress.me(a.id); }

  @Roles('GUARDIAN', 'ADMIN') @HttpCode(204) @Put('students/:id/daily-limit')
  async limit(@CurrentActor() a: Actor, @Param('id', ParseUUIDPipe) id: string, @Body() dto: DailyLimitDto) {
    await this.progress.setDailyLimit(a, id, dto.minutes ?? null);
  }
}
