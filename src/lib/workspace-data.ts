import { and, asc, eq, gte, lte, sql } from "drizzle-orm";
import { getDb } from "@/db";
import {
  areas,
  companies,
  employees,
  shifts,
  type Area,
  type Company,
  type Employee,
  type Shift,
} from "@/db/schema";
import { serializeCompany, type SafeCompany } from "./auth";
import { ensureDemoWeekPopulated } from "./demo-seed";
import {
  addDaysISO,
  computeShiftHours,
  getCurrentWeekStartISO,
  getMondayOfDateISO,
  getTodayISO,
  isValidISODate,
} from "./schedule-utils";

export interface AreaDTO {
  id: number;
  name: string;
  colorHex: string;
}

export interface EmployeeDTO {
  id: number;
  name: string;
  roleTitle: string;
  email: string;
  phone: string;
  address: string;
  hourlyWageCents: number;
  emergencyContactName: string;
  emergencyContactPhone: string;
  avatarColor: string;
}

export interface ShiftDTO {
  id: number;
  employeeId: number | null;
  areaId: number;
  shiftDate: string;
  startTime: string;
  endTime: string;
  breakMinutes: number;
  notes: string;
  isPublished: boolean;
}

export interface ScheduleDataPayload {
  company: SafeCompany;
  isAuthenticatedSession: boolean;
  weekStart: string;
  weekEnd: string;
  todayISO: string;
  areas: AreaDTO[];
  employees: EmployeeDTO[];
  shifts: ShiftDTO[];
}

export interface PublicRosterEmployeeDTO {
  id: number;
  name: string;
  roleTitle: string;
  avatarColor: string;
}

export interface PublishedRosterPayload {
  company: {
    slug: string;
    companyName: string;
    managerName: string;
    isDemo: boolean;
  };
  weekStart: string;
  weekEnd: string;
  todayISO: string;
  areas: AreaDTO[];
  employees: PublicRosterEmployeeDTO[];
  shifts: ShiftDTO[];
}

export interface EmployeeWithWeeklyStatsDTO extends EmployeeDTO {
  weeklyHours: number;
  weeklyShiftCount: number;
  weeklyEstimatedPayCents: number;
}

export interface AreaWithStatsDTO extends AreaDTO {
  totalShiftCount: number;
  weekShiftCount: number;
}

function serializeArea(a: Area): AreaDTO {
  return {
    id: a.id,
    name: a.name,
    colorHex: a.colorHex,
  };
}

function serializeEmployee(e: Employee): EmployeeDTO {
  return {
    id: e.id,
    name: e.name,
    roleTitle: e.roleTitle,
    email: e.email,
    phone: e.phone,
    address: e.address,
    hourlyWageCents: e.hourlyWageCents,
    emergencyContactName: e.emergencyContactName,
    emergencyContactPhone: e.emergencyContactPhone,
    avatarColor: e.avatarColor,
  };
}

function serializeShift(s: Shift): ShiftDTO {
  return {
    id: s.id,
    employeeId: s.employeeId,
    areaId: s.areaId,
    shiftDate: s.shiftDate,
    startTime: s.startTime,
    endTime: s.endTime,
    breakMinutes: s.breakMinutes,
    notes: s.notes,
    isPublished: s.isPublished,
  };
}

export function normalizeWeekStart(rawWeekStart?: string | null): string {
  if (isValidISODate(rawWeekStart)) {
    return getMondayOfDateISO(rawWeekStart);
  }
  return getCurrentWeekStartISO();
}

export async function loadScheduleData(
  company: Company,
  isAuthenticatedSession: boolean,
  rawWeekStart?: string | null
): Promise<ScheduleDataPayload> {
  const db = getDb();
  const todayISO = getTodayISO();
  const currentWeekStart = getCurrentWeekStartISO();
  const weekStart = normalizeWeekStart(rawWeekStart);
  const weekEnd = addDaysISO(weekStart, 6);

  // Dynamically anchor Polar Express Café demo schedule whenever viewing the current calendar week
  if (company.isDemo && weekStart === currentWeekStart) {
    await ensureDemoWeekPopulated(company.id, weekStart);
  }

  const [companyAreas, companyEmployees, weekShifts] = await Promise.all([
    db
      .select()
      .from(areas)
      .where(eq(areas.companyId, company.id))
      .orderBy(asc(areas.id)),
    db
      .select()
      .from(employees)
      .where(eq(employees.companyId, company.id))
      .orderBy(asc(employees.id)),
    db
      .select()
      .from(shifts)
      .where(
        and(
          eq(shifts.companyId, company.id),
          gte(shifts.shiftDate, weekStart),
          lte(shifts.shiftDate, weekEnd)
        )
      )
      .orderBy(asc(shifts.shiftDate), asc(shifts.startTime), asc(shifts.id)),
  ]);

  return {
    company: serializeCompany(company),
    isAuthenticatedSession,
    weekStart,
    weekEnd,
    todayISO,
    areas: companyAreas.map(serializeArea),
    employees: companyEmployees.map(serializeEmployee),
    shifts: weekShifts.map(serializeShift),
  };
}

