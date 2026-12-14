import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { areas } from "@/db/schema";
import { getActiveWorkspace } from "@/lib/auth";
import { loadAreasData } from "@/lib/workspace-data";

export const dynamic = "force-dynamic";

const createAreaSchema = z.object({
  name: z.string().trim().min(1, "Area name is required").max(100),
  colorHex: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/, "Color must be a 6-digit hex code")
    .default("#0D9488"),
});

export async function GET() {
  try {
    const { company } = await getActiveWorkspace();
    const list = await loadAreasData(company);
    return NextResponse.json({ areas: list });
  } catch (err) {
    console.error("GET /api/areas error:", err);
    return NextResponse.json({ error: "Failed to load work areas" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = createAreaSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid work area data", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { company } = await getActiveWorkspace();
    const db = getDb();

    const [created] = await db
      .insert(areas)
      .values({
        companyId: company.id,
        name: parsed.data.name,
        colorHex: parsed.data.colorHex.toUpperCase(),
      })
      .returning();

    return NextResponse.json(
      {
        area: {
          id: created.id,
          name: created.name,
          colorHex: created.colorHex,
          totalShiftCount: 0,
          weekShiftCount: 0,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("POST /api/areas error:", err);
    return NextResponse.json({ error: "Failed to create work area" }, { status: 500 });
  }
}
