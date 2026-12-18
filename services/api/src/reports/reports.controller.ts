import { Controller, Get, Module, Param, ParseUUIDPipe } from '@nestjs/common';
import { AcademicModule } from '../academic/academic.controller';
import { Actor } from '../common/auth.types';
import { CurrentActor, Roles } from '../common/decorators';
import { ReportsService } from './reports.service';

@Controller('reports')
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  @Roles('ADMIN') @Get('overview')
  overview() { return this.reports.overview(); }

  @Roles('TEACHER') @Get('teacher/me')
  teacher(@CurrentActor() a: Actor) { return this.reports.teacherOverview(a); }

  @Roles('ADMIN', 'TEACHER') @Get('classrooms/:id')
  classroom(@CurrentActor() a: Actor, @Param('id', ParseUUIDPipe) id: string) { return this.reports.classroomReport(a, id); }

  @Roles('ADMIN', 'TEACHER', 'GUARDIAN', 'STUDENT') @Get('students/:id')
  student(@CurrentActor() a: Actor, @Param('id', ParseUUIDPipe) id: string) { return this.reports.studentSummary(a, id); }
}

@Module({ imports: [AcademicModule], controllers: [ReportsController], providers: [ReportsService] })
export class ReportsModule {}
