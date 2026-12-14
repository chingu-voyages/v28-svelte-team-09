import { NextRequest, NextResponse } from "next/server";
import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { areas } from "@/db/schema";
import { getActiveWorkspace } from "@/lib/auth";

export const dynamic = "force-dynamic";

const updateAreaSchema = z.object({
  name: z.string().trim().min(1).max(100).optional(),
  colorHex: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/)
    .optional(),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const areaId = Number(id);
    if (!Number.isInteger(areaId) || areaId <= 0) {
      return NextResponse.json({ error: "Invalid area ID" }, { status: 400 });
    }

    const body = await request.json();
    const parsed = updateAreaSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid area update", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { company } = await getActiveWorkspace();
    const db = getDb();

    const updateValues: Record<string, string> = {};
    if (parsed.data.name !== undefined) updateValues.name = parsed.data.name;
    if (parsed.data.colorHex !== undefined) {
      updateValues.colorHex = parsed.data.colorHex.toUpperCase();
    }

    const [updated] = await db
      .update(areas)
      .set(updateValues)
      .where(and(eq(areas.id, areaId), eq(areas.companyId, company.id)))
      .returning();

    if (!updated) {
      return NextResponse.json({ error: "Work area not found" }, { status: 404 });
    }

    return NextResponse.json({
      area: {
        id: updated.id,
        name: updated.name,
        colorHex: updated.colorHex,
      },
    });
  } catch (err) {
    console.error("PATCH /api/areas/[id] error:", err);
    return NextResponse.json({ error: "Failed to update work area" }, { status: 500 });
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const areaId = Number(id);
    if (!Number.isInteger(areaId) || areaId <= 0) {
      return NextResponse.json({ error: "Invalid area ID" }, { status: 400 });
    }

    const { company } = await getActiveWorkspace();
    const db = getDb();

    const [countRow] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(areas)
      .where(eq(areas.companyId, company.id));

    if ((countRow?.count ?? 0) <= 1) {
      return NextResponse.json(
        { error: "At least one work area must remain in the workspace." },
        { status: 400 }
      );
    }

    const [deleted] = await db
      .delete(areas)
      .where(and(eq(areas.id, areaId), eq(areas.companyId, company.id)))
      .returning({ id: areas.id });

    if (!deleted) {
      return NextResponse.json({ error: "Work area not found" }, { status: 404 });
    }

    return NextResponse.json({ deletedId: deleted.id });
  } catch (err) {
    console.error("DELETE /api/areas/[id] error:", err);
    return NextResponse.json({ error: "Failed to delete work area" }, { status: 500 });
  }
}
