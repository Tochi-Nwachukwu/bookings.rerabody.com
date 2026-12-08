import { Injectable, Logger } from '@nestjs/common';
import { isRealValue } from '../config/env';

export interface EmailMessage {
  to: string;
  subject: string;
  html: string;
  text: string;
  replyTo?: string;
  attachments?: { filename: string; content: string; contentType: string }[];
}

/** Sends via Resend's HTTP API; logs instead when no API key is configured. */
@Injectable()
export class EmailService {
  private readonly log = new Logger(EmailService.name);
  private readonly apiKey = process.env.RESEND_API_KEY;
  private readonly from =
    process.env.EMAIL_FROM ?? 'Rera Beauty <bookings@rerabody.com>';

  get enabled(): boolean {
    return isRealValue(this.apiKey);
  }

  async send(msg: EmailMessage): Promise<void> {
    if (!this.enabled) {
      this.log.log(
        `[email not sent: no RESEND_API_KEY] to=${msg.to} "${msg.subject}"\n${msg.text}`,
      );
      return;
    }
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: this.from,
        to: [msg.to],
        subject: msg.subject,
        html: msg.html,
        text: msg.text,
        reply_to: msg.replyTo,
        attachments: msg.attachments?.map((a) => ({
          filename: a.filename,
          content: Buffer.from(a.content).toString('base64'),
          content_type: a.contentType,
        })),
      }),
    });
    if (!res.ok) {
      throw new Error(`Resend ${res.status}: ${await res.text()}`);
    }
  }
}
