import { prisma } from "../src/index.js";
import { seedDatabase } from "../src/seed.js";

try {
  await seedDatabase();
} finally {
  await prisma.$disconnect();
}
