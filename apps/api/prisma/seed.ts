import { BookingMode, PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

/**
 * Starter menu from Rera Beauty's price list (fadeerosbeauty.com/makeup-prices).
 * Lengths are estimates. Edit, hide, add photos or add services any time in
 * Admin > Services.
 */
const SERVICES: {
  name: string;
  category: string;
  description: string;
  durationMin: number;
  bufferMin: number;
  priceCents: number;
  bookingMode?: BookingMode;
}[] = [
  {
    name: 'Soft Glam Makeup',
    category: 'Makeup',
    description:
      'Skin prep and a full makeup application for date nights, birthdays, outings and events.',
    durationMin: 75,
    bufferMin: 15,
    priceCents: 12000,
  },
  {
    name: 'Prom Makeup',
    category: 'Makeup',
    description: 'A long-wearing, photo-ready look for prom night.',
    durationMin: 75,
    bufferMin: 15,
    priceCents: 12000,
  },
  {
    name: 'Bridal Trial',
    category: 'Makeup',
    description:
      'Try your wedding-day look in the studio ahead of the big day, so it is exactly right.',
    durationMin: 90,
    bufferMin: 15,
    priceCents: 12000,
  },
  {
    name: 'Photoshoot Makeup',
    category: 'Photoshoot',
    description:
      'Camera-ready makeup for engagement, maternity, birthday, fashion and media shoots. Price is per person.',
    durationMin: 90,
    bufferMin: 15,
    priceCents: 15000,
  },
  {
    name: 'Gele Tying',
    category: 'Gele',
    description: 'Expertly tied gele for your event. Price is per tie.',
    durationMin: 20,
    bufferMin: 10,
    priceCents: 3000,
  },
  {
    name: 'Bridal & Celebrant Gele',
    category: 'Gele',
    description: 'A statement gele for the bride or celebrant.',
    durationMin: 45,
    bufferMin: 15,
    priceCents: 7500,
  },
  {
    name: 'Bridal Makeup',
    category: 'Bridal',
    description:
      'Wedding-day makeup with skincare prep, a mini neck and shoulder massage and a touch-up kit. Send a request and Fade will call you to plan your look and give a custom quote.',
    durationMin: 120,
    bufferMin: 15,
    priceCents: 20000,
    bookingMode: BookingMode.CONSULT,
  },
  {
    name: 'Traditional Wedding Makeup',
    category: 'Bridal',
    description:
      'Makeup for your traditional wedding day, styled to complement your attire and gele. Send a request for a custom quote.',
    durationMin: 120,
    bufferMin: 15,
    priceCents: 20000,
    bookingMode: BookingMode.CONSULT,
  },
  {
    name: 'Bridal Party & Guest Gele',
    category: 'Bridal',
    description:
      'Gele for bridal parties and guests: minimum 10 people, up to 4 hours. Price is per tie. Travel starts at $100, plus $50 per hour after 4 hours.',
    durationMin: 240,
    bufferMin: 30,
    priceCents: 3000,
    bookingMode: BookingMode.CONSULT,
  },
];

const ADD_ONS = [
  {
    name: 'Gele tying',
    description: 'Have your gele tied to finish your look.',
    priceCents: 3000,
    maxQuantity: 1,
    needsAddress: false,
    // Offered with these services only.
    forServices: [
      'Soft Glam Makeup',
      'Prom Makeup',
      'Bridal Trial',
      'Photoshoot Makeup',
    ],
  },
  {
    name: 'Travel to your location',
    description:
      'Fade comes to you within Dallas–Fort Worth. Travel further out is quoted separately.',
    priceCents: 10000,
    maxQuantity: 1,
    needsAddress: true,
    forServices: null,
  },
];

/** Hair-salon placeholders from the first draft; removed if never booked. */
const OLD_PLACEHOLDERS = [
  'Sample Service',
  'Silk Press',
  'Wash & Style',
  'Deep Conditioning Treatment',
  'Trim',
  'Knotless Braids, Medium',
  'Knotless Braids, Small',
  'Feed-in Cornrows',
  'Loc Retwist & Style',
  'Starter Locs',
  'Sew-in with Leave-out',
  'Frontal Wig Install',
  "Kids' Braids (ages 4–12)",
];

/** Monday to Saturday, 9am to 7pm (Central time). 0 = Sunday. */
const HOURS = [1, 2, 3, 4, 5, 6].map((weekday) => ({
  weekday,
  openTime: '09:00',
  closeTime: '19:00',
}));

async function main() {
  // Rera Beauty asks for 48 hours' notice to cancel. Only applied when the
  // settings row is first created, so changes made in Admin are kept.
  await prisma.settings.upsert({
    where: { id: 1 },
    update: {},
    create: { id: 1, refundCutoffHours: 48 },
  });

  // Hours: only set when none exist, so changes made in Admin are kept.
  if ((await prisma.businessHours.count()) === 0) {
    await prisma.businessHours.createMany({ data: HOURS });
    console.log('Opening hours set: Mon–Sat 9:00–19:00');
  }

  const removed = await prisma.service.deleteMany({
    where: { name: { in: OLD_PLACEHOLDERS }, bookings: { none: {} } },
  });
  if (removed.count) console.log(`Removed ${removed.count} placeholder services`);

  // Add any menu items that don't exist yet (matched by name).
  for (const [i, s] of SERVICES.entries()) {
    const existing = await prisma.service.findFirst({ where: { name: s.name } });
    if (!existing) {
      await prisma.service.create({ data: { ...s, sortOrder: i * 10 } });
      console.log(`Added service: ${s.name}`);
    }
  }

  for (const [i, { forServices, ...a }] of ADD_ONS.entries()) {
    const existing = await prisma.addOn.findFirst({ where: { name: a.name } });
    if (existing) continue;
    const linked = forServices
      ? await prisma.service.findMany({
          where: { name: { in: forServices } },
          select: { id: true },
        })
      : [];
    await prisma.addOn.create({
      data: {
        ...a,
        sortOrder: i * 10,
        allServices: forServices === null,
        services: { connect: linked },
      },
    });
    console.log(`Added add-on: ${a.name}`);
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
