import { Body, Controller, Delete, Get, HttpCode, Module, Param, ParseUUIDPipe, Patch, Post, Put, Query } from '@nestjs/common';
import { Actor } from '../common/auth.types';
import { CurrentActor, Roles } from '../common/decorators';
import { AcademicService } from './academic.service';
import {
  AssignTeacherDto, ClassroomQuery, CloseEnrollmentDto, CreateClassroomDto, CreateYearDto, EnrollDto,
  GenerateClassroomsDto, PromoteDto, SettingDto, UpdateClassroomDto, UpdateYearDto,
} from './academic.dto';

const uuid = () => new ParseUUIDPipe();

@Controller()
export class AcademicController {
  constructor(private readonly academic: AcademicService) {}

  @Get('settings') settings() { return this.academic.settings(); }
  @Roles('ADMIN') @Put('settings/:key')
  putSetting(@CurrentActor() a: Actor, @Param('key') key: string, @Body() dto: SettingDto) { return this.academic.putSetting(a, key, dto.value); }

  @Roles('ADMIN') @Get('school-years') years() { return this.academic.years(); }
  @Roles('ADMIN') @Post('school-years') createYear(@CurrentActor() a: Actor, @Body() dto: CreateYearDto) { return this.academic.createYear(a, dto); }
  @Roles('ADMIN') @Patch('school-years/:id')
  updateYear(@CurrentActor() a: Actor, @Param('id', uuid()) id: string, @Body() dto: UpdateYearDto) { return this.academic.updateYear(a, id, dto); }
  @Roles('ADMIN') @HttpCode(204) @Post('school-years/:id/make-current')
  async current(@CurrentActor() a: Actor, @Param('id', uuid()) id: string) { await this.academic.setCurrentYear(a, id); }
  @Roles('ADMIN') @Post('school-years/:id/classrooms/generate')
  generate(@CurrentActor() a: Actor, @Param('id', uuid()) id: string, @Body() dto: GenerateClassroomsDto) { return this.academic.generateClassrooms(a, id, dto); }
  @Roles('ADMIN') @Post('school-years/promote') promote(@CurrentActor() a: Actor, @Body() dto: PromoteDto) { return this.academic.promote(a, dto); }

  @Roles('ADMIN') @Get('classrooms') classrooms(@Query() q: ClassroomQuery) { return this.academic.classrooms(q.schoolYearId); }
  @Roles('ADMIN') @Post('classrooms') createClassroom(@CurrentActor() a: Actor, @Body() dto: CreateClassroomDto) { return this.academic.createClassroom(a, dto); }
  @Roles('ADMIN') @Patch('classrooms/:id') updateClassroom(@Param('id', uuid()) id: string, @Body() dto: UpdateClassroomDto) { return this.academic.updateClassroom(id, dto); }
  @Roles('ADMIN') @Get('classrooms/:id/roster') roster(@Param('id', uuid()) id: string) { return this.academic.roster(id); }

  @Roles('ADMIN') @Post('teacher-assignments') assign(@CurrentActor() a: Actor, @Body() dto: AssignTeacherDto) { return this.academic.assignTeacher(a, dto); }
  @Roles('ADMIN') @HttpCode(204) @Delete('teacher-assignments/:id')
  async unassign(@CurrentActor() a: Actor, @Param('id', uuid()) id: string) { await this.academic.unassignTeacher(a, id); }
  @Roles('TEACHER') @Get('teachers/me/classrooms') mine(@CurrentActor() a: Actor) { return this.academic.teacherClassrooms(a.id); }

  @Roles('ADMIN') @Post('enrollments') enroll(@CurrentActor() a: Actor, @Body() dto: EnrollDto) { return this.academic.enroll(a, dto); }
  @Roles('ADMIN') @Patch('enrollments/:id/close')
  close(@CurrentActor() a: Actor, @Param('id', uuid()) id: string, @Body() dto: CloseEnrollmentDto) { return this.academic.closeEnrollment(a, id, dto); }
}

@Module({ controllers: [AcademicController], providers: [AcademicService], exports: [AcademicService] })
export class AcademicModule {}
