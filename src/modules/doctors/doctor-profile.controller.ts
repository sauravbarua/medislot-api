import { Body, Controller, Patch } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { AuthUser } from '../../common/auth/authenticated-request.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { UsersService } from '../users/users.service.js';
import { DoctorManagementService } from './doctor-management.service.js';
import { UpdateDoctorProfileDto } from './dto/update-doctor-profile.dto.js';

@ApiTags('doctor profile')
@ApiBearerAuth()
@Roles('DOCTOR')
@Controller('doctor/profile')
export class DoctorProfileController {
  constructor(
    private readonly doctors: DoctorManagementService,
    private readonly users: UsersService,
  ) {}

  @Patch()
  async update(@CurrentUser() user: AuthUser, @Body() body: UpdateDoctorProfileDto) {
    await this.doctors.updateOwnProfile(user.id, body);
    return this.users.getProfile(user.id);
  }
}
