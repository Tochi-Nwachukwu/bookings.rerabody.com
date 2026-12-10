import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { HoldRateLimitGuard } from '../bookings/hold-rate-limit.guard';
import { CreateConsultationDto } from './consultations.dto';
import { ConsultationsService } from './consultations.service';

@Controller('consultations')
export class ConsultationsController {
  constructor(private readonly consultations: ConsultationsService) {}

  /** POST /consultations → saves a consultation request (e.g. bridal). */
  @Post()
  @UseGuards(HoldRateLimitGuard)
  create(@Body() dto: CreateConsultationDto) {
    return this.consultations.create(dto);
  }
}
