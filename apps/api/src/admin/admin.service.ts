import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { BookingStatus, Prisma, RequestStatus } from '@prisma/client';
import { isRealDate } from '../availability/availability.service';
import { localToUtc } from '../availability/timezone';
import { bookingInclude } from '../bookings/booking-events';
import { cancelPolicy, LifecycleService } from '../bookings/lifecycle.service';
import { PrismaService } from '../prisma/prisma.service';
import { SettingsService } from '../settings/settings.service';
import {
  AddOnDto,
  BlockedTimeDto,
  HoursWindowDto,
  ServiceDto,
  SettingsDto,
} from './admin.dto';
import { processPhoto } from './photo';

const serviceData = (dto: ServiceDto) => ({
  ...dto,
  description: dto.description || null,
  category: dto.category?.trim() || null,
});

const addOnInclude = { services: { select: { id: true, name: true } } };

const DAY = 24 * 60 * 60_000;

function nextDate(date: string): string {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d) + DAY).toISOString().slice(0, 10);
}

/** Validates weekly hours: each window opens before it closes, and none overlap. */
export function checkHours(windows: HoursWindowDto[]): void {
  for (const w of windows) {
    if (w.openTime >= w.closeTime) {
      throw new BadRequestException(`Opening time must be before closing time`);
    }
  }
  for (let day = 0; day < 7; day++) {
    const list = windows
      .filter((w) => w.weekday === day)
      .sort((a, b) => a.openTime.localeCompare(b.openTime));
    for (let i = 1; i < list.length; i++) {
      if (list[i].openTime < list[i - 1].closeTime) {
        throw new BadRequestException('Opening hours on the same day overlap');
      }
    }
  }
}

/** Converts time off entered in salon time into a UTC range. */
export function blockedRange(
  dto: BlockedTimeDto,
  tz: string,
): { start: Date; end: Date } {
  const endDate = dto.endDate ?? dto.date;
  if (!isRealDate(dto.date) || !isRealDate(endDate)) {
    throw new BadRequestException('Enter a real date');
  }
  if (endDate < dto.date)
    throw new BadRequestException('End date is before start date');
  const start = localToUtc(dto.date, dto.startTime ?? '00:00', tz);
  const end = dto.endTime
    ? localToUtc(endDate, dto.endTime, tz)
    : localToUtc(nextDate(endDate), '00:00', tz);
  if (end <= start)
    throw new BadRequestException('Time off must end after it starts');
  return { start, end };
}

