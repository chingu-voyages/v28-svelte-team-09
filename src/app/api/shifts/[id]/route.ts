import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { areas, employees, shifts } from "@/db/schema";
import { getActiveWorkspace } from "@/lib/auth";

export const dynamic = "force-dynamic";

const timeRegex = /^([01]\d|2[0-3]):[0-5]\d$/;
const dateRegex = /^\d{4}-\d{2}-\d{2}$/;

const updateShiftSchema = z.object({
  employeeId: z.number().int().positive().nullable().optional(),
  areaId: z.number().int().positive().optional(),
  shiftDate: z.string().regex(dateRegex).optional(),
  startTime: z.string().regex(timeRegex).optional(),
  endTime: z.string().regex(timeRegex).optional(),
  breakMinutes: z.number().int().min(0).max(240).optional(),
  notes: z.string().max(500).optional(),
  isPublished: z.boolean().optional(),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const shiftId = Number(id);
    if (!Number.isInteger(shiftId) || shiftId <= 0) {
      return NextResponse.json({ error: "Invalid shift ID" }, { status: 400 });
    }

    const body = await request.json();
    const parsed = updateShiftSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid shift update", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { company } = await getActiveWorkspace();
    const db = getDb();
    const data = parsed.data;

    if (data.areaId !== undefined) {
      const [area] = await db
        .select()
        .from(areas)
        .where(and(eq(areas.id, data.areaId), eq(areas.companyId, company.id)))
        .limit(1);
      if (!area) {
        return NextResponse.json({ error: "Work area not found" }, { status: 404 });
      }
    }

    if (data.employeeId !== undefined && data.employeeId !== null) {
      const [emp] = await db
        .select()
        .from(employees)
        .where(and(eq(employees.id, data.employeeId), eq(employees.companyId, company.id)))
        .limit(1);
      if (!emp) {
        return NextResponse.json({ error: "Employee not found" }, { status: 404 });
      }
    }

    const updateValues: Record<string, unknown> = { updatedAt: new Date() };
    if (data.employeeId !== undefined) updateValues.employeeId = data.employeeId;
    if (data.areaId !== undefined) updateValues.areaId = data.areaId;
    if (data.shiftDate !== undefined) updateValues.shiftDate = data.shiftDate;
    if (data.startTime !== undefined) updateValues.startTime = data.startTime;
    if (data.endTime !== undefined) updateValues.endTime = data.endTime;
    if (data.breakMinutes !== undefined) updateValues.breakMinutes = data.breakMinutes;
    if (data.notes !== undefined) updateValues.notes = data.notes.trim();
    if (data.isPublished !== undefined) updateValues.isPublished = data.isPublished;

    const [updated] = await db
      .update(shifts)
      .set(updateValues)
      .where(and(eq(shifts.id, shiftId), eq(shifts.companyId, company.id)))
      .returning();

    if (!updated) {
      return NextResponse.json({ error: "Shift not found" }, { status: 404 });
    }

    return NextResponse.json({
      shift: {
        id: updated.id,
        employeeId: updated.employeeId,
        areaId: updated.areaId,
        shiftDate: updated.shiftDate,
        startTime: updated.startTime,
        endTime: updated.endTime,
        breakMinutes: updated.breakMinutes,
        notes: updated.notes,
        isPublished: updated.isPublished,
      },
    });
  } catch (err) {
    console.error("PATCH /api/shifts/[id] error:", err);
    return NextResponse.json({ error: "Failed to update shift" }, { status: 500 });
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const shiftId = Number(id);
    if (!Number.isInteger(shiftId) || shiftId <= 0) {
      return NextResponse.json({ error: "Invalid shift ID" }, { status: 400 });
    }

    const { company } = await getActiveWorkspace();
    const db = getDb();

    const [deleted] = await db
      .delete(shifts)
      .where(and(eq(shifts.id, shiftId), eq(shifts.companyId, company.id)))
      .returning({ id: shifts.id });

    if (!deleted) {
      return NextResponse.json({ error: "Shift not found" }, { status: 404 });
    }

    return NextResponse.json({ deletedId: deleted.id });
  } catch (err) {
    console.error("DELETE /api/shifts/[id] error:", err);
    return NextResponse.json({ error: "Failed to delete shift" }, { status: 500 });
  }
}
