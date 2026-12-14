import { NextRequest, NextResponse } from "next/server";
import { and, eq, gte, lte } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { shifts } from "@/db/schema";
import { getActiveWorkspace } from "@/lib/auth";
import { addDaysISO } from "@/lib/schedule-utils";
import { normalizeWeekStart } from "@/lib/workspace-data";

export const dynamic = "force-dynamic";

const publishSchema = z.object({
  weekStart: z.string().optional(),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const parsed = publishSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid publish payload", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { company } = await getActiveWorkspace();
    const weekStart = normalizeWeekStart(parsed.data.weekStart);
    const weekEnd = addDaysISO(weekStart, 6);
    const db = getDb();

    const updated = await db
      .update(shifts)
      .set({ isPublished: true, updatedAt: new Date() })
      .where(
        and(
          eq(shifts.companyId, company.id),
          eq(shifts.isPublished, false),
          gte(shifts.shiftDate, weekStart),
          lte(shifts.shiftDate, weekEnd)
        )
      )
      .returning();

    return NextResponse.json({
      publishedCount: updated.length,
      weekStart,
      weekEnd,
      publicUrl: `/published/${company.slug}?weekStart=${weekStart}`,
    });
  } catch (err) {
    console.error("POST /api/schedule/publish error:", err);
    return NextResponse.json({ error: "Failed to publish shifts" }, { status: 500 });
  }
}
