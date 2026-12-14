import { NextRequest, NextResponse } from "next/server";
import { getActiveWorkspace } from "@/lib/auth";
import { loadScheduleData } from "@/lib/workspace-data";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const { company, isAuthenticatedSession } = await getActiveWorkspace();
    const weekStart = request.nextUrl.searchParams.get("weekStart");
    const payload = await loadScheduleData(company, isAuthenticatedSession, weekStart);
    return NextResponse.json(payload);
  } catch (err) {
    console.error("GET /api/schedule error:", err);
    return NextResponse.json({ error: "Failed to load schedule" }, { status: 500 });
  }
}