@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly settings: SettingsService,
    private readonly lifecycle: LifecycleService,
  ) {}

  // ---- Bookings ----

  async listBookings(
    view: 'upcoming' | 'past' | 'cancelled' | 'all' = 'upcoming',
  ) {
    const now = new Date();
    const where: Prisma.BookingWhereInput =
      view === 'upcoming'
        ? { status: BookingStatus.CONFIRMED, end: { gte: now } }
        : view === 'past'
          ? {
              status: {
                in: [BookingStatus.CONFIRMED, BookingStatus.COMPLETED],
              },
              end: { lt: now },
            }
          : view === 'cancelled'
            ? { status: BookingStatus.CANCELLED }
            : {};
    return this.prisma.booking.findMany({
      where,
      include: bookingInclude,
      orderBy: { start: view === 'upcoming' ? 'asc' : 'desc' },
      take: 300,
    });
  }

  /**
   * One month for the calendar view: paid and completed bookings plus time
   * off, for the studio-local month (with a day of padding for the grid edges).
   */
  async calendar(month: string) {
    const { timezone } = await this.settings.get();
    const [y, m] = month.split('-').map(Number);
    const first = `${month}-01`;
    const next = new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 10);
    const from = localToUtc(first, '00:00', timezone);
    const to = localToUtc(next, '00:00', timezone);
    const [bookings, blocked] = await Promise.all([
      this.prisma.booking.findMany({
        where: {
          status: { in: [BookingStatus.CONFIRMED, BookingStatus.COMPLETED] },
          start: { gte: from, lt: to },
        },
        include: bookingInclude,
        orderBy: { start: 'asc' },
      }),
      this.prisma.blockedTime.findMany({
        where: { start: { lt: to }, end: { gt: from } },
        orderBy: { start: 'asc' },
      }),
    ]);
    return { month, timezone, bookings, blocked };
  }

  async getBooking(id: string) {
    const [b, s] = await Promise.all([
      this.prisma.booking.findUnique({
        where: { id },
        include: bookingInclude,
      }),
      this.settings.get(),
    ]);
    if (!b) throw new NotFoundException('Booking not found');
    return { ...b, ...cancelPolicy(b, new Date(), s.refundCutoffHours) };
  }

  async cancelBooking(id: string, refund: boolean) {
    await this.lifecycle.cancel(id, { by: 'salon', refund });
    return this.getBooking(id);
  }

  async completeBooking(id: string) {
    await this.lifecycle.markCompleted(id);
    return this.getBooking(id);
  }

  // ---- Services ----

  listServices() {
    return this.prisma.service.findMany({
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    });
  }

  async getService(id: string) {
    const s = await this.prisma.service.findUnique({ where: { id } });
    if (!s) throw new NotFoundException('Service not found');
    return s;
  }

  createService(dto: ServiceDto) {
    return this.prisma.service.create({ data: serviceData(dto) });
  }

  async updateService(id: string, dto: ServiceDto) {
    await this.getService(id);
    return this.prisma.service.update({
      where: { id },
      data: serviceData(dto),
    });
  }

  async setServicePhoto(id: string, upload: Buffer) {
    const service = await this.getService(id);
    const photo = await processPhoto(upload);
    await this.prisma.$transaction([
      this.prisma.servicePhoto.upsert({
        where: { serviceId: id },
        create: { serviceId: id, ...photo },
        update: photo,
      }),
      this.prisma.service.update({
        where: { id },
        data: { photoVersion: (service.photoVersion ?? 0) + 1 },
      }),
    ]);
    return this.getService(id);
  }

  async removeServicePhoto(id: string) {
    await this.getService(id);
    await this.prisma.$transaction([
      this.prisma.servicePhoto.deleteMany({ where: { serviceId: id } }),
      this.prisma.service.update({
        where: { id },
        data: { photoVersion: null },
      }),
    ]);
    return this.getService(id);
  }

  // ---- Add-ons ----

  listAddOns() {
    return this.prisma.addOn.findMany({
      include: addOnInclude,
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    });
  }

  async getAddOn(id: string) {
    const a = await this.prisma.addOn.findUnique({
      where: { id },
      include: addOnInclude,
    });
    if (!a) throw new NotFoundException('Add-on not found');
    return a;
  }

  private addOnData({ serviceIds, ...dto }: AddOnDto) {
    return {
      ...dto,
      description: dto.description?.trim() || null,
      services: {
        set: dto.allServices ? [] : serviceIds.map((id) => ({ id })),
      },
    };
  }

  async createAddOn(dto: AddOnDto) {
    const { services, ...data } = this.addOnData(dto);
    return this.prisma.addOn.create({
      data: { ...data, services: { connect: services.set } },
      include: addOnInclude,
    });
  }

  async updateAddOn(id: string, dto: AddOnDto) {
    await this.getAddOn(id);
    return this.prisma.addOn.update({
      where: { id },
      data: this.addOnData(dto),
      include: addOnInclude,
    });
  }

  // ---- Consultation requests ----

  listRequests(view: 'open' | 'all' = 'open') {
    return this.prisma.consultationRequest.findMany({
      where:
        view === 'open'
          ? { status: { in: [RequestStatus.NEW, RequestStatus.CONTACTED] } }
          : {},
      orderBy: { createdAt: 'desc' },
      take: 300,
    });
  }

  async getRequest(id: string) {
    const r = await this.prisma.consultationRequest.findUnique({
      where: { id },
    });
    if (!r) throw new NotFoundException('Request not found');
    return r;
  }

  async setRequestStatus(id: string, status: RequestStatus) {
    await this.getRequest(id);
    return this.prisma.consultationRequest.update({
      where: { id },
      data: { status },
    });
  }

  // ---- Hours and time off ----

  listHours() {
    return this.prisma.businessHours.findMany({
      orderBy: [{ weekday: 'asc' }, { openTime: 'asc' }],
    });
  }

  async replaceHours(windows: HoursWindowDto[]) {
    checkHours(windows);
    await this.prisma.$transaction([
      this.prisma.businessHours.deleteMany(),
      this.prisma.businessHours.createMany({ data: windows }),
    ]);
    return this.listHours();
  }

  listBlockedTimes() {
    return this.prisma.blockedTime.findMany({
      where: { end: { gt: new Date() } },
      orderBy: { start: 'asc' },
    });
  }

  /** Adds time off and lists paid bookings inside it, which the owner must handle. */
  async addBlockedTime(dto: BlockedTimeDto) {
    const { timezone } = await this.settings.get();
    const range = blockedRange(dto, timezone);
    const blocked = await this.prisma.blockedTime.create({
      data: { ...range, reason: dto.reason?.trim() || null },
    });
    const conflicts = await this.prisma.booking.findMany({
      where: {
        status: BookingStatus.CONFIRMED,
        start: { lt: range.end },
        end: { gt: range.start },
      },
      include: bookingInclude,
      orderBy: { start: 'asc' },
    });
    return { blocked, conflicts };
  }

  async removeBlockedTime(id: string) {
    const { count } = await this.prisma.blockedTime.deleteMany({
      where: { id },
    });
    if (!count) throw new NotFoundException('Time off not found');
    return { removed: true };
  }

  // ---- Settings ----

  getSettings() {
    return this.settings.get();
  }

  updateSettings(dto: SettingsDto) {
    if (dto.offHoursStart >= dto.offHoursEnd) {
      throw new BadRequestException(
        'Standard hours must start before they end',
      );
    }
    return this.prisma.settings.upsert({
      where: { id: 1 },
      update: {
        ...dto,
        adminNotifyEmail: dto.adminNotifyEmail?.trim() || null,
      },
      create: {
        id: 1,
        ...dto,
        adminNotifyEmail: dto.adminNotifyEmail?.trim() || null,
      },
    });
  }
}
