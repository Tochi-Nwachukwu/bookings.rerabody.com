import { FullBooking } from '../bookings/booking-events';
import { describeWhen } from '../bookings/describe-when';
import { webUrl } from '../config/env';

export interface Rendered {
  subject: string;
  html: string;
  text: string;
}

/** A message body: plain paragraphs, an optional details table and button. */
interface Body {
  paragraphs: string[];
  details?: [string, string][];
  /** Paragraphs shown after the details table. */
  after?: string[];
  button?: { label: string; href: string };
}

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export const money = (cents: number) =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: cents % 100 === 0 ? 0 : 2,
  }).format(cents / 100);

const duration = (min: number) => {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return h ? (m ? `${h} hr ${m} min` : `${h} hr`) : `${m} min`;
};

export const manageUrl = (b: FullBooking) =>
  `${webUrl()}/manage/${b.manageToken}`;

const para = (p: string) =>
  `<p style="margin:0 0 16px;line-height:1.55">${esc(p)}</p>`;

/** Renders HTML (brand colours from the web app, safe for all mail clients) and text. */
function render(subject: string, body: Body): Rendered {
  const table = body.details
    ? '<table style="border-collapse:collapse;margin:0 0 16px">' +
      body.details
        .map(
          ([k, v]) =>
            `<tr><td style="padding:4px 16px 4px 0;color:#6f5f69">${esc(k)}</td><td style="padding:4px 0">${esc(v)}</td></tr>`,
        )
        .join('') +
      '</table>'
    : '';
  const button = body.button
    ? `<p style="margin:24px 0"><a href="${esc(body.button.href)}" style="background:#7c2d52;color:#ffffff;padding:12px 20px;border-radius:6px;text-decoration:none;font-weight:600">${esc(body.button.label)}</a></p>`
    : '';
  const html = `<!doctype html><html><body style="margin:0;background:#f8f4f6;padding:24px 12px;font-family:-apple-system,Segoe UI,Roboto,sans-serif;color:#2b1a25">
<div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e6dae1;border-radius:8px;padding:28px">
<p style="margin:0 0 24px;font-family:Georgia,'Palatino Linotype',serif;font-size:22px">Rera Beauty</p>
${body.paragraphs.map(para).join('')}${table}${(body.after ?? []).map(para).join('')}${button}
<p style="margin:24px 0 0;font-size:13px;color:#6f5f69">All times are Central time (Dallas–Fort Worth). <a href="${webUrl()}/policies" style="color:#6f5f69">Cancellation policy</a></p>
</div></body></html>`;

  const text = [
    ...body.paragraphs,
    ...(body.details
      ? [body.details.map(([k, v]) => `${k}: ${v}`).join('\n')]
      : []),
    ...(body.after ?? []),
    ...(body.button ? [`${body.button.label}: ${body.button.href}`] : []),
  ].join('\n\n');

  return { subject, html, text };
}

/** Add-ons and fees, e.g. "Gele tying × 2: $60". */
export function extras(b: FullBooking): [string, string][] {
  const rows: [string, string][] = b.addOns.map((a) => [
    'Add-on',
    `${a.name}${a.quantity > 1 ? ` × ${a.quantity}` : ''}: ${money(a.unitPriceCents * a.quantity)}`,
  ]);
  if (b.offHoursFeeCents > 0) {
    rows.push(['Early/late fee', money(b.offHoursFeeCents)]);
  }
  if (b.serviceAddress) rows.push(['Address', b.serviceAddress]);
  return rows;
}

function details(b: FullBooking, tz: string): [string, string][] {
  return [
    ['Service', b.service.name],
    ['When', describeWhen(b.start, tz)],
    ['Length', duration(b.service.durationMin)],
    ...extras(b),
    ['Paid', money(b.priceCents)],
  ];
}

const firstName = (b: FullBooking) => b.customer.name.split(' ')[0];

export function confirmation(
  b: FullBooking,
  tz: string,
  cutoffHours: number,
): Rendered {
  return render(`Booked: ${b.service.name}, ${describeWhen(b.start, tz)}`, {
    paragraphs: [
      `Hi ${firstName(b)}, you're booked. We look forward to seeing you.`,
    ],
    details: details(b, tz),
    after: [
      `Need to cancel? Use the link below. Cancel at least ${cutoffHours} hours before for a full refund.`,
    ],
    button: { label: 'View or cancel booking', href: manageUrl(b) },
  });
}

export function reminder(b: FullBooking, tz: string): Rendered {
  return render(`Reminder: ${b.service.name} tomorrow`, {
    paragraphs: [
      `Hi ${firstName(b)}, this is a reminder of your appointment tomorrow.`,
    ],
    details: details(b, tz),
    button: { label: 'View booking', href: manageUrl(b) },
  });
}

export function cancellation(
  b: FullBooking,
  tz: string,
  info: {
    by: 'customer' | 'salon';
    refundedCents: number;
    refundFailed: boolean;
  },
  cutoffHours: number,
): Rendered {
  const when = describeWhen(b.start, tz);
  const what =
    info.by === 'salon'
      ? `We're sorry, Rera Beauty has had to cancel your ${b.service.name} appointment on ${when}.`
      : `Your ${b.service.name} appointment on ${when} is cancelled.`;
  const refund = info.refundFailed
    ? "Your refund couldn't be sent automatically. We'll process it by hand and email you when it's done."
    : info.refundedCents > 0
      ? `${money(info.refundedCents)} has been refunded to your card. It can take 5 to 10 business days to appear.`
      : `This cancellation was less than ${cutoffHours} hours before the appointment, so it is not refunded.`;
  return render(`Cancelled: ${b.service.name}, ${when}`, {
    paragraphs: [`Hi ${firstName(b)},`, what, refund],
    button: { label: 'Book another time', href: webUrl() },
  });
}

