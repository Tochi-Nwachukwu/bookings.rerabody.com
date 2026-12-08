import { Controller, Get, Param } from '@nestjs/common';
import { ServicesService } from './services.service';

@Controller('services')
export class ServicesController {
  constructor(private readonly services: ServicesService) {}

  @Get()
  list() {
    return this.services.listActive();
  }

  @Get(':id')
  get(@Param('id') id: string) {
    return this.services.getPublic(id);
  }
}
