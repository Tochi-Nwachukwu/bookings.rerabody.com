import { Module } from '@nestjs/common';
import { HoldRateLimitGuard } from '../bookings/hold-rate-limit.guard';
import { ServicesModule } from '../services/services.module';
import { ConsultationsController } from './consultations.controller';
import { ConsultationsService } from './consultations.service';

@Module({
  imports: [ServicesModule],
  controllers: [ConsultationsController],
  providers: [ConsultationsService, HoldRateLimitGuard],
})
export class ConsultationsModule {}
