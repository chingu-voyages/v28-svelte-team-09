import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { sql } from "drizzle-orm";
import { getDb } from "./index";
import { areas, companies, employees, shifts } from "./schema";
import { seedDemoWorkspace } from "../lib/demo-seed";

async function main() {
  const envPath = resolve(process.cwd(), ".env.local");
  if (!process.env.DATABASE_URL && existsSync(envPath)) {
    process.loadEnvFile(envPath);
  }

  const result = await seedDemoWorkspace();
  const db = getDb();

  const [totalCompanies] = await db.select({ count: sql<number>`count(*)::int` }).from(companies);
  const [totalAreas] = await db.select({ count: sql<number>`count(*)::int` }).from(areas);
  const [totalEmployees] = await db.select({ count: sql<number>`count(*)::int` }).from(employees);
  const [totalShifts] = await db.select({ count: sql<number>`count(*)::int` }).from(shifts);

  console.log(
    JSON.stringify(
      {
        seededCompany: result.company.companyName,
        slug: result.company.slug,
        companyCounts: {
          areas: result.areasCount,
          employees: result.employeesCount,
          shifts: result.shiftsCount,
        },
        databaseTotals: {
          companies: totalCompanies?.count ?? 0,
          areas: totalAreas?.count ?? 0,
          employees: totalEmployees?.count ?? 0,
          shifts: totalShifts?.count ?? 0,
        },
      },
      null,
      2
    )
  );
}

main().catch((err) => {
  console.error("Failed to seed DShift database:", err);
  process.exit(1);
});
