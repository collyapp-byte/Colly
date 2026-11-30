/* eslint-disable @typescript-eslint/no-require-imports */
// Enable the pgvector extension on the Supabase Postgres database.
//
// Run once with:  node scripts/enable-pgvector.cjs
//
// Extensions are database-level objects, not Prisma models, so this cannot be
// expressed as a Prisma migration. We run the DDL through Prisma's raw query
// API on DIRECT_URL (falling back to DATABASE_URL), never on a transaction
// pooler.

require("dotenv/config");

const { PrismaClient } = require("@prisma/client");

const databaseUrl = process.env.DIRECT_URL || process.env.DATABASE_URL;
const prisma = databaseUrl
  ? new PrismaClient({ datasources: { db: { url: databaseUrl } } })
  : null;

async function main() {
  if (!prisma) {
    throw new Error("Set DIRECT_URL or DATABASE_URL before running enable-pgvector.cjs");
  }
  console.log("Enabling pgvector extension...");
  await prisma.$executeRawUnsafe("CREATE EXTENSION IF NOT EXISTS vector;");

  const rows = await prisma.$queryRawUnsafe(
    "SELECT extname, extversion FROM pg_extension WHERE extname = 'vector';",
  );
  console.log("pgvector is enabled:", rows);
}

main()
  .catch((error) => {
    console.error("Failed to enable pgvector:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma?.$disconnect();
  });
