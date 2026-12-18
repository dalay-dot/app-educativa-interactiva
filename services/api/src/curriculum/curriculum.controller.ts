import { Body, Controller, Get, Param, Patch, Query } from '@nestjs/common';
import { IsEnum, IsOptional, IsString, IsUUID } from 'class-validator';
import { ReviewStatus } from '../generated/prisma/client';
import { Actor } from '../common/auth.types';
import { CurrentActor, Roles } from '../common/decorators';
import { CurriculumService } from './curriculum.service';

class MapQuery {
  @IsOptional() @IsUUID() studentId?: string;
  @IsOptional() @IsString() level?: string;
}
class ReviewDto {
  @IsEnum(ReviewStatus) review: ReviewStatus;
}

@Controller('curriculum')
export class CurriculumController {
  constructor(private readonly curriculum: CurriculumService) {}

  @Get('levels') levels() { return this.curriculum.levels(); }

  @Get('map') map(@CurrentActor() a: Actor, @Query() q: MapQuery) { return this.curriculum.map(a, q.studentId, q.level); }

  @Get('lessons/:id') lesson(@CurrentActor() a: Actor, @Param('id') id: string) { return this.curriculum.lesson(a, id); }

  @Roles('ADMIN') @Patch('lessons/:id/review')
  review(@Param('id') id: string, @Body() dto: ReviewDto) { return this.curriculum.setReview(id, dto.review); }
}
