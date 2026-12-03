import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { AuthUser } from '../../common/auth/authenticated-request.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { PageQueryDto } from '../../common/dto/page-query.dto.js';
import { DoctorAppointmentsService } from './doctor-appointments.service.js';

@ApiTags('doctor appointments')
@ApiBearerAuth()
@Roles('DOCTOR')
@Controller('doctor/appointments')
export class DoctorAppointmentsController {
  constructor(private readonly appointments: DoctorAppointmentsService) {}

  @Get()
  list(@CurrentUser() user: AuthUser, @Query() query: PageQueryDto) {
    return this.appointments.list(user.id, query.page, query.pageSize);
  }
}
