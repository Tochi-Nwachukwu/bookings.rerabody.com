import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

/**
 * Starter menu: typical Atlanta salon services and prices.
 * Edit, hide or add services any time in Admin > Services.
 */
const SERVICES = [
  {
    name: 'Silk Press',
    description: 'Wash, deep condition, blow-out and silk press. Trim not included.',
    durationMin: 120,
    bufferMin: 15,
    priceCents: 9500,
  },
  {
    name: 'Wash & Style',
    description: 'Shampoo, condition and a blow-out, wrap or roller set.',
    durationMin: 75,
    bufferMin: 15,
    priceCents: 6500,
  },
  {
    name: 'Deep Conditioning Treatment',
    description: 'Steam treatment for moisture and strength.',
    durationMin: 45,
    bufferMin: 10,
    priceCents: 4500,
  },
  {
    name: 'Trim',
    description: 'Light trim to remove split ends.',
    durationMin: 30,
    bufferMin: 10,
    priceCents: 3500,
  },
  {
    name: 'Knotless Braids, Medium',
    description: 'Mid-back length. Braiding hair included.',
    durationMin: 300,
    bufferMin: 30,
    priceCents: 25000,
  },
  {
    name: 'Knotless Braids, Small',
    description: 'Mid-back length. Braiding hair included.',
    durationMin: 420,
    bufferMin: 30,
    priceCents: 32000,
  },
  {
    name: 'Feed-in Cornrows',
    description: 'Up to 6 straight-back braids. Braiding hair included.',
    durationMin: 90,
    bufferMin: 15,
    priceCents: 8500,
  },
  {
    name: 'Loc Retwist & Style',
    description: 'Wash, retwist and a simple style.',
    durationMin: 120,
    bufferMin: 15,
    priceCents: 11000,
  },
  {
    name: 'Starter Locs',
    description: 'Comb coils or two-strand twists to start your locs.',
    durationMin: 150,
    bufferMin: 15,
    priceCents: 15000,
  },
  {
    name: 'Sew-in with Leave-out',
    description: 'Braid down, sew-in and blend. Bundles not included.',
    durationMin: 180,
    bufferMin: 15,
    priceCents: 20000,
  },
  {
    name: 'Frontal Wig Install',
    description: 'Customize, install and style. Wig not included.',
    durationMin: 150,
    bufferMin: 15,
    priceCents: 18000,
  },
  {
    name: "Kids' Braids (ages 4–12)",
    description: 'Natural-hair braids or twists with beads.',
    durationMin: 150,
    bufferMin: 15,
    priceCents: 9000,
  },
];

/** Monday to Saturday, 9am to 7pm (Atlanta time). 0 = Sunday. */
const HOURS = [1, 2, 3, 4, 5, 6].map((weekday) => ({
  weekday,
  openTime: '09:00',
  closeTime: '19:00',
}));

async function main() {
  await prisma.settings.upsert({ where: { id: 1 }, update: {}, create: { id: 1 } });

  // Hours: only set when none exist, so changes made in Admin are kept.
  if ((await prisma.businessHours.count()) === 0) {
    await prisma.businessHours.createMany({ data: HOURS });
    console.log('Opening hours set: Mon–Sat 9:00–19:00');
  }

  // Remove the old placeholder if nobody booked it.
  await prisma.service.deleteMany({
    where: { name: 'Sample Service', bookings: { none: {} } },
  });

  // Add any menu items that don't exist yet (matched by name).
  for (const [i, s] of SERVICES.entries()) {
    const existing = await prisma.service.findFirst({ where: { name: s.name } });
    if (!existing) {
      await prisma.service.create({ data: { ...s, sortOrder: i * 10 } });
      console.log(`Added service: ${s.name}`);
    }
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
