import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { areas, companies } from "@/db/schema";
import { serializeCompany, setSessionCookie } from "@/lib/auth";
import { slugifyCompany } from "@/lib/schedule-utils";

export const dynamic = "force-dynamic";

const signupSchema = z.object({
  companyName: z.string().trim().min(2, "Company name must be at least 2 characters").max(160),
  managerName: z.string().trim().min(2, "Manager name is required").max(160),
  email: z.string().trim().email("Valid email address required").max(200),
  password: z.string().min(6, "Password must be at least 6 characters").max(128),
  weeklyBudgetCents: z.number().int().min(0).max(50000000).optional(),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = signupSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid signup payload" },
        { status: 400 }
      );
    }

    const db = getDb();
    const emailNormalized = parsed.data.email.toLowerCase();

    const [existingEmail] = await db
      .select({ id: companies.id })
      .from(companies)
      .where(eq(companies.email, emailNormalized))
      .limit(1);

    if (existingEmail) {
      return NextResponse.json(
        { error: "An account with this email already exists. Please sign in instead." },
        { status: 409 }
      );
    }

    // Generate unique URL-safe slug for `/published/[slug]`
    const baseSlug = slugifyCompany(parsed.data.companyName);
    let slug = baseSlug;
    let suffix = 2;
    while (true) {
      const [collision] = await db
        .select({ id: companies.id })
        .from(companies)
        .where(eq(companies.slug, slug))
        .limit(1);
      if (!collision) break;
      slug = `${baseSlug}-${suffix++}`;
    }

    const passwordHash = await bcrypt.hash(parsed.data.password, 10);

    const [created] = await db
      .insert(companies)
      .values({
        slug,
        companyName: parsed.data.companyName,
        managerName: parsed.data.managerName,
        email: emailNormalized,
        passwordHash,
        weeklyBudgetCents: parsed.data.weeklyBudgetCents ?? 400000,
        isDemo: false,
      })
      .returning();

    // Provision 3 crisp default work areas so the new workspace is immediately usable
    await db.insert(areas).values([
      { companyId: created.id, name: "Front Desk", colorHex: "#0D9488" },
      { companyId: created.id, name: "Operations", colorHex: "#2563EB" },
      { companyId: created.id, name: "Support", colorHex: "#EA580C" },
    ]);

    await setSessionCookie(created.id);

    return NextResponse.json(
      { company: serializeCompany(created), isAuthenticatedSession: true },
      { status: 201 }
    );
  } catch (err) {
    console.error("POST /api/auth/signup error:", err);
    return NextResponse.json({ error: "Failed to create workspace" }, { status: 500 });
  }
}
