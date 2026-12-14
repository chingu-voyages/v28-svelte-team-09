import bcrypt from "bcryptjs";
import { and, eq, gte, lte, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { areas, companies, employees, shifts, type Company } from "@/db/schema";
import { addDaysISO, getCurrentWeekStartISO } from "./schedule-utils";

export const DEMO_COMPANY_SLUG = "polar-express-cafe";

interface SeedShiftBlueprint {
  employeeName: string | null; // null = Vacant / Open Shift
  areaName: string;
  dayOffset: number; // 0 = Mon .. 6 = Sun
  startTime: string;
  endTime: string;
  breakMinutes: number;
  notes: string;
  isPublished: boolean;
}

export const DEMO_AREAS_BLUEPRINT = [
  { name: "Espresso Bar", colorHex: "#0D9488" },
  { name: "Kitchen Line", colorHex: "#EA580C" },
  { name: "Floor Service", colorHex: "#2563EB" },
  { name: "Delivery Dispatch", colorHex: "#7C3AED" },
] as const;

export const DEMO_EMPLOYEES_BLUEPRINT = [
  {
    name: "Elena Vance",
    roleTitle: "Lead Barista",
    email: "elena.vance@polarexpress.cafe",
    phone: "(503) 555-0142",
    address: "412 NW Glisan St, Portland, OR",
    hourlyWageCents: 2400,
    emergencyContactName: "Daniel Vance",
    emergencyContactPhone: "(503) 555-0191",
    avatarColor: "#0D9488",
  },
  {
    name: "Marcus Cole",
    roleTitle: "Line Chef",
    email: "marcus.cole@polarexpress.cafe",
    phone: "(503) 555-0188",
    address: "829 SE Hawthorne Blvd, Portland, OR",
    hourlyWageCents: 2600,
    emergencyContactName: "Tanya Cole",
    emergencyContactPhone: "(503) 555-0115",
    avatarColor: "#EA580C",
  },
  {
    name: "Sora Takahashi",
    roleTitle: "Floor Shift Lead",
    email: "sora.takahashi@polarexpress.cafe",
    phone: "(503) 555-0164",
    address: "1105 NE Alberta St, Portland, OR",
    hourlyWageCents: 2200,
    emergencyContactName: "Kenji Takahashi",
    emergencyContactPhone: "(503) 555-0132",
    avatarColor: "#2563EB",
  },
  {
    name: "Devon Patel",
    roleTitle: "Barista",
    email: "devon.patel@polarexpress.cafe",
    phone: "(503) 555-0129",
    address: "2340 SE Division St, Portland, OR",
    hourlyWageCents: 1900,
    emergencyContactName: "Meera Patel",
    emergencyContactPhone: "(503) 555-0170",
    avatarColor: "#0284C7",
  },
  {
    name: "Camille Laurent",
    roleTitle: "Pastry & Prep",
    email: "camille.laurent@polarexpress.cafe",
    phone: "(503) 555-0155",
    address: "618 NW 21st Ave, Portland, OR",
    hourlyWageCents: 2300,
    emergencyContactName: "Luc Laurent",
    emergencyContactPhone: "(503) 555-0149",
    avatarColor: "#BE185D",
  },
  {
    name: "Jordan Reyes",
    roleTitle: "Courier & Dispatch",
    email: "jordan.reyes@polarexpress.cafe",
    phone: "(503) 555-0177",
    address: "1455 N Mississippi Ave, Portland, OR",
    hourlyWageCents: 2000,
    emergencyContactName: "Rosa Reyes",
    emergencyContactPhone: "(503) 555-0160",
    avatarColor: "#7C3AED",
  },
] as const;

/**
 * Canonical weekly shift plan anchored by dayOffset (0 = Monday .. 6 = Sunday):
 * - Elena Vance: 36.0h (all published)
 * - Marcus Cole: 42.0h (triggers live OT >40h badge!)
 * - Sora Takahashi: 32.0h (published)
 * - Devon Patel: 24.0h (2 published + 2 unpublished drafts; Fri & Sat open for easy vacant shift assignment)
 * - Camille Laurent: 28.0h (3 published + 1 draft)
 * - Jordan Reyes: 20.0h (4 published; Tue, Thu, Sun open for creating new shift cleanly)
 * - Vacant / Open Shifts: 2 published open shifts (Fri Espresso Bar, Sat Floor Service)
 */
export const DEMO_SHIFTS_BLUEPRINT: SeedShiftBlueprint[] = [
  // Elena Vance — 36.0h
  {
    employeeName: "Elena Vance",
    areaName: "Espresso Bar",
    dayOffset: 0,
    startTime: "07:00",
    endTime: "15:30",
    breakMinutes: 30,
    notes: "Opening espresso dial-in & grinder calibration",
    isPublished: true,
  },
  {
    employeeName: "Elena Vance",
    areaName: "Espresso Bar",
    dayOffset: 1,
    startTime: "07:00",
    endTime: "15:30",
    breakMinutes: 30,
    notes: "Barista latte-art & pacing check-in",
    isPublished: true,
  },
  {
    employeeName: "Elena Vance",
    areaName: "Espresso Bar",
    dayOffset: 3,
    startTime: "07:00",
    endTime: "15:30",
    breakMinutes: 30,
    notes: "Single-origin tasting bar rotation",
    isPublished: true,
  },
  {
    employeeName: "Elena Vance",
    areaName: "Espresso Bar",
    dayOffset: 4,
    startTime: "07:00",
    endTime: "13:00",
    breakMinutes: 0,
    notes: "Friday morning commuter rush lead",
    isPublished: true,
  },
  {
    employeeName: "Elena Vance",
    areaName: "Espresso Bar",
    dayOffset: 5,
    startTime: "08:00",
    endTime: "14:00",
    breakMinutes: 0,
    notes: "Weekend brunch espresso bar lead",
    isPublished: true,
  },

  // Marcus Cole — 42.0h (Overtime >40h!)
  {
    employeeName: "Marcus Cole",
    areaName: "Kitchen Line",
    dayOffset: 0,
    startTime: "06:30",
    endTime: "15:30",
    breakMinutes: 30,
    notes: "Hot breakfast line & stock prep",
    isPublished: true,
  },
  {
    employeeName: "Marcus Cole",
    areaName: "Kitchen Line",
    dayOffset: 1,
    startTime: "06:30",
    endTime: "15:30",
    breakMinutes: 30,
    notes: "Seasonal tartine lunch specials",
    isPublished: true,
  },
  {
    employeeName: "Marcus Cole",
    areaName: "Kitchen Line",
    dayOffset: 2,
    startTime: "06:30",
    endTime: "15:30",
    breakMinutes: 30,
    notes: "Midweek produce delivery & cold prep",
    isPublished: true,
  },
  {
    employeeName: "Marcus Cole",
    areaName: "Kitchen Line",
    dayOffset: 3,
    startTime: "06:30",
    endTime: "15:30",
    breakMinutes: 30,
    notes: "Soup kettles & sandwich station",
    isPublished: true,
  },
  {
    employeeName: "Marcus Cole",
    areaName: "Kitchen Line",
    dayOffset: 4,
    startTime: "06:30",
    endTime: "15:00",
    breakMinutes: 30,
    notes: "Friday brunch prep — OT coverage approved",
    isPublished: true,
  },

  // Sora Takahashi — 32.0h
  {
    employeeName: "Sora Takahashi",
    areaName: "Floor Service",
    dayOffset: 1,
    startTime: "10:00",
    endTime: "18:30",
    breakMinutes: 30,
    notes: "Midday dining floor lead & POS close",
    isPublished: true,
  },
  {
    employeeName: "Sora Takahashi",
    areaName: "Floor Service",
    dayOffset: 2,
    startTime: "10:00",
    endTime: "18:30",
    breakMinutes: 30,
    notes: "Dining room pacing & retail shelf restock",
    isPublished: true,
  },
  {
    employeeName: "Sora Takahashi",
    areaName: "Floor Service",
    dayOffset: 4,
    startTime: "11:00",
    endTime: "19:30",
    breakMinutes: 30,
    notes: "Evening café service & closeout",
    isPublished: true,
  },
  {
    employeeName: "Sora Takahashi",
    areaName: "Floor Service",
    dayOffset: 6,
    startTime: "09:00",
    endTime: "17:30",
    breakMinutes: 30,
    notes: "Sunday brunch dining lead",
    isPublished: true,
  },

  // Devon Patel — 24.0h (2 published + 2 draft shifts)
  {
    employeeName: "Devon Patel",
    areaName: "Espresso Bar",
    dayOffset: 0,
    startTime: "13:00",
    endTime: "19:00",
    breakMinutes: 0,
    notes: "Afternoon pour-over & closing bar",
    isPublished: true,
  },
  {
    employeeName: "Devon Patel",
    areaName: "Espresso Bar",
    dayOffset: 2,
    startTime: "08:00",
    endTime: "14:00",
    breakMinutes: 0,
    notes: "Morning milk steaming & batch brew",
    isPublished: true,
  },
  {
    employeeName: "Devon Patel",
    areaName: "Espresso Bar",
    dayOffset: 3,
    startTime: "13:00",
    endTime: "19:00",
    breakMinutes: 0,
    notes: "Draft afternoon bar coverage",
    isPublished: false,
  },
  {
    employeeName: "Devon Patel",
    areaName: "Espresso Bar",
    dayOffset: 6,
    startTime: "08:00",
    endTime: "14:00",
    breakMinutes: 0,
    notes: "Pending Sunday opener confirmation",
    isPublished: false,
  },

  // Camille Laurent — 28.0h (3 published + 1 draft)
  {
    employeeName: "Camille Laurent",
    areaName: "Kitchen Line",
    dayOffset: 0,
    startTime: "05:30",
    endTime: "12:30",
    breakMinutes: 0,
    notes: "Early viennoiserie bake & pastry case",
    isPublished: true,
  },
  {
    employeeName: "Camille Laurent",
    areaName: "Kitchen Line",
    dayOffset: 2,
    startTime: "05:30",
    endTime: "12:30",
    breakMinutes: 0,
    notes: "Croissant lamination & seasonal tarts",
    isPublished: true,
  },
  {
    employeeName: "Camille Laurent",
    areaName: "Kitchen Line",
    dayOffset: 4,
    startTime: "05:30",
    endTime: "12:30",
    breakMinutes: 0,
    notes: "Weekend pastry dough prep",
    isPublished: true,
  },
  {
    employeeName: "Camille Laurent",
    areaName: "Kitchen Line",
    dayOffset: 5,
    startTime: "05:30",
    endTime: "12:30",
    breakMinutes: 0,
    notes: "Draft Saturday morning bake",
    isPublished: false,
  },

  // Jordan Reyes — 20.0h (Tue, Thu, Sun free)
  {
    employeeName: "Jordan Reyes",
    areaName: "Delivery Dispatch",
    dayOffset: 0,
    startTime: "08:00",
    endTime: "13:00",
    breakMinutes: 0,
    notes: "Downtown wholesale bean drops",
    isPublished: true,
  },
  {
    employeeName: "Jordan Reyes",
    areaName: "Delivery Dispatch",
    dayOffset: 2,
    startTime: "08:00",
    endTime: "13:00",
    breakMinutes: 0,
    notes: "Midweek office coffee subscriptions",
    isPublished: true,
  },
  {
    employeeName: "Jordan Reyes",
    areaName: "Delivery Dispatch",
    dayOffset: 4,
    startTime: "08:00",
    endTime: "13:00",
    breakMinutes: 0,
    notes: "Roastery supply run & pastry boxes",
    isPublished: true,
  },
  {
    employeeName: "Jordan Reyes",
    areaName: "Delivery Dispatch",
    dayOffset: 5,
    startTime: "09:00",
    endTime: "14:00",
    breakMinutes: 0,
    notes: "Weekend catering drop-offs",
    isPublished: true,
  },

  // Vacant / Open Shifts (2 open shifts ready to assign!)
  {
    employeeName: null,
    areaName: "Espresso Bar",
    dayOffset: 4,
    startTime: "14:00",
    endTime: "20:00",
    breakMinutes: 0,
    notes: "Open Friday afternoon espresso coverage",
    isPublished: true,
  },
  {
    employeeName: null,
    areaName: "Floor Service",
    dayOffset: 5,
    startTime: "09:00",
    endTime: "15:00",
    breakMinutes: 0,
    notes: "Open Saturday brunch patio & dining shift",
    isPublished: true,
  },
];

/**
 * Ensures the given weekStartISO has populated demo shifts for the demo company
 * ONLY when that exact week currently has 0 shifts.
 * Guarantees visitors years from now always land on a rich current-week schedule!
 */
export async function ensureDemoWeekPopulated(
  companyId: number,
  weekStartISO: string
): Promise<number> {
  const db = getDb();
  const weekEndISO = addDaysISO(weekStartISO, 6);

  const existingCountRows = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(shifts)
    .where(
      and(
        eq(shifts.companyId, companyId),
        gte(shifts.shiftDate, weekStartISO),
        lte(shifts.shiftDate, weekEndISO)
      )
    );

  const existingCount = existingCountRows[0]?.count ?? 0;
  if (existingCount > 0) {
    return 0;
  }

  const companyAreas = await db
    .select()
    .from(areas)
    .where(eq(areas.companyId, companyId));
  const companyEmployees = await db
    .select()
    .from(employees)
    .where(eq(employees.companyId, companyId));

  if (companyAreas.length === 0) {
    return 0;
  }

  const areaByName = new Map(companyAreas.map((a) => [a.name.toLowerCase(), a.id]));
  const empByName = new Map(companyEmployees.map((e) => [e.name.toLowerCase(), e.id]));
  const fallbackAreaId = companyAreas[0].id;

  const toInsert = DEMO_SHIFTS_BLUEPRINT.map((bp) => ({
    companyId,
    employeeId:
      bp.employeeName === null
        ? null
        : (empByName.get(bp.employeeName.toLowerCase()) ?? null),
    areaId: areaByName.get(bp.areaName.toLowerCase()) ?? fallbackAreaId,
    shiftDate: addDaysISO(weekStartISO, bp.dayOffset),
    startTime: bp.startTime,
    endTime: bp.endTime,
    breakMinutes: bp.breakMinutes,
    notes: bp.notes,
    isPublished: bp.isPublished,
  }));

  await db.insert(shifts).values(toInsert);
  return toInsert.length;
}

/**
 * Fully idempotent seed for the flagship Polar Express Café demo workspace.
 * Safe to run repeatedly — checks existing rows before inserting.
 */
export async function seedDemoWorkspace(): Promise<{
  company: Company;
  areasCount: number;
  employeesCount: number;
  shiftsCount: number;
}> {
  const db = getDb();

  let [company] = await db
    .select()
    .from(companies)
    .where(eq(companies.slug, DEMO_COMPANY_SLUG))
    .limit(1);

  if (!company) {
    const passwordHash = await bcrypt.hash("demo1234", 10);
    [company] = await db
      .insert(companies)
      .values({
        slug: DEMO_COMPANY_SLUG,
        companyName: "Polar Express Café",
        managerName: "Clara Bennett",
        email: "manager@polarexpress.cafe",
        passwordHash,
        weeklyBudgetCents: 460000,
        isDemo: true,
      })
      .returning();
  }

  // Ensure all 4 areas exist idempotently
  const existingAreas = await db
    .select()
    .from(areas)
    .where(eq(areas.companyId, company.id));
  const existingAreaNames = new Set(existingAreas.map((a) => a.name.toLowerCase()));

  for (const areaBp of DEMO_AREAS_BLUEPRINT) {
    if (!existingAreaNames.has(areaBp.name.toLowerCase())) {
      await db.insert(areas).values({
        companyId: company.id,
        name: areaBp.name,
        colorHex: areaBp.colorHex,
      });
    }
  }

  // Ensure all 6 employees exist idempotently
  const existingEmps = await db
    .select()
    .from(employees)
    .where(eq(employees.companyId, company.id));
  const existingEmpNames = new Set(existingEmps.map((e) => e.name.toLowerCase()));

  for (const empBp of DEMO_EMPLOYEES_BLUEPRINT) {
    if (!existingEmpNames.has(empBp.name.toLowerCase())) {
      await db.insert(employees).values({
        companyId: company.id,
        ...empBp,
      });
    }
  }

  // Ensure current week has populated shifts
  const currentWeekStart = getCurrentWeekStartISO();
  await ensureDemoWeekPopulated(company.id, currentWeekStart);

  // Return verified total counts
  const [areasRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(areas)
    .where(eq(areas.companyId, company.id));
  const [empsRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(employees)
    .where(eq(employees.companyId, company.id));
  const [shiftsRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(shifts)
    .where(eq(shifts.companyId, company.id));

  return {
    company,
    areasCount: areasRow?.count ?? 0,
    employeesCount: empsRow?.count ?? 0,
    shiftsCount: shiftsRow?.count ?? 0,
  };
}