export function lostSlot(b: FullBooking, tz: string): Rendered {
  return render(`Your ${b.service.name} booking didn't go through`, {
    paragraphs: [
      `Hi ${firstName(b)},`,
      `Your payment for ${b.service.name} on ${describeWhen(b.start, tz)} arrived after your 30-minute hold ended, and someone else booked that time in between.`,
      `We've refunded ${money(b.refundedCents)} in full. It can take 5 to 10 business days to appear.`,
    ],
    button: { label: 'Choose another time', href: webUrl() },
  });
}

/** Short notices to the salon owner. */
export function ownerNotice(
  kind: 'booked' | 'cancelled' | 'lostSlot',
  b: FullBooking,
  tz: string,
  extra?: { refundedCents: number; refundFailed: boolean; by: string },
): Rendered {
  const when = describeWhen(b.start, tz);
  const subject =
    kind === 'booked'
      ? `New booking: ${b.service.name}, ${when}`
      : kind === 'cancelled'
        ? `Cancelled: ${b.service.name}, ${when}`
        : `Refunded late payment: ${b.service.name}, ${when}`;
  const rows: [string, string][] = [
    ['Customer', b.customer.name],
    ['Email', b.customer.email],
  ];
  if (b.customer.phone) rows.push(['Phone', b.customer.phone]);
  rows.push(...extras(b), ['Paid', money(b.priceCents)]);
  if (b.notes) rows.push(['Notes', b.notes]);

  const after: string[] = [];
  if (kind === 'cancelled' && extra) {
    rows.push(['Cancelled by', extra.by]);
    after.push(
      extra.refundFailed
        ? 'Action needed: the refund failed. Refund this customer from the Stripe dashboard.'
        : `Refunded: ${money(extra.refundedCents)}`,
    );
  }
  if (kind === 'lostSlot') {
    after.push(
      'They paid after their hold lapsed and the time was taken, so they were refunded in full automatically.',
    );
  }
  return render(subject, {
    paragraphs: [subject],
    details: rows,
    after,
    button: {
      label: 'Open in dashboard',
      href: `${webUrl()}/admin/bookings/${b.id}`,
    },
  });
}

export interface ConsultationInfo {
  id: string;
  serviceName: string;
  name: string;
  email: string;
  phone: string;
  eventDate: string | null;
  location: string | null;
  partySize: number | null;
  message: string | null;
}

function formatEventDate(date: string): string {
  const [y, m, d] = date.split('-').map(Number);
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(y, m - 1, d)));
}

function consultationRows(r: ConsultationInfo): [string, string][] {
  const rows: [string, string][] = [['Service', r.serviceName]];
  if (r.eventDate) rows.push(['Event date', formatEventDate(r.eventDate)]);
  if (r.location) rows.push(['Location', r.location]);
  if (r.partySize) rows.push(['People', String(r.partySize)]);
  return rows;
}

/** Acknowledgement to the customer. */
export function consultationReceived(r: ConsultationInfo): Rendered {
  return render(`We got your ${r.serviceName} request`, {
    paragraphs: [
      `Hi ${r.name.split(' ')[0]}, thank you for reaching out to Rera Beauty.`,
      `Fade will contact you within 2 business days to talk through your look, timing and a custom quote.`,
    ],
    details: consultationRows(r),
    after: r.message ? [`Your message: ${r.message}`] : [],
  });
}

/** New request notice to the owner. */
export function consultationOwner(r: ConsultationInfo): Rendered {
  const subject = `New consultation request: ${r.serviceName}, ${r.name}`;
  const rows: [string, string][] = [
    ['Name', r.name],
    ['Email', r.email],
    ['Phone', r.phone],
    ...consultationRows(r),
  ];
  return render(subject, {
    paragraphs: [subject],
    details: rows,
    after: r.message ? [`Message: ${r.message}`] : [],
    button: {
      label: 'Open in dashboard',
      href: `${webUrl()}/admin/requests/${r.id}`,
    },
  });
}

/** "Friday, December 11" for a local "YYYY-MM-DD". */
function formatLocalDate(date: string): string {
  const [y, m, d] = date.split('-').map(Number);
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(y, m - 1, d)));
}

/** Evening email to the owner: tomorrow's appointments, in time order. */
export function ownerDigest(
  bookings: FullBooking[],
  tz: string,
  date: string,
): Rendered {
  const time = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    hour: 'numeric',
    minute: '2-digit',
  });
  const n = bookings.length;
  const day = formatLocalDate(date);
  const rows: [string, string][] = bookings.map((b) => {
    const parts = [
      `${b.customer.name}, ${b.service.name}`,
      ...b.addOns.map(
        (a) => `+ ${a.name}${a.quantity > 1 ? ` × ${a.quantity}` : ''}`,
      ),
    ];
    if (b.serviceAddress) parts.push(`At ${b.serviceAddress}`);
    if (b.customer.phone) parts.push(b.customer.phone);
    if (b.notes) parts.push(`Notes: ${b.notes}`);
    return [time.format(b.start).replace(/\s/g, ' '), parts.join('. ')];
  });
  const month = date.slice(0, 7);
  return render(
    `Tomorrow: ${n} ${n === 1 ? 'appointment' : 'appointments'} (${day})`,
    {
      paragraphs: [`Here's your schedule for ${day}.`],
      details: rows,
      button: {
        label: 'Open your calendar',
        href: `${webUrl()}/admin?view=calendar&month=${month}&day=${date}`,
      },
    },
  );
}
