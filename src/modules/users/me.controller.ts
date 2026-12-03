import { Body, Controller, Get, Patch, UploadedFile } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { AuthUser } from '../../common/auth/authenticated-request.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { ImageUpload } from '../../common/uploads/image-upload.decorator.js';
import { ImagePipe, type UploadedImage } from '../../common/uploads/image.pipe.js';
import { JsonDataPipe } from '../../common/uploads/json-data.pipe.js';
import { type ProfileChanges, updateProfileSchema } from './dto/update-profile.dto.js';
import { UsersService } from './users.service.js';

@ApiTags('users')
@ApiBearerAuth()
@Controller('me')
export class MeController {
  constructor(private readonly users: UsersService) {}

  @Get()
  getProfile(@CurrentUser() user: AuthUser) {
    return this.users.getProfile(user.id);
  }

  @Patch()
  @ImageUpload()
  update(
    @CurrentUser() user: AuthUser,
    @Body('data', new JsonDataPipe(updateProfileSchema)) changes: ProfileChanges,
    @UploadedFile(new ImagePipe()) image?: UploadedImage,
  ) {
    return this.users.updateProfile(user.id, changes, image);
  }
}
