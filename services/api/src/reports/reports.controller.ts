import { Controller, Get, Module, Param, ParseUUIDPipe } from '@nestjs/common';
import { Actor } from '../common/auth.types';
import { CurrentActor, Roles } from '../common/decorators';
import { ReportsService } from './reports.service';

@Controller('reports')
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  @Roles('ADMIN') @Get('overview')
  overview() { return this.reports.overview(); }

  @Roles('ADMIN', 'GUARDIAN', 'STUDENT') @Get('students/:id')
  student(@CurrentActor() a: Actor, @Param('id', ParseUUIDPipe) id: string) { return this.reports.studentSummary(a, id); }
}

@Module({ controllers: [ReportsController], providers: [ReportsService] })
export class ReportsModule {}
