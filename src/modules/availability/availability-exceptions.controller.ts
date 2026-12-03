import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { AuthUser } from '../../common/auth/authenticated-request.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { toExceptionResponse } from './availability-response.js';
import { AvailabilityService } from './availability.service.js';
import { AvailabilityExceptionDto } from './dto/availability-exception.dto.js';
import { AvailabilityIdParamDto } from './dto/availability-id-param.dto.js';
import { ListExceptionsQueryDto } from './dto/list-exceptions-query.dto.js';

@ApiTags('doctor availability')
@ApiBearerAuth()
@Roles('DOCTOR')
@Controller('doctor/availability/exceptions')
export class AvailabilityExceptionsController {
  constructor(private readonly availability: AvailabilityService) {}

  @Get()
  async list(@CurrentUser() user: AuthUser, @Query() query: ListExceptionsQueryDto) {
    const doctorId = await this.availability.findProfileId(user.id);
    const items = await this.availability.listExceptions(doctorId, query.from, query.to);
    return items.map(toExceptionResponse).sort((a, b) => a.date.localeCompare(b.date));
  }

  @Post()
  async create(@CurrentUser() user: AuthUser, @Body() body: AvailabilityExceptionDto) {
    const doctorId = await this.availability.findProfileId(user.id);
    return toExceptionResponse(await this.availability.addException(doctorId, body));
  }

  @Put(':id')
  async update(
    @CurrentUser() user: AuthUser,
    @Param() { id }: AvailabilityIdParamDto,
    @Body() body: AvailabilityExceptionDto,
  ) {
    const doctorId = await this.availability.findProfileId(user.id);
    return toExceptionResponse(
      await this.availability.updateException(doctorId, id, body),
    );
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(
    @CurrentUser() user: AuthUser,
    @Param() { id }: AvailabilityIdParamDto,
  ): Promise<void> {
    const doctorId = await this.availability.findProfileId(user.id);
    await this.availability.removeException(doctorId, id);
  }
}
