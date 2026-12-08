import {
  BadRequestException,
  Controller,
  Get,
  NotFoundException,
  Param,
  Post,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SettingsService } from '../settings/settings.service';
import { bookingInclude, FullBooking } from './booking-events';
import { publicBooking } from './booking-view';
import { cancelPolicy, LifecycleService } from './lifecycle.service';

/** Customer self-service, authorised by the secret token in their email link. */
@Controller('manage/:token')
export class ManageController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly settings: SettingsService,
    private readonly lifecycle: LifecycleService,
  ) {}

  @Get()
  async get(@Param('token') token: string) {
    return this.view(await this.find(token));
  }

  @Post('cancel')
  async cancel(@Param('token') token: string) {
    const booking = await this.find(token);
    const { refundCutoffHours } = await this.settings.get();
    const policy = cancelPolicy(booking, new Date(), refundCutoffHours);
    if (!policy.canCancel) {
      throw new BadRequestException(
        'This booking can no longer be cancelled online.',
      );
    }
    const cancelled = await this.lifecycle.cancel(booking.id, {
      by: 'customer',
      refund: policy.refundable,
    });
    return this.view(cancelled);
  }

  /** Called when the customer leaves Stripe Checkout without paying. */
  @Post('release')
  async release(@Param('token') token: string) {
    await this.lifecycle.releaseHold(token);
    return { released: true };
  }

  private async find(token: string): Promise<FullBooking> {
    const booking = await this.prisma.booking.findUnique({
      where: { manageToken: token },
      include: bookingInclude,
    });
    if (!booking) throw new NotFoundException('Booking not found');
    return booking;
  }

  private async view(booking: FullBooking) {
    const settings = await this.settings.get();
    return {
      ...publicBooking(booking, settings.timezone),
      ...cancelPolicy(booking, new Date(), settings.refundCutoffHours),
      refundCutoffHours: settings.refundCutoffHours,
    };
  }
}
