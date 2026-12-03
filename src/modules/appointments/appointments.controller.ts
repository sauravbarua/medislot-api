import { Body, Controller, Get, HttpCode, Param, Post, Query, Res } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Response } from 'express';
import type { AuthUser } from '../../common/auth/authenticated-request.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { AppointmentsService } from './appointments.service.js';
import { AppointmentIdParamDto } from './dto/appointment-id-param.dto.js';
import { CreateAppointmentDto } from './dto/create-appointment.dto.js';
import { ListAppointmentsQueryDto } from './dto/list-appointments-query.dto.js';

@ApiTags('appointments')
@ApiBearerAuth()
@Roles('PATIENT')
@Controller('appointments')
export class AppointmentsController {
  constructor(private readonly appointments: AppointmentsService) {}

  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @Post()
  async book(
    @CurrentUser() user: AuthUser,
    @Body() body: CreateAppointmentDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    const { appointment, created } = await this.appointments.book(
      user.id,
      body.doctorId,
      new Date(body.startsAt),
      body.patientNote,
    );
    response.status(created ? 201 : 200);
    return appointment;
  }

  @HttpCode(200)
  @Post(':id/cancel')
  cancel(@CurrentUser() user: AuthUser, @Param() { id }: AppointmentIdParamDto) {
    return this.appointments.cancel(user.id, id);
  }

  @Get()
  list(@CurrentUser() user: AuthUser, @Query() query: ListAppointmentsQueryDto) {
    return this.appointments.list(user.id, query.page, query.pageSize);
  }

  @Get(':id')
  get(@CurrentUser() user: AuthUser, @Param() { id }: AppointmentIdParamDto) {
    return this.appointments.get(user.id, id);
  }
}
