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
  UploadedFile,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { IdParamDto } from '../../common/dto/id-param.dto.js';
import { PageQueryDto } from '../../common/dto/page-query.dto.js';
import { ImageUpload } from '../../common/uploads/image-upload.decorator.js';
import { ImagePipe, type UploadedImage } from '../../common/uploads/image.pipe.js';
import { JsonDataPipe } from '../../common/uploads/json-data.pipe.js';
import { ClinicsService } from './clinics.service.js';
import { type ClinicData, clinicSchema } from './dto/clinic.dto.js';

@ApiTags('admin clinics')
@ApiBearerAuth()
@Roles('ADMIN')
@Controller('admin/clinics')
export class AdminClinicsController {
  constructor(private readonly clinics: ClinicsService) {}

  @Get()
  list(@Query() query: PageQueryDto) {
    return this.clinics.list(query.page, query.pageSize);
  }

  @Post()
  @ImageUpload()
  create(
    @Body('data', new JsonDataPipe(clinicSchema)) data: ClinicData,
    @UploadedFile(new ImagePipe()) image?: UploadedImage,
  ) {
    return this.clinics.create(data, image);
  }

  @Put(':id')
  @ImageUpload()
  update(
    @Param() { id }: IdParamDto,
    @Body('data', new JsonDataPipe(clinicSchema)) data: ClinicData,
    @UploadedFile(new ImagePipe()) image?: UploadedImage,
  ) {
    return this.clinics.update(id, data, image);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@Param() { id }: IdParamDto): Promise<void> {
    return this.clinics.remove(id);
  }
}
