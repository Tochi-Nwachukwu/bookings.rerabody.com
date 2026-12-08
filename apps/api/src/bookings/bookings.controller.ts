import { Body, Controller, Post } from '@nestjs/common';
import { CreateBookingDto } from './bookings.dto';
import { BookingsService } from './bookings.service';

@Controller('bookings')
export class BookingsController {
  constructor(private readonly bookings: BookingsService) {}

  /** POST /bookings → holds the slot; 409 if it was taken meanwhile. */
  @Post()
  create(@Body() dto: CreateBookingDto) {
    return this.bookings.createHold(dto);
  }
}
