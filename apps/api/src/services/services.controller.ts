import { Controller, Get, Param, Query, Res } from '@nestjs/common';
import type { Response } from 'express';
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

  @Get(':id/photo')
  async photo(
    @Param('id') id: string,
    @Query('v') version: string | undefined,
    @Res() res: Response,
  ) {
    const photo = await this.services.photo(id);
    res.setHeader('Content-Type', photo.contentType);
    // Versioned URLs never change content; unversioned ones revalidate.
    res.setHeader(
      'Cache-Control',
      version ? 'public, max-age=31536000, immutable' : 'public, max-age=300',
    );
    // Images are loaded cross-origin by the booking site.
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    res.send(Buffer.from(photo.data));
  }
}
