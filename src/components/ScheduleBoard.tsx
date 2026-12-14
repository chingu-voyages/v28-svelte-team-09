"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  DollarSign,
  GripVertical,
  Layers,
  Plus,
  Send,
  Sparkles,
  UserPlus,
} from "lucide-react";
import { cn } from "@/lib/cn";
import {
  addDaysISO,
  computeShiftCostCents,
  computeShiftHours,
  detectShiftConflicts,
  formatCurrency,
  formatHours,
  formatWeekRange,
  getCurrentWeekStartISO,
  getMondayOfDateISO,
  getWeekDays,
} from "@/lib/schedule-utils";
import type {
  AreaDTO,
  EmployeeDTO,
  ScheduleDataPayload,
  ShiftDTO,
} from "@/lib/workspace-data";
import { OpsNavbar } from "./OpsNavbar";
import { PublishModal } from "./PublishModal";
import { ShiftModal, type ShiftModalSeed } from "./ShiftModal";
import { StaffAvatar } from "./StaffAvatar";

interface ScheduleBoardProps {
  initialData: ScheduleDataPayload;
}

export function ScheduleBoard({ initialData }: ScheduleBoardProps) {
  const [data, setData] = useState<ScheduleDataPayload>(initialData);
  const [loadingWeek, setLoadingWeek] = useState(false);
  const [selectedAreaId, setSelectedAreaId] = useState<number | null>(null);
  const [draftsOnly, setDraftsOnly] = useState(false);
  const [shiftModalSeed, setShiftModalSeed] = useState<ShiftModalSeed | null>(null);
  const [publishModalOpen, setPublishModalOpen] = useState(false);
  const [draggingShiftId, setDraggingShiftId] = useState<number | null>(null);
  const [dragOverCellKey, setDragOverCellKey] = useState<string | null>(null);
  const [toast, setToast] = useState<{ message: string; tone: "teal" | "amber" | "red" } | null>(
    null
  );

  // Mobile day index (defaults to Today if inside visible week, otherwise Monday)
  const weekDays = useMemo(
    () => getWeekDays(data.weekStart, data.todayISO),
    [data.weekStart, data.todayISO]
  );

  const initialDayIdx = useMemo(() => {
    const idx = weekDays.findIndex((d) => d.isToday);
    return idx >= 0 ? idx : 0;
  }, [weekDays]);

  const [mobileDayIndex, setMobileDayIndex] = useState<number>(initialDayIdx);

  function showToast(message: string, tone: "teal" | "amber" | "red" = "teal") {
    setToast({ message, tone });
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 3200);
  }

  async function fetchWeek(targetWeekStart: string) {
    setLoadingWeek(true);
    try {
      const normalized = getMondayOfDateISO(targetWeekStart);
      const res = await fetch(`/api/schedule?weekStart=${encodeURIComponent(normalized)}`, {
        cache: "no-store",
      });
      if (!res.ok) throw new Error("Failed to load week");
      const nextData: ScheduleDataPayload = await res.json();
      setData(nextData);
      const nextDays = getWeekDays(nextData.weekStart, nextData.todayISO);
      const todayIdx = nextDays.findIndex((d) => d.isToday);
      setMobileDayIndex(todayIdx >= 0 ? todayIdx : 0);
      if (typeof window !== "undefined") {
        const url = new URL(window.location.href);
        url.searchParams.set("weekStart", nextData.weekStart);
        window.history.replaceState({}, "", url.toString());
      }
    } catch {
      showToast("Unable to load selected week", "red");
    } finally {
      setLoadingWeek(false);
    }
  }

  const areaMap = useMemo(() => {
    const map = new Map<number, AreaDTO>();
    for (const a of data.areas) map.set(a.id, a);
    return map;
  }, [data.areas]);

  const employeeMap = useMemo(() => {
    const map = new Map<number, EmployeeDTO>();
    for (const e of data.employees) map.set(e.id, e);
    return map;
  }, [data.employees]);

  // Conflict detection runs across ALL shifts in the week regardless of active filter
  const conflictShiftIds = useMemo(
    () => detectShiftConflicts(data.shifts),
    [data.shifts]
  );

  // Per-employee weekly totals (always reflect all shifts in the week so OT & labor cost stay accurate)
  const employeeStats = useMemo(() => {
    const stats = new Map<number, { hours: number; costCents: number; count: number }>();
    for (const emp of data.employees) {
      stats.set(emp.id, { hours: 0, costCents: 0, count: 0 });
    }
    for (const s of data.shifts) {
      if (s.employeeId === null) continue;
      const emp = employeeMap.get(s.employeeId);
      if (!emp) continue;
      const hours = computeShiftHours(s.startTime, s.endTime, s.breakMinutes);
      const costCents = computeShiftCostCents(hours, emp.hourlyWageCents);
      const prev = stats.get(emp.id) ?? { hours: 0, costCents: 0, count: 0 };
      stats.set(emp.id, {
        hours: Math.round((prev.hours + hours) * 100) / 100,
        costCents: prev.costCents + costCents,
        count: prev.count + 1,
      });
    }
    return stats;
  }, [data.employees, data.shifts, employeeMap]);

  // Overall Weekly KPIs
  const kpis = useMemo(() => {
    let assignedHours = 0;
    let openHours = 0;
    let laborCostCents = 0;
    let openShiftsCount = 0;
    let draftShiftsCount = 0;
    const draftEmployeeIds = new Set<number>();

    for (const s of data.shifts) {
      const h = computeShiftHours(s.startTime, s.endTime, s.breakMinutes);
      if (!s.isPublished) {
        draftShiftsCount++;
        if (s.employeeId !== null) draftEmployeeIds.add(s.employeeId);
      }
      if (s.employeeId === null) {
        openShiftsCount++;
        openHours += h;
      } else {
        assignedHours += h;
        const emp = employeeMap.get(s.employeeId);
        if (emp) {
          laborCostCents += computeShiftCostCents(h, emp.hourlyWageCents);
        }
      }
    }

    let overtimeEmployeesCount = 0;
    for (const st of employeeStats.values()) {
      if (st.hours > 40) overtimeEmployeesCount++;
    }

    const budgetCents = data.company.weeklyBudgetCents;
    const budgetPercent =
      budgetCents > 0 ? Math.round((laborCostCents / budgetCents) * 100) : 0;

    return {
      assignedHours: Math.round(assignedHours * 100) / 100,
      openHours: Math.round(openHours * 100) / 100,
      laborCostCents,
      openShiftsCount,
      draftShiftsCount,
      draftAffectedStaffCount: draftEmployeeIds.size,
      overtimeEmployeesCount,
      conflictCount: conflictShiftIds.size,
      budgetPercent,
      totalPublishedCount: data.shifts.length - draftShiftsCount,
    };
  }, [
    data.shifts,
    data.company.weeklyBudgetCents,
    employeeMap,
    employeeStats,
    conflictShiftIds,
  ]);

  // Visible shifts after Area + Drafts filter
  const visibleShifts = useMemo(() => {
    return data.shifts.filter((s) => {
      if (selectedAreaId !== null && s.areaId !== selectedAreaId) return false;
      if (draftsOnly && s.isPublished) return false;
      return true;
    });
  }, [data.shifts, selectedAreaId, draftsOnly]);

  // Area shift counts for filter pills
  const areaShiftCounts = useMemo(() => {
    const map = new Map<number, number>();
    for (const s of data.shifts) {
      map.set(s.areaId, (map.get(s.areaId) ?? 0) + 1);
    }
    return map;
  }, [data.shifts]);

  // Daily totals footer row
  const dailyTotals = useMemo(() => {
    const map = new Map<string, { hours: number; staffIds: Set<number>; openCount: number }>();
    for (const day of weekDays) {
      map.set(day.iso, { hours: 0, staffIds: new Set(), openCount: 0 });
    }
    for (const s of visibleShifts) {
      const entry = map.get(s.shiftDate);
      if (!entry) continue;
      const h = computeShiftHours(s.startTime, s.endTime, s.breakMinutes);
      if (s.employeeId === null) {
        entry.openCount += 1;
      } else {
        entry.hours = Math.round((entry.hours + h) * 100) / 100;
        entry.staffIds.add(s.employeeId);
      }
    }
    return map;
  }, [visibleShifts, weekDays]);

  function getCellShifts(employeeId: number | null, shiftDate: string): ShiftDTO[] {
    return visibleShifts.filter(
      (s) => s.employeeId === employeeId && s.shiftDate === shiftDate
    );
  }

  async function moveShift(
    shiftId: number,
    targetEmployeeId: number | null,
    targetDate: string
  ) {
    const existing = data.shifts.find((s) => s.id === shiftId);
    if (!existing) return;
    if (existing.employeeId === targetEmployeeId && existing.shiftDate === targetDate) {
      return;
    }

    const previousShifts = data.shifts;
    const optimisticShifts = data.shifts.map((s) =>
      s.id === shiftId
        ? { ...s, employeeId: targetEmployeeId, shiftDate: targetDate }
        : s
    );
    setData((prev) => ({ ...prev, shifts: optimisticShifts }));

    try {
      const res = await fetch(`/api/shifts/${shiftId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          employeeId: targetEmployeeId,
          shiftDate: targetDate,
        }),
      });
      if (!res.ok) throw new Error("Failed to move shift");
      const json = await res.json();
      setData((prev) => ({
        ...prev,
        shifts: prev.shifts.map((s) => (s.id === shiftId ? json.shift : s)),
      }));
      const targetName =
        targetEmployeeId === null
          ? "Vacant / Open Shifts"
          : (employeeMap.get(targetEmployeeId)?.name ?? "staff member");
      showToast(`Shift assigned to ${targetName} (${targetDate})`, "teal");
    } catch {
      setData((prev) => ({ ...prev, shifts: previousShifts }));
      showToast("Failed to save shift reassignment", "red");
    }
  }

  function handleDragStart(e: React.DragEvent, shiftId: number) {
    setDraggingShiftId(shiftId);
    e.dataTransfer.setData("text/plain", String(shiftId));
    e.dataTransfer.effectAllowed = "move";
  }

  function handleDragOverCell(e: React.DragEvent, cellKey: string) {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    if (dragOverCellKey !== cellKey) {
      setDragOverCellKey(cellKey);
    }
  }

  function handleDropOnCell(
    e: React.DragEvent,
    targetEmployeeId: number | null,
    targetDate: string
  ) {
    e.preventDefault();
    const rawId = e.dataTransfer.getData("text/plain") || String(draggingShiftId ?? "");
    const shiftId = Number(rawId);
    setDraggingShiftId(null);
    setDragOverCellKey(null);
    if (Number.isInteger(shiftId) && shiftId > 0) {
      void moveShift(shiftId, targetEmployeeId, targetDate);
    }
  }

  function handleShiftSaved(saved: ShiftDTO, isNew: boolean) {
    setData((prev) => {
      const inVisibleWeek =
        saved.shiftDate >= prev.weekStart && saved.shiftDate <= prev.weekEnd;
      if (!inVisibleWeek) {
        return {
          ...prev,
          shifts: prev.shifts.filter((s) => s.id !== saved.id),
        };
      }
      if (isNew) {
        return { ...prev, shifts: [...prev.shifts, saved] };
      }
      return {
        ...prev,
        shifts: prev.shifts.map((s) => (s.id === saved.id ? saved : s)),
      };
    });
    showToast(
      isNew
        ? saved.isPublished
          ? "Shift created and published"
          : "Draft shift saved"
        : "Shift updated",
      saved.isPublished ? "teal" : "amber"
    );
  }

  function handleShiftDeleted(deletedId: number) {
    setData((prev) => ({
      ...prev,
      shifts: prev.shifts.filter((s) => s.id !== deletedId),
    }));
    showToast("Shift deleted", "amber");
  }

  function handleWeekPublished(count: number) {
    setData((prev) => ({
      ...prev,
      shifts: prev.shifts.map((s) => ({ ...s, isPublished: true })),
    }));
    showToast(
      `Published ${count} draft ${count === 1 ? "shift" : "shifts"} to public roster`,
      "teal"
    );
  }

  function renderShiftTile(shift: ShiftDTO, isVacant: boolean) {
    const area = areaMap.get(shift.areaId);
    const areaColor = area?.colorHex ?? "#0D9488";
    const hours = computeShiftHours(shift.startTime, shift.endTime, shift.breakMinutes);
    const hasConflict = conflictShiftIds.has(shift.id);
    const isDraft = !shift.isPublished;
    const isDragging = draggingShiftId === shift.id;

    return (
      <div
        key={shift.id}
        draggable
        onDragStart={(e) => handleDragStart(e, shift.id)}
        onDragEnd={() => {
          setDraggingShiftId(null);
          setDragOverCellKey(null);
        }}
        data-shift-id={shift.id}
        className={cn(
          "group relative cursor-grab rounded-lg text-left transition active:cursor-grabbing",
          isDragging && "opacity-40 scale-[0.98]",
          hasConflict
            ? "border-2 border-red-500 bg-red-50/90 shadow-xs"
            : isDraft
              ? "border-2 border-dashed border-amber-400 bg-amber-50/90 hover:border-amber-500 hover:bg-amber-50"
              : isVacant
                ? "border border-amber-300 bg-white shadow-xs hover:border-amber-500 hover:shadow-sm"
                : "border border-slate-200/90 bg-white shadow-xs hover:border-slate-300 hover:shadow-sm"
        )}
        style={{
          borderLeftWidth: "4px",
          borderLeftStyle: "solid",
          borderLeftColor: hasConflict ? "#DC2626" : areaColor,
        }}
      >
        <button
          type="button"
          onClick={() => setShiftModalSeed({ mode: "edit", shift })}
          className="block w-full rounded-lg px-2 py-2 text-left focus:outline-none focus:ring-2 focus:ring-teal-500/40"
        >
          <div className="flex items-center justify-between gap-1">
            <span className="whitespace-nowrap font-mono text-[11px] font-semibold tracking-tight text-slate-900 tabular-nums">
              {shift.startTime}–{shift.endTime}
            </span>
            <div className="flex shrink-0 items-center gap-0.5">
              <span className="whitespace-nowrap font-mono text-[10.5px] font-medium text-slate-500 tabular-nums">
                {formatHours(hours)}
              </span>
              <GripVertical className="h-3 w-3 shrink-0 text-slate-300 transition group-hover:text-slate-500" />
            </div>
          </div>

          <div className="mt-1 flex flex-wrap items-center gap-1">
            <span
              className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10.5px] font-semibold leading-none"
              style={{
                backgroundColor: `${areaColor}16`,
                color: areaColor,
              }}
            >
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: areaColor }}
              />
              {area?.name ?? "Station"}
            </span>

            {isDraft && (
              <span className="rounded bg-amber-200/90 px-1.5 py-0.5 font-mono text-[9.5px] font-bold uppercase tracking-wider text-amber-950">
                Draft
              </span>
            )}

            {hasConflict && (
              <span className="inline-flex items-center gap-0.5 rounded bg-red-600 px-1.5 py-0.5 font-mono text-[9.5px] font-bold uppercase tracking-wider text-white">
                <AlertTriangle className="h-2.5 w-2.5" />
                Conflict
              </span>
            )}
          </div>

          {shift.notes && (
            <p className="mt-1 line-clamp-1 text-[11px] text-slate-500">{shift.notes}</p>
          )}
        </button>

        {/* Quick 1-click Assign bar directly on Vacant / Open shifts (accessible & mobile parity!) */}
        {isVacant && data.employees.length > 0 && (
          <div className="border-t border-amber-200/80 bg-amber-50/70 px-2 py-1.5 rounded-b-md">
            <label className="sr-only" htmlFor={`quick-assign-${shift.id}`}>
              Quick assign open shift
            </label>
            <select
              id={`quick-assign-${shift.id}`}
              aria-label={`Assign open ${area?.name ?? "shift"} on ${shift.shiftDate}`}
              defaultValue=""
              onClick={(e) => e.stopPropagation()}
              onChange={(e) => {
                const empId = Number(e.target.value);
                if (empId > 0) {
                  void moveShift(shift.id, empId, shift.shiftDate);
                }
              }}
              className="w-full min-w-0 truncate cursor-pointer rounded border border-amber-300 bg-white px-1.5 py-1 text-[11px] font-semibold text-amber-950 focus:border-teal-600 focus:outline-none focus:ring-1 focus:ring-teal-600"
            >
              <option value="" disabled>
                + Assign to staff...
              </option>
              {data.employees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.name}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>
    );
  }

  const activeMobileDay = weekDays[mobileDayIndex] ?? weekDays[0];

  return (
    <div className="min-h-screen bg-[#F4F5F7]">
      <OpsNavbar
        company={data.company}
        isAuthenticatedSession={data.isAuthenticatedSession}
        onWorkspaceChanged={() => void fetchWeek(data.weekStart)}
      />

      <main className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6">
        {/* Top Operations Command Strip */}
        <section className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
                Weekly Shift Schedule
              </h1>
              <span className="rounded-md border border-slate-200 bg-white px-2 py-0.5 font-mono text-xs font-medium text-slate-600">
                {data.company.companyName}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              Drag shifts across staff or days, click any cell to add, and publish when ready
              for the live staff roster.
            </p>
          </div>

          {/* Week Navigator + Primary Actions */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center rounded-lg border border-slate-300 bg-white p-0.5 shadow-2xs">
              <button
                type="button"
                disabled={loadingWeek}
                onClick={() => void fetchWeek(addDaysISO(data.weekStart, -7))}
                className="rounded-md p-1.5 text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 disabled:opacity-50"
                aria-label="Previous week"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>

              <button
                type="button"
                disabled={loadingWeek}
                onClick={() => void fetchWeek(getCurrentWeekStartISO())}
                className="rounded-md px-2.5 py-1 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 hover:text-slate-900"
              >
                This Week
              </button>

              <label className="relative inline-flex cursor-pointer items-center gap-1.5 rounded-md border-x border-slate-200 px-3 py-1 font-mono text-xs font-semibold text-slate-900 hover:bg-slate-50">
                <Calendar className="h-3.5 w-3.5 text-teal-600" />
                <span>{formatWeekRange(data.weekStart)}</span>
                <input
                  type="date"
                  aria-label="Jump to week containing date"
                  value={data.weekStart}
                  onChange={(e) => {
                    if (e.target.value) void fetchWeek(e.target.value);
                  }}
                  className="absolute inset-0 cursor-pointer opacity-0"
                />
              </label>

              <button
                type="button"
                disabled={loadingWeek}
                onClick={() => void fetchWeek(addDaysISO(data.weekStart, 7))}
                className="rounded-md p-1.5 text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 disabled:opacity-50"
                aria-label="Next week"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={() =>
                setShiftModalSeed({
                  mode: "create",
                  employeeId: null,
                  shiftDate: data.weekStart,
                  areaId: selectedAreaId ?? data.areas[0]?.id,
                })
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 shadow-2xs transition hover:border-slate-400 hover:bg-slate-50"
            >
              <Plus className="h-4 w-4 text-teal-600" />
              Add Shift
            </button>

            <button
              type="button"
              onClick={() => setPublishModalOpen(true)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold shadow-xs transition",
                kpis.draftShiftsCount > 0
                  ? "bg-[#0D9488] text-white hover:bg-[#0F766E]"
                  : "border border-teal-300 bg-teal-50 text-teal-800 hover:bg-teal-100"
              )}
            >
              {kpis.draftShiftsCount > 0 ? (
                <>
                  <Send className="h-3.5 w-3.5" />
                  Publish Shifts
                  <span className="ml-0.5 rounded-full bg-amber-400 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-950 tabular-nums">
                    {kpis.draftShiftsCount}
                  </span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5 text-teal-600" />
                  All Published
                </>
              )}
            </button>
          </div>
        </section>

        {/* 4-Card Live Operations KPI Strip */}
        <section
          aria-label="Weekly operations metrics"
          className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4"
        >
          {/* Scheduled Hours */}
          <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Scheduled Hours
              </span>
              <Clock className="h-4 w-4 text-teal-600" />
            </div>
            <div className="mt-1.5 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <span
                data-testid="kpi-scheduled-hours"
                className="font-mono text-2xl font-bold tracking-tight text-slate-900 tabular-nums"
              >
                {formatHours(kpis.assignedHours)}
              </span>
              {kpis.openHours > 0 && (
                <span className="whitespace-nowrap font-mono text-xs font-medium text-amber-700 tabular-nums">
                  +{formatHours(kpis.openHours)} open
                </span>
              )}
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
              <span>{data.employees.length} active staff</span>
              {kpis.overtimeEmployeesCount > 0 && (
                <span className="inline-flex items-center gap-0.5 rounded bg-red-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-red-700">
                  <AlertTriangle className="h-2.5 w-2.5" />
                  {kpis.overtimeEmployeesCount} OT Alert
                </span>
              )}
              {kpis.conflictCount > 0 && (
                <span className="inline-flex items-center gap-0.5 rounded bg-red-600 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
                  {kpis.conflictCount} Conflict
                </span>
              )}
            </div>
          </div>

          {/* Estimated Labor Cost */}
          <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Est. Labor Cost
              </span>
              <DollarSign className="h-4 w-4 text-teal-600" />
            </div>
            <div className="mt-1.5 flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
              <span
                data-testid="kpi-labor-cost"
                className="font-mono text-2xl font-bold tracking-tight text-slate-900 tabular-nums"
              >
                {formatCurrency(kpis.laborCostCents)}
              </span>
              <span className="whitespace-nowrap font-mono text-[11px] font-medium text-slate-500 tabular-nums">
                / {formatCurrency(data.company.weeklyBudgetCents)}
              </span>
            </div>
            <div className="mt-2">
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className={cn(
                    "h-full rounded-full transition-all duration-300",
                    kpis.budgetPercent > 100
                      ? "bg-red-600"
                      : kpis.budgetPercent > 88
                        ? "bg-amber-500"
                        : "bg-teal-600"
                  )}
                  style={{ width: `${Math.min(100, kpis.budgetPercent)}%` }}
                />
              </div>
              <p className="mt-1 font-mono text-[10.5px] text-slate-500 tabular-nums">
                {kpis.budgetPercent}% of weekly labor budget
              </p>
            </div>
          </div>

          {/* Open / Vacant Shifts */}
          <div
            className={cn(
              "rounded-xl border p-3.5 shadow-2xs",
              kpis.openShiftsCount > 0
                ? "border-amber-200 bg-amber-50/50"
                : "border-slate-200 bg-white"
            )}
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Open Shifts
              </span>
              <Sparkles
                className={cn(
                  "h-4 w-4",
                  kpis.openShiftsCount > 0 ? "text-amber-500" : "text-teal-600"
                )}
              />
            </div>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span
                data-testid="kpi-open-shifts"
                className={cn(
                  "font-mono text-2xl font-bold tracking-tight tabular-nums",
                  kpis.openShiftsCount > 0 ? "text-amber-900" : "text-slate-900"
                )}
              >
                {kpis.openShiftsCount}
              </span>
              <span className="text-xs font-medium text-slate-600">
                {kpis.openShiftsCount === 0 ? "All covered" : "unassigned"}
              </span>
            </div>
            <p className="mt-1.5 text-[11px] text-slate-500">
              {kpis.openShiftsCount > 0
                ? "Drag onto staff or use quick-assign"
                : "Every shift has a confirmed assignee"}
            </p>
          </div>

          {/* Unpublished Drafts */}
          <div
            className={cn(
              "rounded-xl border p-3.5 shadow-2xs",
              kpis.draftShiftsCount > 0
                ? "border-amber-200 bg-white"
                : "border-teal-200 bg-teal-50/40"
            )}
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Unpublished Drafts
              </span>
              <Send
                className={cn(
                  "h-4 w-4",
                  kpis.draftShiftsCount > 0 ? "text-amber-500" : "text-teal-600"
                )}
              />
            </div>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span
                data-testid="kpi-draft-shifts"
                className={cn(
                  "font-mono text-2xl font-bold tracking-tight tabular-nums",
                  kpis.draftShiftsCount > 0 ? "text-amber-700" : "text-teal-800"
                )}
              >
                {kpis.draftShiftsCount}
              </span>
              <span className="text-xs font-medium text-slate-600">
                {kpis.draftShiftsCount === 0 ? "Roster live" : "pending publish"}
              </span>
            </div>
            <p className="mt-1.5 text-[11px] text-slate-500">
              {kpis.draftShiftsCount > 0
                ? "Hidden from staff until published"
                : `${kpis.totalPublishedCount} shifts live on public roster`}
            </p>
          </div>
        </section>

        {/* Unpublished Drafts Banner */}
        {kpis.draftShiftsCount > 0 && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs text-amber-950 shadow-2xs">
            <div className="flex items-start gap-2 sm:items-center">
              <span className="mt-1 inline-flex h-2 w-2 shrink-0 rounded-full bg-amber-500 sm:mt-0" />
              <span>
                <strong className="font-mono">{kpis.draftShiftsCount}</strong> unpublished draft{" "}
                {kpis.draftShiftsCount === 1 ? "shift" : "shifts"} in this week. Drafts show
                dashed amber borders and stay hidden from{" "}
                <code className="rounded bg-amber-100 px-1 py-0.5 font-mono text-[11px]">
                  /published/{data.company.slug}
                </code>{" "}
                until published.
              </span>
            </div>
            <button
              type="button"
              onClick={() => setPublishModalOpen(true)}
              className="inline-flex items-center gap-1 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-slate-950 transition hover:bg-amber-400"
            >
              <Send className="h-3 w-3" />
              Review & Publish
            </button>
          </div>
        )}

        {/* Area Filter Pills & Legend Bar */}
        <section
          aria-label="Filter shifts by work area"
          className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 shadow-2xs"
        >
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              <Layers className="h-3.5 w-3.5" />
              Areas
            </span>

            <button
              type="button"
              onClick={() => setSelectedAreaId(null)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold transition",
                selectedAreaId === null
                  ? "border-slate-900 bg-slate-900 text-white"
                  : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
              )}
            >
              All Areas
              <span className="font-mono text-[10.5px] opacity-75">{data.shifts.length}</span>
            </button>

            {data.areas.map((area) => {
              const active = selectedAreaId === area.id;
              const count = areaShiftCounts.get(area.id) ?? 0;
              return (
                <button
                  key={area.id}
                  type="button"
                  onClick={() => setSelectedAreaId(active ? null : area.id)}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold transition",
                    active
                      ? "border-slate-900 bg-slate-900 text-white shadow-xs"
                      : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50"
                  )}
                >
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: area.colorHex }}
                  />
                  {area.name}
                  <span className="font-mono text-[10.5px] opacity-70">{count}</span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setDraftsOnly((v) => !v)}
              className={cn(
                "rounded-lg border px-2.5 py-1 text-xs font-semibold transition",
                draftsOnly
                  ? "border-amber-400 bg-amber-100 text-amber-950"
                  : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
              )}
            >
              {draftsOnly ? "Showing Drafts Only" : "Drafts Only"}
            </button>

            <Link
              href="/areas"
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-600 transition hover:border-slate-300 hover:text-slate-900"
            >
              Manage Areas
            </Link>
          </div>
        </section>

        {/* DESKTOP WEEKLY MATRIX (md and up) */}
        <section
          aria-label="Weekly shift schedule matrix"
          className="hidden overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs md:block"
        >
          <div className="ops-scroll overflow-x-auto">
            <table className="w-full min-w-[1280px] table-fixed border-collapse">
              <colgroup>
                <col className="w-[224px]" />
                {weekDays.map((day) => (
                  <col key={`col-${day.iso}`} />
                ))}
              </colgroup>
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50">
                  <th className="sticky left-0 z-20 w-[224px] border-r border-slate-200 bg-slate-50 px-4 py-3 text-left">
                    <div className="flex items-center justify-between">
                      <span className="font-display text-xs font-bold uppercase tracking-wider text-slate-600">
                        Team & Weekly Load
                      </span>
                      <Link
                        href="/people"
                        className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-semibold text-teal-700 transition hover:bg-teal-50"
                        title="Add or manage staff"
                      >
                        <UserPlus className="h-3 w-3" />
                        Staff
                      </Link>
                    </div>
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
                          <span className="rounded bg-[#0D9488] px-1.5 py-0.5 font-mono text-[9.5px] font-bold uppercase tracking-wider text-white">
                            Today
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 font-mono text-xs text-slate-500 tabular-nums">
                        {day.monthShort} {day.dayNum}
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody>
                {/* TOP PINNED ROW: VACANT / OPEN SHIFTS */}
                <tr className="border-b-2 border-amber-200 bg-amber-50/40">
                  <th className="sticky left-0 z-10 border-r border-amber-200 bg-amber-50 px-4 py-3 text-left align-top">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="inline-flex h-2.5 w-2.5 rounded-full bg-amber-500" />
                          <span className="font-display text-sm font-bold text-amber-950">
                            Vacant / Open Shifts
                          </span>
                        </div>
                        <p className="mt-0.5 text-[11px] text-amber-800/80">
                          Drag onto staff or use quick-assign
                        </p>
                      </div>
                      <span className="rounded-md bg-amber-200/80 px-2 py-0.5 font-mono text-xs font-bold text-amber-950 tabular-nums">
                        {kpis.openShiftsCount}
                      </span>
                    </div>
                  </th>

                  {weekDays.map((day) => {
                    const cellKey = `vacant:${day.iso}`;
                    const cellShifts = getCellShifts(null, day.iso);
                    const isOver = dragOverCellKey === cellKey;
                    return (
                      <td
                        key={cellKey}
                        onDragOver={(e) => handleDragOverCell(e, cellKey)}
                        onDragLeave={() => {
                          if (dragOverCellKey === cellKey) setDragOverCellKey(null);
                        }}
                        onDrop={(e) => handleDropOnCell(e, null, day.iso)}
                        className={cn(
                          "group/cell min-h-[82px] border-r border-amber-200/70 p-2 align-top last:border-r-0 transition",
                          isOver && "bg-amber-100/80 ring-2 ring-inset ring-amber-500"
                        )}
                      >
                        <div className="flex flex-col gap-1.5">
                          {cellShifts.map((s) => renderShiftTile(s, true))}
                          <button
                            type="button"
                            aria-label={`Add open shift on ${day.iso}`}
                            onClick={() =>
                              setShiftModalSeed({
                                mode: "create",
                                employeeId: null,
                                shiftDate: day.iso,
                                areaId: selectedAreaId ?? data.areas[0]?.id,
                              })
                            }
                            className={cn(
                              "flex w-full items-center justify-center gap-1 rounded-lg border border-dashed border-amber-300/80 py-1.5 text-[11px] font-semibold text-amber-800/70 transition hover:border-amber-500 hover:bg-amber-100/60 hover:text-amber-950",
                              cellShifts.length > 0
                                ? "opacity-0 group-hover/cell:opacity-100 focus:opacity-100"
                                : "opacity-60 hover:opacity-100"
                            )}
                          >
                            <Plus className="h-3.5 w-3.5" />
                            <span>Open</span>
                          </button>
                        </div>
                      </td>
                    );
                  })}
                </tr>

                {/* STAFF ROWS */}
                {data.employees.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-6 py-12 text-center">
                      <p className="font-display text-base font-semibold text-slate-800">
                        No employees in this workspace yet
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        Add team members on the People page to start scheduling shifts and
                        forecasting labor costs.
                      </p>
                      <Link
                        href="/people"
                        className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-[#0D9488] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#0F766E]"
                      >
                        <UserPlus className="h-4 w-4" />
                        Add First Employee
                      </Link>
                    </td>
                  </tr>
                ) : (
                  data.employees.map((emp) => {
                    const stat = employeeStats.get(emp.id) ?? {
                      hours: 0,
                      costCents: 0,
                      count: 0,
                    };
                    const isOvertime = stat.hours > 40;
                    const otExcess = Math.round((stat.hours - 40) * 10) / 10;

                    return (
                      <tr
                        key={emp.id}
                        data-employee-row={emp.name}
                        className="border-b border-slate-200 last:border-b-0 hover:bg-slate-50/40"
                      >
                        {/* Sticky Left Employee Axis */}
                        <th className="sticky left-0 z-10 border-r border-slate-200 bg-white px-4 py-3 text-left align-top">
                          <div className="flex items-start gap-2.5">
                            <StaffAvatar
                              name={emp.name}
                              colorHex={emp.avatarColor}
                              size="md"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5">
                                <span className="truncate font-display text-sm font-bold text-slate-900">
                                  {emp.name}
                                </span>
                              </div>
                              <p className="truncate text-[11px] text-slate-500">
                                {emp.roleTitle} ·{" "}
                                <span className="font-mono">
                                  {formatCurrency(emp.hourlyWageCents)}/hr
                                </span>
                              </p>
                              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                                <span
                                  data-testid={`emp-hours-${emp.id}`}
                                  className={cn(
                                    "rounded px-1.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums",
                                    isOvertime
                                      ? "bg-red-100 text-red-800"
                                      : "bg-slate-100 text-slate-700"
                                  )}
                                >
                                  {formatHours(stat.hours)} · {formatCurrency(stat.costCents)}
                                </span>
                                {isOvertime && (
                                  <span
                                    title={`Overtime alert: ${otExcess}h over 40h weekly threshold`}
                                    className="inline-flex items-center gap-0.5 rounded bg-red-600 px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wide text-white"
                                  >
                                    <AlertTriangle className="h-2.5 w-2.5" />
                                    OT +{otExcess}h
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        </th>

                        {/* 7 Day Cells */}
                        {weekDays.map((day) => {
                          const cellKey = `${emp.id}:${day.iso}`;
                          const cellShifts = getCellShifts(emp.id, day.iso);
                          const isOver = dragOverCellKey === cellKey;
                          return (
                            <td
                              key={cellKey}
                              onDragOver={(e) => handleDragOverCell(e, cellKey)}
                              onDragLeave={() => {
                                if (dragOverCellKey === cellKey) setDragOverCellKey(null);
                              }}
                              onDrop={(e) => handleDropOnCell(e, emp.id, day.iso)}
                              className={cn(
                                "group/cell border-r border-slate-200/80 p-2 align-top last:border-r-0 transition",
                                day.isToday && "bg-teal-50/20",
                                isOver && "bg-teal-50/90 ring-2 ring-inset ring-[#0D9488]"
                              )}
                            >
                              <div className="flex min-h-[76px] flex-col gap-1.5">
                                {cellShifts.map((s) => renderShiftTile(s, false))}

                                <button
                                  type="button"
                                  aria-label={`Add shift for ${emp.name} on ${day.iso}`}
                                  onClick={() =>
                                    setShiftModalSeed({
                                      mode: "create",
                                      employeeId: emp.id,
                                      shiftDate: day.iso,
                                      areaId: selectedAreaId ?? data.areas[0]?.id,
                                    })
                                  }
                                  className={cn(
                                    "flex w-full items-center justify-center rounded-lg border border-dashed border-slate-200 text-slate-400 transition hover:border-teal-500 hover:bg-teal-50/70 hover:text-teal-700 focus:opacity-100",
                                    cellShifts.length === 0
                                      ? "min-h-[68px] opacity-40 group-hover/cell:opacity-100"
                                      : "py-1 opacity-0 group-hover/cell:opacity-100"
                                  )}
                                >
                                  <Plus className="h-4 w-4" />
                                </button>
                              </div>
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })
                )}
              </tbody>

              {/* Daily Coverage Totals Footer */}
              <tfoot>
                <tr className="border-t-2 border-slate-200 bg-slate-50">
                  <td className="sticky left-0 z-10 border-r border-slate-200 bg-slate-50 px-4 py-2.5">
                    <span className="font-display text-xs font-bold uppercase tracking-wider text-slate-600">
                      Daily Coverage
                    </span>
                  </td>
                  {weekDays.map((day) => {
                    const tot = dailyTotals.get(day.iso);
                    return (
                      <td
                        key={`total-${day.iso}`}
                        className="border-r border-slate-200 px-3 py-2.5 last:border-r-0"
                      >
                        <div className="flex items-center justify-between font-mono text-xs tabular-nums">
                          <span className="font-semibold text-slate-800">
                            {formatHours(tot?.hours ?? 0)}
                          </span>
                          <span className="text-[11px] text-slate-500">
                            {tot?.staffIds.size ?? 0} staff
                          </span>
                        </div>
                      </td>
                    );
                  })}
                </tr>
              </tfoot>
            </table>
          </div>
        </section>

        {/* MOBILE DAY-FOCUSED VIEW (< md — zero horizontal overflow at 390px!) */}
        <section aria-label="Mobile daily shift schedule" className="space-y-3 md:hidden">
          {/* 7-Day Selector Strip */}
          <div className="grid grid-cols-7 gap-1 rounded-xl border border-slate-200 bg-white p-1.5 shadow-2xs">
            {weekDays.map((day, idx) => {
              const active = idx === mobileDayIndex;
              const dayCount = visibleShifts.filter((s) => s.shiftDate === day.iso).length;
              return (
                <button
                  key={day.iso}
                  type="button"
                  onClick={() => setMobileDayIndex(idx)}
                  className={cn(
                    "flex flex-col items-center rounded-lg py-1.5 text-center transition",
                    active
                      ? "bg-[#0F172A] text-white shadow-xs"
                      : day.isToday
                        ? "bg-teal-50 text-teal-900"
                        : "text-slate-600 hover:bg-slate-100"
                  )}
                >
                  <span className="text-[10px] font-semibold uppercase">{day.weekdayShort}</span>
                  <span className="mt-0.5 font-mono text-xs font-bold tabular-nums">
                    {day.dayNum}
                  </span>
                  <span
                    className={cn(
                      "mt-0.5 h-1.5 w-1.5 rounded-full",
                      dayCount > 0
                        ? active
                          ? "bg-teal-400"
                          : "bg-teal-600"
                        : "bg-transparent"
                    )}
                  />
                </button>
              );
            })}
          </div>

          {activeMobileDay && (
            <div className="space-y-3">
              {/* Mobile Vacant / Open Shifts for selected day */}
              <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3">
                <div className="mb-2 flex items-center justify-between">
                  <span className="font-display text-sm font-bold text-amber-950">
                    Open Shifts · {activeMobileDay.weekdayShort} {activeMobileDay.monthShort}{" "}
                    {activeMobileDay.dayNum}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setShiftModalSeed({
                        mode: "create",
                        employeeId: null,
                        shiftDate: activeMobileDay.iso,
                        areaId: selectedAreaId ?? data.areas[0]?.id,
                      })
                    }
                    className="inline-flex items-center gap-1 rounded-md bg-amber-200/90 px-2 py-1 text-[11px] font-semibold text-amber-950"
                  >
                    <Plus className="h-3 w-3" />
                    Add Open
                  </button>
                </div>
                <div className="space-y-2">
                  {getCellShifts(null, activeMobileDay.iso).length === 0 ? (
                    <p className="text-xs text-amber-800/80">
                      No open shifts on {activeMobileDay.weekdayFull}.
                    </p>
                  ) : (
                    getCellShifts(null, activeMobileDay.iso).map((s) =>
                      renderShiftTile(s, true)
                    )
                  )}
                </div>
              </div>

              {/* Mobile Staff Cards */}
              {data.employees.map((emp) => {
                const stat = employeeStats.get(emp.id) ?? {
                  hours: 0,
                  costCents: 0,
                  count: 0,
                };
                const isOvertime = stat.hours > 40;
                const dayShifts = getCellShifts(emp.id, activeMobileDay.iso);

                return (
                  <div
                    key={emp.id}
                    className="rounded-xl border border-slate-200 bg-white p-3 shadow-2xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <StaffAvatar name={emp.name} colorHex={emp.avatarColor} size="sm" />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate font-display text-sm font-bold text-slate-900">
                              {emp.name}
                            </span>
                            {isOvertime && (
                              <span className="rounded bg-red-600 px-1.5 py-0.5 font-mono text-[9.5px] font-bold text-white">
                                OT
                              </span>
                            )}
                          </div>
                          <p className="font-mono text-[11px] text-slate-500 tabular-nums">
                            {formatHours(stat.hours)}/wk · {formatCurrency(stat.costCents)}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        aria-label={`Add shift for ${emp.name} on ${activeMobileDay.iso}`}
                        onClick={() =>
                          setShiftModalSeed({
                            mode: "create",
                            employeeId: emp.id,
                            shiftDate: activeMobileDay.iso,
                            areaId: selectedAreaId ?? data.areas[0]?.id,
                          })
                        }
                        className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700"
                      >
                        <Plus className="h-3.5 w-3.5 text-teal-600" />
                        Shift
                      </button>
                    </div>

                    {dayShifts.length > 0 && (
                      <div className="mt-2.5 space-y-2">
                        {dayShifts.map((s) => renderShiftTile(s, false))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </main>

      {/* Modals */}
      <ShiftModal
        seed={shiftModalSeed}
        areas={data.areas}
        employees={data.employees}
        existingShifts={data.shifts}
        onClose={() => setShiftModalSeed(null)}
        onSaved={handleShiftSaved}
        onDeleted={handleShiftDeleted}
      />

      <PublishModal
        open={publishModalOpen}
        onClose={() => setPublishModalOpen(false)}
        companySlug={data.company.slug}
        companyName={data.company.companyName}
        weekStart={data.weekStart}
        draftCount={kpis.draftShiftsCount}
        affectedStaffCount={kpis.draftAffectedStaffCount}
        totalPublishedCount={kpis.totalPublishedCount}
        onPublished={handleWeekPublished}
      />

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          className={cn(
            "fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-semibold shadow-lg",
            toast.tone === "teal" && "border-teal-700 bg-[#0F172A] text-teal-300",
            toast.tone === "amber" && "border-amber-400 bg-amber-50 text-amber-950",
            toast.tone === "red" && "border-red-400 bg-red-600 text-white"
          )}
        >
          <span
            className={cn(
              "h-2 w-2 rounded-full",
              toast.tone === "teal" && "bg-teal-400",
              toast.tone === "amber" && "bg-amber-500",
              toast.tone === "red" && "bg-white"
            )}
          />
          {toast.message}
        </div>
      )}
    </div>
  );
}
