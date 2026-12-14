import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { areas, employees, shifts } from "@/db/schema";
import { getActiveWorkspace } from "@/lib/auth";

export const dynamic = "force-dynamic";

const timeRegex = /^([01]\d|2[0-3]):[0-5]\d$/;
const dateRegex = /^\d{4}-\d{2}-\d{2}$/;

const createShiftSchema = z.object({
  employeeId: z.number().int().positive().nullable().optional(),
  areaId: z.number().int().positive(),
  shiftDate: z.string().regex(dateRegex, "Shift date must be YYYY-MM-DD"),
  startTime: z.string().regex(timeRegex, "Start time must be HH:mm"),
  endTime: z.string().regex(timeRegex, "End time must be HH:mm"),
  breakMinutes: z.number().int().min(0).max(240).default(0),
  notes: z.string().max(500).default(""),
  isPublished: z.boolean().default(false),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = createShiftSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid shift data", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { company } = await getActiveWorkspace();
    const db = getDb();
    const data = parsed.data;

    // Verify area belongs to active company
    const [area] = await db
      .select()
      .from(areas)
      .where(and(eq(areas.id, data.areaId), eq(areas.companyId, company.id)))
      .limit(1);

    if (!area) {
      return NextResponse.json({ error: "Work area not found" }, { status: 404 });
    }

    // Verify employee (if provided) belongs to active company
    const employeeId = data.employeeId ?? null;
    if (employeeId !== null) {
      const [emp] = await db
        .select()
        .from(employees)
        .where(and(eq(employees.id, employeeId), eq(employees.companyId, company.id)))
        .limit(1);
      if (!emp) {
        return NextResponse.json({ error: "Employee not found" }, { status: 404 });
      }
    }

    const [created] = await db
      .insert(shifts)
      .values({
        companyId: company.id,
        employeeId,
        areaId: data.areaId,
        shiftDate: data.shiftDate,
        startTime: data.startTime,
        endTime: data.endTime,
        breakMinutes: data.breakMinutes,
        notes: data.notes.trim(),
        isPublished: data.isPublished,
      })
      .returning();

    return NextResponse.json(
      {
        shift: {
          id: created.id,
          employeeId: created.employeeId,
          areaId: created.areaId,
          shiftDate: created.shiftDate,
          startTime: created.startTime,
          endTime: created.endTime,
          breakMinutes: created.breakMinutes,
          notes: created.notes,
          isPublished: created.isPublished,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("POST /api/shifts error:", err);
    return NextResponse.json({ error: "Failed to create shift" }, { status: 500 });
  }
}
