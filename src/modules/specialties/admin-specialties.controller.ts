import {
  Body,
  Controller,
  Delete,
  HttpCode,
  Param,
  Post,
  Put,
  UploadedFile,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { IdParamDto } from '../../common/dto/id-param.dto.js';
import { ImageUpload } from '../../common/uploads/image-upload.decorator.js';
import { ImagePipe, type UploadedImage } from '../../common/uploads/image.pipe.js';
import { JsonDataPipe } from '../../common/uploads/json-data.pipe.js';
import { type SpecialtyData, specialtySchema } from './dto/specialty.dto.js';
import { SpecialtiesService } from './specialties.service.js';

@ApiTags('admin specialties')
@ApiBearerAuth()
@Roles('ADMIN')
@Controller('admin/specialties')
export class AdminSpecialtiesController {
  constructor(private readonly specialties: SpecialtiesService) {}

  @Post()
  @ImageUpload()
  create(
    @Body('data', new JsonDataPipe(specialtySchema)) data: SpecialtyData,
    @UploadedFile(new ImagePipe()) image?: UploadedImage,
  ) {
    return this.specialties.create(data, image);
  }

  @Put(':id')
  @ImageUpload()
  update(
    @Param() { id }: IdParamDto,
    @Body('data', new JsonDataPipe(specialtySchema)) data: SpecialtyData,
    @UploadedFile(new ImagePipe()) image?: UploadedImage,
  ) {
    return this.specialties.update(id, data, image);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@Param() { id }: IdParamDto): Promise<void> {
    return this.specialties.remove(id);
  }
}
