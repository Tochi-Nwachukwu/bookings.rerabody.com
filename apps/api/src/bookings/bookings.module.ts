import { Global, Module } from '@nestjs/common';
import { AvailabilityModule } from '../availability/availability.module';
import { StripeWebhookController } from '../payments/stripe-webhook.controller';
import { ServicesModule } from '../services/services.module';
import { BookingEvents } from './booking-events';
import { BookingsController } from './bookings.controller';
import { BookingsService } from './bookings.service';
import { HoldRateLimitGuard } from './hold-rate-limit.guard';
import { LifecycleService } from './lifecycle.service';
import { ManageController } from './manage.controller';

@Global()
@Module({
  imports: [ServicesModule, AvailabilityModule],
  controllers: [BookingsController, ManageController, StripeWebhookController],
  providers: [
    BookingsService,
    LifecycleService,
    BookingEvents,
    HoldRateLimitGuard,
  ],
  exports: [BookingsService, LifecycleService, BookingEvents],
})
export class BookingsModule {}
