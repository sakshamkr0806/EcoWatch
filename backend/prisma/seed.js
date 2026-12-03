const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function seedRoles() {
  const roles = ['ADMIN', 'OPERATOR', 'VIEWER'];

  for (const roleName of roles) {
    try {
      await prisma.role.create({
        data: {
          name: roleName,
          description: `User role: ${roleName}`
        }
      });
      console.log(`Created role: ${roleName}`);
    } catch (error) {
      if (error.code === 'P2002') {
        console.log(`Role ${roleName} already exists`);
      } else {
        throw error;
      }
    }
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
