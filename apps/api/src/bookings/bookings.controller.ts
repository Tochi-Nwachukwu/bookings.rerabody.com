import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { CreateBookingDto, QuoteQuery } from './bookings.dto';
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

  /** GET /bookings/quote?serviceId=&start= → service price plus early/late fee. */
  @Get('quote')
  quote(@Query() q: QuoteQuery) {
    return this.bookings.quote(q.serviceId, q.start);
  }

  /** GET /bookings/by-session/:sessionId → status for the success page. */
  @Get('by-session/:sessionId')
  bySession(@Param('sessionId') sessionId: string) {
    return this.bookings.bySession(sessionId);
  }
}
