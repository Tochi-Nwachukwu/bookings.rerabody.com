import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  await prisma.settings.upsert({
    where: { id: 1 },
    update: {},
    create: { id: 1 },
  });

  // Tue–Sat 9:00–18:00 as a starting point; editable in admin later.
  if ((await prisma.businessHours.count()) === 0) {
    await prisma.businessHours.createMany({
      data: [2, 3, 4, 5, 6].map((weekday) => ({
        weekday,
        openTime: '09:00',
        closeTime: '18:00',
      })),
    });
  }

  if ((await prisma.service.count()) === 0) {
    await prisma.service.createMany({
      data: [
        {
          name: 'Sample Service',
          description: 'Replace in admin',
          durationMin: 60,
          bufferMin: 15,
          priceCents: 10000,
        },
      ],
    });
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
