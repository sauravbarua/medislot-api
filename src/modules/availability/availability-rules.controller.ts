import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Put,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { AuthUser } from '../../common/auth/authenticated-request.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { toRuleResponse } from './availability-response.js';
import { AvailabilityService } from './availability.service.js';
import { AvailabilityIdParamDto } from './dto/availability-id-param.dto.js';
import { AvailabilityRuleDto } from './dto/availability-rule.dto.js';

@ApiTags('doctor availability')
@ApiBearerAuth()
@Roles('DOCTOR')
@Controller('doctor/availability/rules')
export class AvailabilityRulesController {
  constructor(private readonly availability: AvailabilityService) {}

  @Get()
  async list(@CurrentUser() user: AuthUser) {
    const doctorId = await this.availability.findProfileId(user.id);
    const rules = await this.availability.listRules(doctorId);
    return rules
      .map(toRuleResponse)
      .sort((a, b) => a.weekday - b.weekday || a.startTime.localeCompare(b.startTime));
  }

  @Post()
  async create(@CurrentUser() user: AuthUser, @Body() body: AvailabilityRuleDto) {
    const doctorId = await this.availability.findProfileId(user.id);
    return toRuleResponse(await this.availability.addRule(doctorId, body));
  }

  @Put(':id')
  async update(
    @CurrentUser() user: AuthUser,
    @Param() { id }: AvailabilityIdParamDto,
    @Body() body: AvailabilityRuleDto,
  ) {
    const doctorId = await this.availability.findProfileId(user.id);
    return toRuleResponse(await this.availability.updateRule(doctorId, id, body));
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(
    @CurrentUser() user: AuthUser,
    @Param() { id }: AvailabilityIdParamDto,
  ): Promise<void> {
    const doctorId = await this.availability.findProfileId(user.id);
    await this.availability.removeRule(doctorId, id);
  }
}
