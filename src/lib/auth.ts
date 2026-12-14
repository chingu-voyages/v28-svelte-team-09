import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { companies, type Company } from "@/db/schema";
import { DEMO_COMPANY_SLUG, seedDemoWorkspace } from "./demo-seed";

export const SESSION_COOKIE_NAME = "dshift_session";

function getSecretKey(): Uint8Array {
  const secret = process.env.AUTH_SECRET ?? "dshift-dev-fallback-secret-change-in-prod";
  return new TextEncoder().encode(secret);
}

export interface SafeCompany {
  id: number;
  slug: string;
  companyName: string;
  managerName: string;
  email: string;
  weeklyBudgetCents: number;
  isDemo: boolean;
  createdAt: string;
}

export function serializeCompany(company: Company): SafeCompany {
  return {
    id: company.id,
    slug: company.slug,
    companyName: company.companyName,
    managerName: company.managerName,
    email: company.email,
    weeklyBudgetCents: company.weeklyBudgetCents,
    isDemo: company.isDemo,
    createdAt:
      company.createdAt instanceof Date
        ? company.createdAt.toISOString()
        : String(company.createdAt),
  };
}

export async function createSessionToken(companyId: number): Promise<string> {
  return new SignJWT({ companyId })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("30d")
    .sign(getSecretKey());
}

export async function verifySessionToken(
  token: string
): Promise<{ companyId: number } | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    const companyId = Number(payload.companyId);
    if (!Number.isInteger(companyId) || companyId <= 0) {
      return null;
    }
    return { companyId };
  } catch {
    return null;
  }
}

export async function setSessionCookie(companyId: number): Promise<void> {
  const token = await createSessionToken(companyId);
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

export interface ActiveWorkspaceContext {
  company: Company;
  isAuthenticatedSession: boolean;
}

/**
 * Resolves the active company workspace for any request:
 * 1. If a valid signed HttpOnly session cookie exists, returns that company.
 * 2. Otherwise seamlessly defaults to the seeded Polar Express Café demo workspace (zero login wall!).
 */
export async function getActiveWorkspace(): Promise<ActiveWorkspaceContext> {
  const db = getDb();
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;

  if (rawToken) {
    const parsed = await verifySessionToken(rawToken);
    if (parsed) {
      const [found] = await db
        .select()
        .from(companies)
        .where(eq(companies.id, parsed.companyId))
        .limit(1);
      if (found) {
        return { company: found, isAuthenticatedSession: true };
      }
    }
  }

  const [demo] = await db
    .select()
    .from(companies)
    .where(eq(companies.slug, DEMO_COMPANY_SLUG))
    .limit(1);

  if (demo) {
    return { company: demo, isAuthenticatedSession: false };
  }

  const seeded = await seedDemoWorkspace();
  return { company: seeded.company, isAuthenticatedSession: false };
}
