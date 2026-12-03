import { Body, Controller, HttpCode, Ip, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Public } from '../../common/decorators/public.decorator.js';
import { AssistantService } from './assistant.service.js';
import { AssistantSearchDto } from './dto/assistant-search.dto.js';

@ApiTags('assistant')
@Public()
@Controller('assistant')
export class AssistantController {
  constructor(private readonly assistant: AssistantService) {}

  @Post('search')
  @HttpCode(200)
  search(@Body() body: AssistantSearchDto, @Ip() ip: string) {
    return this.assistant.search(body.message, body.filters ?? {}, ip);
  }
}
