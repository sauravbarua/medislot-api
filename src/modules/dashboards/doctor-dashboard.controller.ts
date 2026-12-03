import { Controller, Get } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { AuthUser } from '../../common/auth/authenticated-request.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { DoctorDashboardService } from './doctor-dashboard.service.js';

@ApiTags('dashboards')
@ApiBearerAuth()
@Roles('DOCTOR')
@Controller('doctor/dashboard')
export class DoctorDashboardController {
  constructor(private readonly dashboard: DoctorDashboardService) {}

  @Get()
  get(@CurrentUser() user: AuthUser) {
    return this.dashboard.get(user.id);
  }
}
