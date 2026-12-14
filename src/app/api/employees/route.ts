import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { employees } from "@/db/schema";
import { getActiveWorkspace } from "@/lib/auth";
import { AVATAR_COLOR_PRESETS } from "@/lib/schedule-utils";
import { loadPeopleData } from "@/lib/workspace-data";

export const dynamic = "force-dynamic";

const createEmployeeSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(140),
  roleTitle: z.string().trim().max(120).default("Team Member"),
  email: z.string().trim().max(200).default(""),
  phone: z.string().trim().max(50).default(""),
  address: z.string().trim().max(240).default(""),
  hourlyWageCents: z.number().int().min(0).max(1000000).default(2000),
  emergencyContactName: z.string().trim().max(140).default(""),
  emergencyContactPhone: z.string().trim().max(50).default(""),
  avatarColor: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/)
    .optional(),
});

export async function GET() {
  try {
    const { company } = await getActiveWorkspace();
    const data = await loadPeopleData(company);
    return NextResponse.json(data);
  } catch (err) {
    console.error("GET /api/employees error:", err);
    return NextResponse.json({ error: "Failed to load employees" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = createEmployeeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid employee details", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { company } = await getActiveWorkspace();
    const db = getDb();
    const data = parsed.data;
    const color =
      data.avatarColor ??
      AVATAR_COLOR_PRESETS[Math.abs(data.name.length * 7) % AVATAR_COLOR_PRESETS.length];

    const [created] = await db
      .insert(employees)
      .values({
        companyId: company.id,
        name: data.name,
        roleTitle: data.roleTitle || "Team Member",
        email: data.email,
        phone: data.phone,
        address: data.address,
        hourlyWageCents: data.hourlyWageCents,
        emergencyContactName: data.emergencyContactName,
        emergencyContactPhone: data.emergencyContactPhone,
        avatarColor: color,
      })
      .returning();

    return NextResponse.json(
      {
        employee: {
          id: created.id,
          name: created.name,
          roleTitle: created.roleTitle,
          email: created.email,
          phone: created.phone,
          address: created.address,
          hourlyWageCents: created.hourlyWageCents,
          emergencyContactName: created.emergencyContactName,
          emergencyContactPhone: created.emergencyContactPhone,
          avatarColor: created.avatarColor,
          weeklyHours: 0,
          weeklyShiftCount: 0,
          weeklyEstimatedPayCents: 0,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("POST /api/employees error:", err);
    return NextResponse.json({ error: "Failed to create employee" }, { status: 500 });
  }
}
