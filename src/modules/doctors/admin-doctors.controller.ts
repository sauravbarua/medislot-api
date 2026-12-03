import { Body, Controller, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { IdParamDto } from '../../common/dto/id-param.dto.js';
import { PageQueryDto } from '../../common/dto/page-query.dto.js';
import { DoctorManagementService } from './doctor-management.service.js';
import { CreateDoctorDto } from './dto/create-doctor.dto.js';

@ApiTags('admin doctors')
@ApiBearerAuth()
@Roles('ADMIN')
@Controller('admin/doctors')
export class AdminDoctorsController {
  constructor(private readonly doctors: DoctorManagementService) {}

  @Post()
  create(@Body() body: CreateDoctorDto) {
    return this.doctors.create(body);
  }

  @Get()
  list(@Query() query: PageQueryDto) {
    return this.doctors.list(query.page, query.pageSize);
  }

  @Post(':id/activate')
  @HttpCode(204)
  activate(@Param() { id }: IdParamDto): Promise<void> {
    return this.doctors.setActive(id, true);
  }

  @Post(':id/deactivate')
  @HttpCode(204)
  deactivate(@Param() { id }: IdParamDto): Promise<void> {
    return this.doctors.setActive(id, false);
  }
}
