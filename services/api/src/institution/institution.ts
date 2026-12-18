import { Body, Controller, Get, Module, Post } from '@nestjs/common';
import { IsEnum, IsString, Matches } from 'class-validator';
import { LevelCode } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { Roles } from '../common/decorators';

export class CreateClassroomDto {
  @IsEnum(LevelCode) level: LevelCode;
  @IsString() @Matches(/^[A-Z]{1,2}$/) parallel: string;
  @IsString() @Matches(/^\d{4}-\d{4}$/) schoolYear: string;
}

@Controller('classrooms')
export class InstitutionController {
  constructor(private readonly prisma: PrismaService) {}

  @Roles('ADMIN') @Post()
  create(@Body() dto: CreateClassroomDto) { return this.prisma.classroom.create({ data: dto }); }

  @Roles('ADMIN') @Get()
  list() {
    return this.prisma.classroom.findMany({ orderBy: [{ level: 'asc' }, { parallel: 'asc' }], include: { _count: { select: { students: true } } } });
  }
}

@Module({ controllers: [InstitutionController] })
export class InstitutionModule {}
