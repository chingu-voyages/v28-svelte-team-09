import { NextResponse } from "next/server";
import { getActiveWorkspace, serializeCompany } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { company, isAuthenticatedSession } = await getActiveWorkspace();
    return NextResponse.json({
      company: serializeCompany(company),
      isAuthenticatedSession,
    });
  } catch (err) {
    console.error("GET /api/auth/me error:", err);
    return NextResponse.json({ error: "Failed to resolve workspace" }, { status: 500 });
  }
}