export async function loadPublishedScheduleData(
  slug: string,
  rawWeekStart?: string | null
): Promise<PublishedRosterPayload | null> {
  const db = getDb();
  const [company] = await db
    .select()
    .from(companies)
    .where(eq(companies.slug, slug.toLowerCase()))
    .limit(1);

  if (!company) {
    return null;
  }

  const todayISO = getTodayISO();
  const currentWeekStart = getCurrentWeekStartISO();
  const weekStart = normalizeWeekStart(rawWeekStart);
  const weekEnd = addDaysISO(weekStart, 6);

  if (company.isDemo && weekStart === currentWeekStart) {
    await ensureDemoWeekPopulated(company.id, weekStart);
  }

  const [companyAreas, companyEmployees, publishedShifts] = await Promise.all([
    db
      .select()
      .from(areas)
      .where(eq(areas.companyId, company.id))
      .orderBy(asc(areas.id)),
    db
      .select()
      .from(employees)
      .where(eq(employees.companyId, company.id))
      .orderBy(asc(employees.id)),
    db
      .select()
      .from(shifts)
      .where(
        and(
          eq(shifts.companyId, company.id),
          eq(shifts.isPublished, true),
          gte(shifts.shiftDate, weekStart),
          lte(shifts.shiftDate, weekEnd)
        )
      )
      .orderBy(asc(shifts.shiftDate), asc(shifts.startTime), asc(shifts.id)),
  ]);

  return {
    company: {
      slug: company.slug,
      companyName: company.companyName,
      managerName: company.managerName,
      isDemo: company.isDemo,
    },
    weekStart,
    weekEnd,
    todayISO,
    areas: companyAreas.map(serializeArea),
    employees: companyEmployees.map((e) => ({
      id: e.id,
      name: e.name,
      roleTitle: e.roleTitle,
      avatarColor: e.avatarColor,
    })),
    shifts: publishedShifts.map(serializeShift),
  };
}

export async function loadPeopleData(
  company: Company
): Promise<{ weekStart: string; employees: EmployeeWithWeeklyStatsDTO[] }> {
  const db = getDb();
  const weekStart = getCurrentWeekStartISO();
  const weekEnd = addDaysISO(weekStart, 6);

  if (company.isDemo) {
    await ensureDemoWeekPopulated(company.id, weekStart);
  }

  const [companyEmployees, weekShifts] = await Promise.all([
    db
      .select()
      .from(employees)
      .where(eq(employees.companyId, company.id))
      .orderBy(asc(employees.id)),
    db
      .select()
      .from(shifts)
      .where(
        and(
          eq(shifts.companyId, company.id),
          gte(shifts.shiftDate, weekStart),
          lte(shifts.shiftDate, weekEnd)
        )
      ),
  ]);

  const hoursMap = new Map<number, { hours: number; count: number }>();
  for (const s of weekShifts) {
    if (s.employeeId === null) continue;
    const h = computeShiftHours(s.startTime, s.endTime, s.breakMinutes);
    const prev = hoursMap.get(s.employeeId) ?? { hours: 0, count: 0 };
    hoursMap.set(s.employeeId, {
      hours: Math.round((prev.hours + h) * 100) / 100,
      count: prev.count + 1,
    });
  }

  return {
    weekStart,
    employees: companyEmployees.map((e) => {
      const stat = hoursMap.get(e.id) ?? { hours: 0, count: 0 };
      return {
        ...serializeEmployee(e),
        weeklyHours: stat.hours,
        weeklyShiftCount: stat.count,
        weeklyEstimatedPayCents: Math.round(stat.hours * e.hourlyWageCents),
      };
    }),
  };
}

export async function loadAreasData(company: Company): Promise<AreaWithStatsDTO[]> {
  const db = getDb();
  const weekStart = getCurrentWeekStartISO();
  const weekEnd = addDaysISO(weekStart, 6);

  if (company.isDemo) {
    await ensureDemoWeekPopulated(company.id, weekStart);
  }

  const [companyAreas, totalCounts, weekCounts] = await Promise.all([
    db
      .select()
      .from(areas)
      .where(eq(areas.companyId, company.id))
      .orderBy(asc(areas.id)),
    db
      .select({
        areaId: shifts.areaId,
        count: sql<number>`count(*)::int`,
      })
      .from(shifts)
      .where(eq(shifts.companyId, company.id))
      .groupBy(shifts.areaId),
    db
      .select({
        areaId: shifts.areaId,
        count: sql<number>`count(*)::int`,
      })
      .from(shifts)
      .where(
        and(
          eq(shifts.companyId, company.id),
          gte(shifts.shiftDate, weekStart),
          lte(shifts.shiftDate, weekEnd)
        )
      )
      .groupBy(shifts.areaId),
  ]);

  const totalMap = new Map(totalCounts.map((r) => [r.areaId, r.count]));
  const weekMap = new Map(weekCounts.map((r) => [r.areaId, r.count]));

  return companyAreas.map((a) => ({
    ...serializeArea(a),
    totalShiftCount: totalMap.get(a.id) ?? 0,
    weekShiftCount: weekMap.get(a.id) ?? 0,
  }));
}
