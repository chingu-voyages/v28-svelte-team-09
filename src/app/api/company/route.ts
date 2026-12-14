import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { companies } from "@/db/schema";
import { getActiveWorkspace, serializeCompany } from "@/lib/auth";

export const dynamic = "force-dynamic";

const updateCompanySchema = z.object({
  companyName: z.string().trim().min(2).max(160).optional(),
  managerName: z.string().trim().min(2).max(160).optional(),
  weeklyBudgetCents: z.number().int().min(0).max(50000000).optional(),
});

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = updateCompanySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid company update" }, { status: 400 });
    }

    const { company } = await getActiveWorkspace();
    const db = getDb();

    const [updated] = await db
      .update(companies)
      .set(parsed.data)
      .where(eq(companies.id, company.id))
      .returning();

    return NextResponse.json({ company: serializeCompany(updated) });
  } catch (err) {
    console.error("PATCH /api/company error:", err);
    return NextResponse.json({ error: "Failed to update workspace" }, { status: 500 });
  }
}
