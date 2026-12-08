import { Controller, Get, Query } from '@nestjs/common';
import { DaysQuery, SlotsQuery } from './availability.dto';
import { AvailabilityService } from './availability.service';

@Controller('availability')
export class AvailabilityController {
  constructor(private readonly availability: AvailabilityService) {}

  /** GET /availability?serviceId=…&date=YYYY-MM-DD → open slots that day. */
  @Get()
  slots(@Query() q: SlotsQuery) {
    return this.availability.slotsForDate(q.serviceId, q.date);
  }

  /** GET /availability/days?serviceId=…&month=YYYY-MM → which days have any slot. */
  @Get('days')
  days(@Query() q: DaysQuery) {
    return this.availability.daysForMonth(q.serviceId, q.month);
  }
}
