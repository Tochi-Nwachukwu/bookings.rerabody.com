import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { CreateBookingDto } from './bookings.dto';
import { BookingsService } from './bookings.service';
import { HoldRateLimitGuard } from './hold-rate-limit.guard';

@Controller('bookings')
export class BookingsController {
  constructor(private readonly bookings: BookingsService) {}

  /** POST /bookings → holds the slot and returns the Stripe Checkout URL. */
  @Post()
  @UseGuards(HoldRateLimitGuard)
  create(@Body() dto: CreateBookingDto) {
    return this.bookings.createHold(dto);
  }

  /** GET /bookings/by-session/:sessionId → status for the success page. */
  @Get('by-session/:sessionId')
  bySession(@Param('sessionId') sessionId: string) {
    return this.bookings.bySession(sessionId);
  }
}
