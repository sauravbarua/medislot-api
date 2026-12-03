import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Public } from '../../common/decorators/public.decorator.js';
import { IdParamDto } from '../../common/dto/id-param.dto.js';
import { SearchDoctorsQueryDto } from './dto/search-doctors-query.dto.js';
import { PublicDoctorsService } from './public-doctors.service.js';

@ApiTags('doctors')
@Public()
@Controller('doctors')
export class PublicDoctorsController {
  constructor(private readonly doctors: PublicDoctorsService) {}

  @Get()
  search(@Query() query: SearchDoctorsQueryDto) {
    return this.doctors.search(query);
  }

  @Get(':id')
  get(@Param() { id }: IdParamDto) {
    return this.doctors.get(id);
  }
}
