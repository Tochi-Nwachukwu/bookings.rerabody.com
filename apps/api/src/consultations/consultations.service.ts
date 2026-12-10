import { Injectable, Logger } from '@nestjs/common';
import { BookingMode } from '@prisma/client';
import { EmailService } from '../email/email.service';
import * as t from '../email/templates';
import { PrismaService } from '../prisma/prisma.service';
import { ServicesService } from '../services/services.service';
import { SettingsService } from '../settings/settings.service';
import { CreateConsultationDto } from './consultations.dto';

@Injectable()
export class ConsultationsService {
  private readonly log = new Logger(ConsultationsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly services: ServicesService,
    private readonly settings: SettingsService,
    private readonly email: EmailService,
  ) {}

  /** Saves the request, then emails the owner and the customer. Email failures don't lose the request. */
  async create(dto: CreateConsultationDto) {
    const service = await this.services.getActive(
      dto.serviceId,
      BookingMode.CONSULT,
    );
    const request = await this.prisma.consultationRequest.create({
      data: {
        serviceId: service.id,
        serviceName: service.name,
        name: dto.name.trim(),
        email: dto.email.trim().toLowerCase(),
        phone: dto.phone.trim(),
        eventDate: dto.eventDate ?? null,
        location: dto.location?.trim() || null,
        partySize: dto.partySize ?? null,
        message: dto.message?.trim() || null,
      },
    });

    const s = await this.settings.get();
    const owner = s.adminNotifyEmail || process.env.ADMIN_NOTIFY_EMAIL || null;
    const sends = [
      this.email.send({
        to: request.email,
        ...t.consultationReceived(request),
        replyTo: owner ?? undefined,
      }),
    ];
    if (owner) {
      sends.push(
        this.email.send({
          to: owner,
          ...t.consultationOwner(request),
          replyTo: request.email,
        }),
      );
    }
    for (const r of await Promise.allSettled(sends)) {
      if (r.status === 'rejected') {
        this.log.error(
          `Consultation ${request.id} email failed: ${String(r.reason)}`,
        );
      }
    }
    return { id: request.id, received: true };
  }
}
