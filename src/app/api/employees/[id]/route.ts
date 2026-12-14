import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { employees } from "@/db/schema";
import { getActiveWorkspace } from "@/lib/auth";

export const dynamic = "force-dynamic";

const updateEmployeeSchema = z.object({
  name: z.string().trim().min(1).max(140).optional(),
  roleTitle: z.string().trim().max(120).optional(),
  email: z.string().trim().max(200).optional(),
  phone: z.string().trim().max(50).optional(),
  address: z.string().trim().max(240).optional(),
  hourlyWageCents: z.number().int().min(0).max(1000000).optional(),
  emergencyContactName: z.string().trim().max(140).optional(),
  emergencyContactPhone: z.string().trim().max(50).optional(),
  avatarColor: z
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
    const empId = Number(id);
    if (!Number.isInteger(empId) || empId <= 0) {
      return NextResponse.json({ error: "Invalid employee ID" }, { status: 400 });
    }

    const body = await request.json();
    const parsed = updateEmployeeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid employee update", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { company } = await getActiveWorkspace();
    const db = getDb();

    const [updated] = await db
      .update(employees)
      .set(parsed.data)
      .where(and(eq(employees.id, empId), eq(employees.companyId, company.id)))
      .returning();

    if (!updated) {
      return NextResponse.json({ error: "Employee not found" }, { status: 404 });
    }

    return NextResponse.json({
      employee: {
        id: updated.id,
        name: updated.name,
        roleTitle: updated.roleTitle,
        email: updated.email,
        phone: updated.phone,
        address: updated.address,
        hourlyWageCents: updated.hourlyWageCents,
        emergencyContactName: updated.emergencyContactName,
        emergencyContactPhone: updated.emergencyContactPhone,
        avatarColor: updated.avatarColor,
      },
    });
  } catch (err) {
    console.error("PATCH /api/employees/[id] error:", err);
    return NextResponse.json({ error: "Failed to update employee" }, { status: 500 });
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const empId = Number(id);
    if (!Number.isInteger(empId) || empId <= 0) {
      return NextResponse.json({ error: "Invalid employee ID" }, { status: 400 });
    }

    const { company } = await getActiveWorkspace();
    const db = getDb();

    const [deleted] = await db
      .delete(employees)
      .where(and(eq(employees.id, empId), eq(employees.companyId, company.id)))
      .returning({ id: employees.id });

    if (!deleted) {
      return NextResponse.json({ error: "Employee not found" }, { status: 404 });
    }

    return NextResponse.json({ deletedId: deleted.id });
  } catch (err) {
    console.error("DELETE /api/employees/[id] error:", err);
    return NextResponse.json({ error: "Failed to delete employee" }, { status: 500 });
  }
}
