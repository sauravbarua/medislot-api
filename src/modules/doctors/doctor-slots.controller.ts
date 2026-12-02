import { Public } from '../../common/decorators/public.decorator.js';
import { Controller, Get, Param, Query } from '@nestjs/common';
import { DoctorIdParamDto } from './dto/doctor-id-param.dto.js';
import { GetSlotsQueryDto } from './dto/get-slots-query.dto.js';
import { SlotsService } from './slots.service.js';

@Public()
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
