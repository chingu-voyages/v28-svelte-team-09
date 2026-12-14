export const AREA_COLOR_PRESETS = [
  { name: "Operational Teal", hex: "#0D9488" },
  { name: "Kitchen Ember", hex: "#EA580C" },
  { name: "Floor Cobalt", hex: "#2563EB" },
  { name: "Dispatch Violet", hex: "#7C3AED" },
  { name: "Inventory Indigo", hex: "#4F46E5" },
  { name: "Roastery Berry", hex: "#BE185D" },
  { name: "Bakery Emerald", hex: "#059669" },
  { name: "Draft Amber", hex: "#D97706" },
  { name: "Cold Brew Sky", hex: "#0284C7" },
  { name: "Steel Slate", hex: "#475569" },
] as const;

export const AVATAR_COLOR_PRESETS = [
  "#0D9488",
  "#EA580C",
  "#2563EB",
  "#7C3AED",
  "#BE185D",
  "#059669",
  "#0284C7",
  "#4F46E5",
] as const;

const WEEKDAYS_SHORT = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;
const WEEKDAYS_FULL = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
] as const;
const MONTHS_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

/** Returns YYYY-MM-DD in UTC for deterministic SSR/client week calculation. */
export function getTodayISO(referenceDate: Date = new Date()): string {
  const y = referenceDate.getUTCFullYear();
  const m = String(referenceDate.getUTCMonth() + 1).padStart(2, "0");
  const d = String(referenceDate.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** Parses YYYY-MM-DD safely to a UTC Date at noon (avoids DST shifts). */
export function parseISODate(iso: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) {
    return new Date();
  }
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  return new Date(Date.UTC(year, month, day, 12, 0, 0));
}

export function isValidISODate(value: string | null | undefined): value is string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = parseISODate(value);
  return getTodayISO(d) === value;
}

/** Returns Monday (YYYY-MM-DD) of the week containing the given ISO date. */
export function getMondayOfDateISO(isoDate: string): string {
  const d = parseISODate(isoDate);
  const dayOfWeek = d.getUTCDay(); // 0 = Sun, 1 = Mon, ... 6 = Sat
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  d.setUTCDate(d.getUTCDate() + diffToMonday);
  return getTodayISO(d);
}

export function getCurrentWeekStartISO(referenceDate: Date = new Date()): string {
  return getMondayOfDateISO(getTodayISO(referenceDate));
}

export function addDaysISO(isoDate: string, days: number): string {
  const d = parseISODate(isoDate);
  d.setUTCDate(d.getUTCDate() + days);
  return getTodayISO(d);
}

export interface WeekDayInfo {
  iso: string;
  weekdayShort: string;
  weekdayFull: string;
  dayNum: string;
  monthShort: string;
  isToday: boolean;
}

export function getWeekDays(weekStartISO: string, todayISO: string = getTodayISO()): WeekDayInfo[] {
  return Array.from({ length: 7 }, (_, i) => {
    const iso = addDaysISO(weekStartISO, i);
    const d = parseISODate(iso);
    return {
      iso,
      weekdayShort: WEEKDAYS_SHORT[i],
      weekdayFull: WEEKDAYS_FULL[i],
      dayNum: String(d.getUTCDate()),
      monthShort: MONTHS_SHORT[d.getUTCMonth()],
      isToday: iso === todayISO,
    };
  });
}

export function formatWeekRange(weekStartISO: string): string {
  const start = parseISODate(weekStartISO);
  const end = parseISODate(addDaysISO(weekStartISO, 6));
  const startMonth = MONTHS_SHORT[start.getUTCMonth()];
  const endMonth = MONTHS_SHORT[end.getUTCMonth()];
  const startDay = start.getUTCDate();
  const endDay = end.getUTCDate();
  const endYear = end.getUTCFullYear();

  if (startMonth === endMonth) {
    return `${startMonth} ${startDay} – ${endDay}, ${endYear}`;
  }
  return `${startMonth} ${startDay} – ${endMonth} ${endDay}, ${endYear}`;
}

export function parseTimeToMinutes(hhmm: string): number {
  const [hStr, mStr] = hhmm.split(":");
  const h = Number(hStr ?? 0);
  const m = Number(mStr ?? 0);
  return h * 60 + m;
}

/** Computes paid shift duration in hours (supports overnight shifts & unpaid breaks). */
export function computeShiftHours(
  startTime: string,
  endTime: string,
  breakMinutes: number = 0
): number {
  const start = parseTimeToMinutes(startTime);
  let end = parseTimeToMinutes(endTime);
  if (end <= start) {
    end += 24 * 60;
  }
  const netMinutes = Math.max(0, end - start - Math.max(0, breakMinutes));
  return Math.round((netMinutes / 60) * 100) / 100;
}

export function computeShiftCostCents(hours: number, hourlyWageCents: number): number {
  return Math.round(hours * hourlyWageCents);
}

export interface ShiftIntervalLike {
  id: number;
  employeeId: number | null;
  shiftDate: string;
  startTime: string;
  endTime: string;
}

/**
 * Returns the set of shift IDs that overlap another shift for the same employee on the same date.
 */
export function detectShiftConflicts(shiftList: ShiftIntervalLike[]): Set<number> {
  const conflicts = new Set<number>();
  const grouped = new Map<string, ShiftIntervalLike[]>();

  for (const s of shiftList) {
    if (s.employeeId === null) continue;
    const key = `${s.employeeId}:${s.shiftDate}`;
    const bucket = grouped.get(key);
    if (bucket) {
      bucket.push(s);
    } else {
      grouped.set(key, [s]);
    }
  }

  for (const bucket of grouped.values()) {
    if (bucket.length < 2) continue;
    const intervals = bucket.map((s) => {
      const start = parseTimeToMinutes(s.startTime);
      let end = parseTimeToMinutes(s.endTime);
      if (end <= start) end += 24 * 60;
      return { id: s.id, start, end };
    });

    for (let i = 0; i < intervals.length; i++) {
      for (let j = i + 1; j < intervals.length; j++) {
        const a = intervals[i];
        const b = intervals[j];
        if (a.start < b.end && b.start < a.end) {
          conflicts.add(a.id);
          conflicts.add(b.id);
        }
      }
    }
  }

  return conflicts;
}

export function formatCurrency(cents: number, includeCents = false): string {
  const dollars = cents / 100;
  const hasFraction = Math.abs(cents % 100) !== 0;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: includeCents || hasFraction ? 2 : 0,
    maximumFractionDigits: includeCents || hasFraction ? 2 : 0,
  }).format(dollars);
}

export function formatHours(hours: number): string {
  const rounded = Math.round(hours * 10) / 10;
  return Number.isInteger(rounded) ? `${rounded}.0h` : `${rounded.toFixed(1)}h`;
}

export function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function slugifyCompany(name: string): string {
  const base = name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
  return base || "workspace";
}
