"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  ArrowLeft,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  Printer,
  ShieldCheck,
  Sparkles,
  User,
} from "lucide-react";
import { cn } from "@/lib/cn";
import {
  addDaysISO,
  computeShiftHours,
  formatHours,
  formatWeekRange,
  getCurrentWeekStartISO,
  getMondayOfDateISO,
  getWeekDays,
} from "@/lib/schedule-utils";
import type {
  AreaDTO,
  PublishedRosterPayload,
  ShiftDTO,
} from "@/lib/workspace-data";
import { DShiftLogo } from "./DShiftLogo";
import { StaffAvatar } from "./StaffAvatar";

interface PublishedRosterViewProps {
  initialData: PublishedRosterPayload;
}

export function PublishedRosterView({ initialData }: PublishedRosterViewProps) {
  const [data, setData] = useState<PublishedRosterPayload>(initialData);
  const [loadingWeek, setLoadingWeek] = useState(false);
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string>("all");
  const [selectedAreaId, setSelectedAreaId] = useState<number | null>(null);

  const weekDays = useMemo(
    () => getWeekDays(data.weekStart, data.todayISO),
    [data.weekStart, data.todayISO]
  );

  const initialDayIdx = useMemo(() => {
    const idx = weekDays.findIndex((d) => d.isToday);
    return idx >= 0 ? idx : 0;
  }, [weekDays]);

  const [mobileDayIndex, setMobileDayIndex] = useState(initialDayIdx);

  async function fetchWeek(targetDate: string) {
    setLoadingWeek(true);
    try {
      const normalized = getMondayOfDateISO(targetDate);
      const res = await fetch(
        `/api/published/${encodeURIComponent(data.company.slug)}?weekStart=${encodeURIComponent(normalized)}`,
        { cache: "no-store" }
      );
      if (!res.ok) return;
      const next: PublishedRosterPayload = await res.json();
      setData(next);
      const nextDays = getWeekDays(next.weekStart, next.todayISO);
      const idx = nextDays.findIndex((d) => d.isToday);
      setMobileDayIndex(idx >= 0 ? idx : 0);
    } finally {
      setLoadingWeek(false);
    }
  }

  const areaMap = useMemo(() => {
    const map = new Map<number, AreaDTO>();
    for (const a of data.areas) map.set(a.id, a);
    return map;
  }, [data.areas]);

  const visibleShifts = useMemo(() => {
    return data.shifts.filter((s) => {
      if (selectedAreaId !== null && s.areaId !== selectedAreaId) return false;
      return true;
    });
  }, [data.shifts, selectedAreaId]);

  const openShifts = useMemo(
    () => visibleShifts.filter((s) => s.employeeId === null),
    [visibleShifts]
  );

  const visibleEmployees = useMemo(() => {
    if (selectedEmployeeId === "all") return data.employees;
    const id = Number(selectedEmployeeId);
    return data.employees.filter((e) => e.id === id);
  }, [data.employees, selectedEmployeeId]);

  const employeeHoursMap = useMemo(() => {
    const map = new Map<number, number>();
    for (const s of data.shifts) {
      if (s.employeeId === null) continue;
      const h = computeShiftHours(s.startTime, s.endTime, s.breakMinutes);
      map.set(s.employeeId, Math.round(((map.get(s.employeeId) ?? 0) + h) * 100) / 100);
    }
    return map;
  }, [data.shifts]);

  function getCellShifts(employeeId: number, shiftDate: string): ShiftDTO[] {
    return visibleShifts.filter(
      (s) => s.employeeId === employeeId && s.shiftDate === shiftDate
    );
  }

  function renderReadOnlyShiftCard(shift: ShiftDTO) {
    const area = areaMap.get(shift.areaId);
    const color = area?.colorHex ?? "#0D9488";
    const hours = computeShiftHours(shift.startTime, shift.endTime, shift.breakMinutes);

    return (
      <div
        key={shift.id}
        className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 shadow-2xs"
        style={{
          borderLeftWidth: "4px",
          borderLeftColor: color,
        }}
      >
        <div className="flex items-center justify-between gap-1 font-mono text-[11px] tabular-nums">
          <span className="whitespace-nowrap font-semibold text-slate-900">
            {shift.startTime}–{shift.endTime}
          </span>
          <span className="shrink-0 whitespace-nowrap text-[10.5px] text-slate-500">
            {formatHours(hours)}
          </span>
        </div>
        <div className="mt-1">
          <span
            className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10.5px] font-semibold"
            style={{
              backgroundColor: `${color}16`,
              color,
            }}
          >
            <span
              className="h-1.5 w-1.5 rounded-full"
              style={{ backgroundColor: color }}
            />
            {area?.name ?? "Station"}
          </span>
        </div>
        {shift.notes && (
          <p className="mt-1 text-[11px] leading-snug text-slate-500">{shift.notes}</p>
        )}
      </div>
    );
  }

  const activeMobileDay = weekDays[mobileDayIndex] ?? weekDays[0];

  return (
    <div className="min-h-screen bg-[#F4F5F7]">
      {/* Read-Only Roster Top Bar */}
      <header className="border-b border-slate-800 bg-[#0F172A] text-white">
        <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <DShiftLogo tone="light" />
            <span className="hidden h-5 w-px bg-slate-700 sm:inline-block" />
            <div className="flex min-w-0 items-center gap-2">
              <span className="hidden truncate font-display text-sm font-bold text-white sm:inline sm:text-base">
                {data.company.companyName}
              </span>
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-teal-500/20 px-2 py-0.5 font-mono text-[10.5px] font-semibold text-teal-300 ring-1 ring-teal-500/40">
                <ShieldCheck className="h-3 w-3" />
                Published Roster
              </span>
            </div>
          </div>

          <div className="no-print flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:bg-slate-700 hover:text-white"
            >
              <Printer className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Print</span>
            </button>
            <Link
              href="/schedule"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-300 transition hover:bg-slate-800 hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Manager Board</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6">
        {/* Header & Controls */}
        <section className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
              {data.company.companyName} — Staff Schedule
            </h1>
            <p className="mt-0.5 text-xs text-slate-500">
              Read-only published schedule managed by{" "}
              <strong className="text-slate-700">{data.company.managerName}</strong>. Only
              confirmed published shifts are shown.
            </p>
          </div>

          {/* Week Switcher */}
          <div className="no-print flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center rounded-lg border border-slate-300 bg-white p-0.5 shadow-2xs">
              <button
                type="button"
                disabled={loadingWeek}
                onClick={() => void fetchWeek(addDaysISO(data.weekStart, -7))}
                className="rounded-md p-1.5 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                aria-label="Previous week"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                disabled={loadingWeek}
                onClick={() => void fetchWeek(getCurrentWeekStartISO())}
                className="rounded-md px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                This Week
              </button>
              <span className="inline-flex items-center gap-1.5 border-x border-slate-200 px-3 py-1 font-mono text-xs font-semibold text-slate-900">
                <Calendar className="h-3.5 w-3.5 text-teal-600" />
                {formatWeekRange(data.weekStart)}
              </span>
              <button
                type="button"
                disabled={loadingWeek}
                onClick={() => void fetchWeek(addDaysISO(data.weekStart, 7))}
                className="rounded-md p-1.5 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                aria-label="Next week"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </section>

        {/* Employee Self-Filter + Area Filter Bar */}
        <section className="no-print mb-4 flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs md:flex-row md:items-center md:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <label
              htmlFor="roster-employee-filter"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700"
            >
              <User className="h-3.5 w-3.5 text-teal-600" />
              Filter Staff:
            </label>
            <select
              id="roster-employee-filter"
              value={selectedEmployeeId}
              onChange={(e) => setSelectedEmployeeId(e.target.value)}
              className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            >
              <option value="all">All Staff ({data.employees.length})</option>
              {data.employees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.name} — {formatHours(employeeHoursMap.get(emp.id) ?? 0)}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedAreaId(null)}
              className={cn(
                "rounded-full border px-2.5 py-1 text-xs font-semibold transition",
                selectedAreaId === null
                  ? "border-slate-900 bg-slate-900 text-white"
                  : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
              )}
            >
              All Areas
            </button>
            {data.areas.map((area) => {
              const active = selectedAreaId === area.id;
              return (
                <button
                  key={area.id}
                  type="button"
                  onClick={() => setSelectedAreaId(active ? null : area.id)}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold transition",
                    active
                      ? "border-slate-900 bg-slate-900 text-white"
                      : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                  )}
                >
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: area.colorHex }}
                  />
                  {area.name}
                </button>
              );
            })}
          </div>
        </section>

        {/* Informational Open Shifts Available Banner (Read-Only) */}
        {openShifts.length > 0 && selectedEmployeeId === "all" && (
          <section className="mb-4 rounded-xl border border-amber-200 bg-amber-50/70 p-4">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-amber-600" />
                <h2 className="font-display text-sm font-bold text-amber-950">
                  Open Shifts Available ({openShifts.length})
                </h2>
              </div>
              <span className="text-xs text-amber-900/80">
                Contact {data.company.managerName} to pick up an open shift
              </span>
            </div>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {openShifts.map((s) => {
                const area = areaMap.get(s.areaId);
                const day = weekDays.find((d) => d.iso === s.shiftDate);
                return (
                  <div
                    key={s.id}
                    className="rounded-lg border border-amber-300/80 bg-white px-3 py-2 text-xs"
                    style={{
                      borderLeftWidth: "4px",
                      borderLeftColor: area?.colorHex ?? "#F59E0B",
                    }}
                  >
                    <div className="flex items-center justify-between font-mono font-semibold text-slate-900">
                      <span>
                        {day ? `${day.weekdayShort} ${day.monthShort} ${day.dayNum}` : s.shiftDate}
                      </span>
                      <span>
                        {s.startTime}–{s.endTime}
                      </span>
                    </div>
                    <p className="mt-0.5 font-semibold text-slate-700">
                      {area?.name ?? "Station"}
                    </p>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Desktop Read-Only Schedule Matrix */}
        <section className="hidden overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs md:block">
          <div className="ops-scroll overflow-x-auto">
            <table className="w-full min-w-[1200px] table-fixed border-collapse">
              <colgroup>
                <col className="w-[220px]" />
                {weekDays.map((day) => (
                  <col key={`pub-col-${day.iso}`} />
                ))}
              </colgroup>
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50">
                  <th className="sticky left-0 z-10 w-[220px] border-r border-slate-200 bg-slate-50 px-4 py-3 text-left font-display text-xs font-bold uppercase tracking-wider text-slate-600">
                    Team Member
                  </th>
                  {weekDays.map((day) => (
                    <th
                      key={day.iso}
                      className={cn(
                        "border-r border-slate-200 px-3 py-2.5 text-left last:border-r-0",
                        day.isToday
                          ? "border-t-2 border-t-[#0D9488] bg-teal-50/50"
                          : "bg-slate-50"
                      )}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-display text-xs font-bold uppercase tracking-wider text-slate-700">
                          {day.weekdayShort}
                        </span>
                        {day.isToday && (
                          <span className="rounded bg-[#0D9488] px-1.5 py-0.5 font-mono text-[9.5px] font-bold uppercase text-white">
                            Today
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 font-mono text-xs text-slate-500">
                        {day.monthShort} {day.dayNum}
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody>
                {visibleEmployees.map((emp) => {
                  const totalHrs = employeeHoursMap.get(emp.id) ?? 0;
                  return (
                    <tr
                      key={emp.id}
                      className="border-b border-slate-200 last:border-b-0"
                    >
                      <th className="sticky left-0 z-10 border-r border-slate-200 bg-white px-4 py-3 text-left align-top">
                        <div className="flex items-center gap-2.5">
                          <StaffAvatar
                            name={emp.name}
                            colorHex={emp.avatarColor}
                            size="md"
                          />
                          <div className="min-w-0">
                            <p className="truncate font-display text-sm font-bold text-slate-900">
                              {emp.name}
                            </p>
                            <p className="truncate text-[11px] text-slate-500">
                              {emp.roleTitle}
                            </p>
                            <span className="mt-1 inline-flex items-center gap-1 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-slate-700 tabular-nums">
                              <Clock className="h-3 w-3 text-teal-600" />
                              {formatHours(totalHrs)}
                            </span>
                          </div>
                        </div>
                      </th>

                      {weekDays.map((day) => {
                        const cellShifts = getCellShifts(emp.id, day.iso);
                        return (
                          <td
                            key={`${emp.id}:${day.iso}`}
                            className={cn(
                              "border-r border-slate-200/80 p-2 align-top last:border-r-0",
                              day.isToday && "bg-teal-50/20"
                            )}
                          >
                            {cellShifts.length === 0 ? (
                              <div className="flex min-h-[58px] items-center justify-center text-xs text-slate-300">
                                —
                              </div>
                            ) : (
                              <div className="flex flex-col gap-1.5">
                                {cellShifts.map(renderReadOnlyShiftCard)}
                              </div>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* Mobile Read-Only View */}
        <section className="space-y-3 md:hidden">
          <div className="grid grid-cols-7 gap-1 rounded-xl border border-slate-200 bg-white p-1.5 shadow-2xs">
            {weekDays.map((day, idx) => {
              const active = idx === mobileDayIndex;
              return (
                <button
                  key={day.iso}
                  type="button"
                  onClick={() => setMobileDayIndex(idx)}
                  className={cn(
                    "flex flex-col items-center rounded-lg py-1.5 text-center transition",
                    active
                      ? "bg-[#0F172A] text-white"
                      : day.isToday
                        ? "bg-teal-50 text-teal-900"
                        : "text-slate-600"
                  )}
                >
                  <span className="text-[10px] font-semibold uppercase">
                    {day.weekdayShort}
                  </span>
                  <span className="mt-0.5 font-mono text-xs font-bold">{day.dayNum}</span>
                </button>
              );
            })}
          </div>

          {activeMobileDay && (
            <div className="space-y-2.5">
              {visibleEmployees.map((emp) => {
                const dayShifts = getCellShifts(emp.id, activeMobileDay.iso);
                return (
                  <div
                    key={emp.id}
                    className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <StaffAvatar
                          name={emp.name}
                          colorHex={emp.avatarColor}
                          size="sm"
                        />
                        <div>
                          <p className="font-display text-sm font-bold text-slate-900">
                            {emp.name}
                          </p>
                          <p className="text-[11px] text-slate-500">{emp.roleTitle}</p>
                        </div>
                      </div>
                      <span className="font-mono text-xs font-semibold text-slate-600">
                        {formatHours(employeeHoursMap.get(emp.id) ?? 0)}/wk
                      </span>
                    </div>

                    {dayShifts.length === 0 ? (
                      <p className="mt-2 text-xs text-slate-400">
                        No published shift on {activeMobileDay.weekdayFull}.
                      </p>
                    ) : (
                      <div className="mt-2.5 space-y-2">
                        {dayShifts.map(renderReadOnlyShiftCard)}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
