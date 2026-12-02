import { Controller, Get, Param, Query } from '@nestjs/common';
import { DoctorIdParamDto } from './dto/doctor-id-param.dto.js';
import { GetSlotsQueryDto } from './dto/get-slots-query.dto.js';
import { SlotsService } from './slots.service.js';

// Public. Mark with @Public() when the global auth guard arrives in Phase 5.
@Controller('doctors')
export class DoctorSlotsController {
  constructor(private readonly slots: SlotsService) {}

  @Get(':id/slots')
  getSlots(
    @Param() params: DoctorIdParamDto,
    @Query() query: GetSlotsQueryDto,
  ): Promise<string[]> {
    return this.slots.getFreeSlots(params.id, query.from, query.to);
  }
}
