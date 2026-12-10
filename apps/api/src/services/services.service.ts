import { Injectable, NotFoundException } from '@nestjs/common';
import { BookingMode, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

const publicFields = {
  id: true,
  name: true,
  description: true,
  durationMin: true,
  priceCents: true,
  category: true,
  bookingMode: true,
  photoVersion: true,
} as const;

type PublicRow = Prisma.ServiceGetPayload<{ select: typeof publicFields }>;

/** Path of a service photo on this API, versioned so browsers can cache it forever. */
export function photoPath(s: { id: string; photoVersion: number | null }) {
  return s.photoVersion === null
    ? null
    : `/services/${s.id}/photo?v=${s.photoVersion}`;
}

function toPublic({ photoVersion, ...s }: PublicRow) {
  return { ...s, photoPath: photoPath({ id: s.id, photoVersion }) };
}

/** Add-ons that may be added to a booking of `serviceId`. */
export function addOnsFor(serviceId: string): Prisma.AddOnWhereInput {
  return {
    active: true,
    OR: [{ allServices: true }, { services: { some: { id: serviceId } } }],
  };
}

const addOnPublicFields = {
  id: true,
  name: true,
  description: true,
  priceCents: true,
  maxQuantity: true,
  needsAddress: true,
} as const;

@Injectable()
export class ServicesService {
  constructor(private readonly prisma: PrismaService) {}

  async listActive() {
    const rows = await this.prisma.service.findMany({
      where: { active: true },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      select: publicFields,
    });
    return rows.map(toPublic);
  }

  async getActive(id: string, mode?: BookingMode) {
    const service = await this.prisma.service.findFirst({
      where: { id, active: true, ...(mode ? { bookingMode: mode } : {}) },
    });
    if (!service) throw new NotFoundException('Service not found');
    return service;
  }

  /** Public service, plus the add-ons offered with it when it's booked online. */
  async getPublic(id: string) {
    const service = await this.prisma.service.findFirst({
      where: { id, active: true },
      select: publicFields,
    });
    if (!service) throw new NotFoundException('Service not found');
    const addOns =
      service.bookingMode === BookingMode.BOOK
        ? await this.availableAddOns(id)
        : [];
    return { ...toPublic(service), addOns };
  }

  availableAddOns(serviceId: string) {
    return this.prisma.addOn.findMany({
      where: addOnsFor(serviceId),
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      select: addOnPublicFields,
    });
  }

  /** The photo of an active service, or 404. */
  async photo(id: string) {
    const photo = await this.prisma.servicePhoto.findFirst({
      where: { serviceId: id, service: { active: true } },
    });
    if (!photo) throw new NotFoundException('Photo not found');
    return photo;
  }
}
