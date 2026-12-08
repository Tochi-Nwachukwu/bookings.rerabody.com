import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

const publicFields = {
  id: true,
  name: true,
  description: true,
  durationMin: true,
  priceCents: true,
} as const;

@Injectable()
export class ServicesService {
  constructor(private readonly prisma: PrismaService) {}

  listActive() {
    return this.prisma.service.findMany({
      where: { active: true },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      select: publicFields,
    });
  }

  async getActive(id: string) {
    const service = await this.prisma.service.findFirst({
      where: { id, active: true },
    });
    if (!service) throw new NotFoundException('Service not found');
    return service;
  }

  async getPublic(id: string) {
    const service = await this.prisma.service.findFirst({
      where: { id, active: true },
      select: publicFields,
    });
    if (!service) throw new NotFoundException('Service not found');
    return service;
  }
}
