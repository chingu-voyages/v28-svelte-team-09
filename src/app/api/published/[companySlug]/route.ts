import { NextRequest, NextResponse } from "next/server";
import { loadPublishedScheduleData } from "@/lib/workspace-data";

export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ companySlug: string }> }
) {
  try {
    const { companySlug } = await context.params;
    const weekStart = request.nextUrl.searchParams.get("weekStart");
    const payload = await loadPublishedScheduleData(companySlug, weekStart);

    if (!payload) {
      return NextResponse.json({ error: "Published roster not found" }, { status: 404 });
    }

    return NextResponse.json(payload);
  } catch (err) {
    console.error("GET /api/published/[companySlug] error:", err);
    return NextResponse.json({ error: "Failed to load published roster" }, { status: 500 });
  }
}
