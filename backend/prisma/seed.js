const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function seedRoles() {
  const roles = ['ADMIN', 'OPERATOR', 'VIEWER'];

  for (const roleName of roles) {
    await prisma.role.upsert({
      where: { name: roleName },
      update: {},
      create: {
        name: roleName,
        description: `User role: ${roleName}`
      }
    });
  }
}

async function main() {
  console.log('Seeding Role definitions...');
  await seedRoles();
  console.log('Role seeding completed.');
}

main()
  .catch(e => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
