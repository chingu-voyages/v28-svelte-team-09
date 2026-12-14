"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Clock,
  Copy,
  Trash2,
  UserCheck,
  X,
} from "lucide-react";
import {
  computeShiftCostCents,
  computeShiftHours,
  detectShiftConflicts,
  formatCurrency,
  formatHours,
} from "@/lib/schedule-utils";
import type { AreaDTO, EmployeeDTO, ShiftDTO } from "@/lib/workspace-data";

export interface ShiftModalSeed {
  mode: "create" | "edit";
  shift?: ShiftDTO;
  employeeId?: number | null;
  shiftDate?: string;
  areaId?: number;
}

interface ShiftModalProps {
  seed: ShiftModalSeed | null;
  areas: AreaDTO[];
  employees: EmployeeDTO[];
  existingShifts: ShiftDTO[];
  onClose: () => void;
  onSaved: (shift: ShiftDTO, isNew: boolean) => void;
  onDeleted: (shiftId: number) => void;
}

const TIME_PRESETS = [
  { label: "Morning", start: "07:00", end: "15:30", breakMins: 30 },
  { label: "Midday", start: "10:00", end: "18:00", breakMins: 30 },
  { label: "Evening", start: "14:00", end: "20:00", breakMins: 0 },
] as const;

export function ShiftModal({
  seed,
  areas,
  employees,
  existingShifts,
  onClose,
  onSaved,
  onDeleted,
}: ShiftModalProps) {
  const [employeeId, setEmployeeId] = useState<string>("");
  const [areaId, setAreaId] = useState<string>("");
  const [shiftDate, setShiftDate] = useState("");
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("17:00");
  const [breakMinutes, setBreakMinutes] = useState(30);
  const [notes, setNotes] = useState("");
  const [isPublished, setIsPublished] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!seed) return;
    setError(null);
    if (seed.mode === "edit" && seed.shift) {
      setEmployeeId(seed.shift.employeeId === null ? "" : String(seed.shift.employeeId));
      setAreaId(String(seed.shift.areaId));
      setShiftDate(seed.shift.shiftDate);
      setStartTime(seed.shift.startTime);
      setEndTime(seed.shift.endTime);
      setBreakMinutes(seed.shift.breakMinutes);
      setNotes(seed.shift.notes);
      setIsPublished(seed.shift.isPublished);
    } else {
      setEmployeeId(
        seed.employeeId !== undefined && seed.employeeId !== null
          ? String(seed.employeeId)
          : ""
      );
      setAreaId(String(seed.areaId ?? areas[0]?.id ?? ""));
      setShiftDate(seed.shiftDate ?? "");
      setStartTime("09:00");
      setEndTime("17:00");
      setBreakMinutes(30);
      setNotes("");
      setIsPublished(false);
    }
  }, [seed, areas]);

  const numericEmployeeId = employeeId === "" ? null : Number(employeeId);
  const selectedEmployee = useMemo(
    () => employees.find((e) => e.id === numericEmployeeId) ?? null,
    [employees, numericEmployeeId]
  );

  const paidHours = useMemo(
    () => computeShiftHours(startTime, endTime, breakMinutes),
    [startTime, endTime, breakMinutes]
  );

  const estimatedCostCents = useMemo(
    () =>
      selectedEmployee
        ? computeShiftCostCents(paidHours, selectedEmployee.hourlyWageCents)
        : 0,
    [paidHours, selectedEmployee]
  );

  const hasOverlapConflict = useMemo(() => {
    if (!seed || numericEmployeeId === null || !shiftDate) return false;
    const syntheticId = seed.mode === "edit" && seed.shift ? seed.shift.id : -999;
    const candidateList = [
      ...existingShifts.filter((s) => s.id !== syntheticId),
      {
        id: syntheticId,
        employeeId: numericEmployeeId,
        shiftDate,
        startTime,
        endTime,
      },
    ];
    return detectShiftConflicts(candidateList).has(syntheticId);
  }, [seed, numericEmployeeId, shiftDate, startTime, endTime, existingShifts]);

  if (!seed) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!seed) return;
    if (!areaId) {
      setError("Please select a work area.");
      return;
    }
    setError(null);
    setBusy(true);

    const payload = {
      employeeId: numericEmployeeId,
      areaId: Number(areaId),
      shiftDate,
      startTime,
      endTime,
      breakMinutes: Math.max(0, Number(breakMinutes) || 0),
      notes,
      isPublished,
    };

    try {
      const isEdit = seed.mode === "edit" && seed.shift;
      const res = await fetch(isEdit ? `/api/shifts/${seed.shift!.id}` : "/api/shifts", {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Could not save shift");
        return;
      }
      onSaved(data.shift, !isEdit);
      onClose();
    } catch {
      setError("Network error while saving shift");
    } finally {
      setBusy(false);
    }
  }

  async function handleDuplicate() {
    if (!seed || seed.mode !== "edit" || !seed.shift) return;
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/shifts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          employeeId: numericEmployeeId,
          areaId: Number(areaId),
          shiftDate,
          startTime,
          endTime,
          breakMinutes: Math.max(0, Number(breakMinutes) || 0),
          notes,
          isPublished: false,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Could not duplicate shift");
        return;
      }
      onSaved(data.shift, true);
      onClose();
    } catch {
      setError("Network error while duplicating shift");
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete() {
    if (!seed || seed.mode !== "edit" || !seed.shift) return;
    setError(null);
    setBusy(true);
    try {
      const res = await fetch(`/api/shifts/${seed.shift.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error ?? "Could not delete shift");
        return;
      }
      onDeleted(seed.shift.id);
      onClose();
    } catch {
      setError("Network error while deleting shift");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="shift-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-2xl">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-[#0F172A] px-5 py-4 text-white">
          <div className="flex items-center gap-2.5">
            <Clock className="h-5 w-5 text-teal-400" />
            <div>
              <h2 id="shift-modal-title" className="font-display text-base font-semibold">
                {seed.mode === "edit" ? "Edit Shift" : "Create Shift"}
              </h2>
              <p className="font-mono text-xs text-slate-400 tabular-nums">
                {formatHours(paidHours)} paid
                {selectedEmployee
                  ? ` · ${formatCurrency(estimatedCostCents)} est. labor`
                  : " · Open / Vacant shift"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-white"
            aria-label="Close shift modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
              {error}
            </div>
          )}

          {hasOverlapConflict && (
            <div className="flex items-start gap-2.5 rounded-lg border border-red-300 bg-red-50 px-3.5 py-2.5 text-xs text-red-800">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              <div>
                <p className="font-semibold">Shift Overlap Detected</p>
                <p className="text-red-700">
                  {selectedEmployee?.name} already has an overlapping shift on {shiftDate}.
                  Adjust the time or reassign to another staff member.
                </p>
              </div>
            </div>
          )}

          {/* Employee & Date */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="shift-employee"
                className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-slate-700"
              >
                <UserCheck className="h-3.5 w-3.5 text-slate-400" />
                Assigned Staff
              </label>
              <select
                id="shift-employee"
                value={employeeId}
                onChange={(e) => setEmployeeId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              >
                <option value="">Vacant / Open Shift (Unassigned)</option>
                {employees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.name} ({formatCurrency(emp.hourlyWageCents)}/hr)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="shift-date"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                Shift Date
              </label>
              <input
                id="shift-date"
                type="date"
                required
                value={shiftDate}
                onChange={(e) => setShiftDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </div>
          </div>

          {/* Work Area */}
          <div>
            <label
              htmlFor="shift-area"
              className="mb-1.5 block text-xs font-semibold text-slate-700"
            >
              Work Area / Station
            </label>
            <div className="mb-2 flex flex-wrap gap-1.5">
              {areas.map((a) => {
                const selected = String(a.id) === areaId;
                return (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => setAreaId(String(a.id))}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold transition ${
                      selected
                        ? "border-slate-900 bg-slate-900 text-white shadow-xs"
                        : "border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 hover:bg-slate-100"
                    }`}
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: a.colorHex }}
                    />
                    {a.name}
                  </button>
                );
              })}
            </div>
            <select
              id="shift-area"
              value={areaId}
              onChange={(e) => setAreaId(e.target.value)}
              className="sr-only"
              aria-label="Work Area"
            >
              {areas.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </div>

          {/* Time Controls + Presets */}
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700">Shift Hours & Break</span>
              <div className="flex items-center gap-1">
                {TIME_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      setStartTime(preset.start);
                      setEndTime(preset.end);
                      setBreakMinutes(preset.breakMins);
                    }}
                    className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-600 transition hover:border-teal-400 hover:bg-teal-50 hover:text-teal-800"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label
                  htmlFor="shift-start"
                  className="mb-1 block text-[11px] font-medium text-slate-500"
                >
                  Start Time
                </label>
                <input
                  id="shift-start"
                  type="time"
                  required
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-2 font-mono text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                />
              </div>

              <div>
                <label
                  htmlFor="shift-end"
                  className="mb-1 block text-[11px] font-medium text-slate-500"
                >
                  End Time
                </label>
                <input
                  id="shift-end"
                  type="time"
                  required
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-2 font-mono text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                />
              </div>

              <div>
                <label
                  htmlFor="shift-break"
                  className="mb-1 block text-[11px] font-medium text-slate-500"
                >
                  Unpaid Break (min)
                </label>
                <input
                  id="shift-break"
                  type="number"
                  min={0}
                  max={240}
                  step={5}
                  value={breakMinutes}
                  onChange={(e) => setBreakMinutes(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-2 font-mono text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                />
              </div>
            </div>
          </div>

          {/* Notes */}
          <div>
            <label
              htmlFor="shift-notes"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              Shift Notes (optional)
            </label>
            <textarea
              id="shift-notes"
              rows={2}
              placeholder="e.g. Morning wholesale route, espresso calibration, keyholder duties..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
          </div>

          {/* Draft vs Published Switch */}
          <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5">
            <div>
              <p className="text-xs font-semibold text-slate-800">Publication Status</p>
              <p className="text-[11px] text-slate-500">
                {isPublished
                  ? "Visible immediately on the public staff roster."
                  : "Saved as an unpublished amber draft until you Publish Week."}
              </p>
            </div>
            <div className="flex rounded-lg border border-slate-200 bg-white p-0.5 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setIsPublished(false)}
                className={`rounded-md px-2.5 py-1 transition ${
                  !isPublished
                    ? "bg-amber-100 text-amber-900"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                Draft
              </button>
              <button
                type="button"
                onClick={() => setIsPublished(true)}
                className={`rounded-md px-2.5 py-1 transition ${
                  isPublished
                    ? "bg-teal-600 text-white"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                Published
              </button>
            </div>
          </div>

          {/* Actions */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-4">
            {seed.mode === "edit" ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleDelete}
                  className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 transition hover:bg-red-100 disabled:opacity-60"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleDuplicate}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
                >
                  <Copy className="h-3.5 w-3.5" />
                  Duplicate
                </button>
              </div>
            ) : (
              <span className="text-xs text-slate-500">
                Press Save to update Neon Postgres immediately.
              </span>
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="rounded-lg bg-[#0D9488] px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#0F766E] disabled:opacity-60"
              >
                {busy
                  ? "Saving..."
                  : seed.mode === "edit"
                    ? "Save Shift"
                    : isPublished
                      ? "Create & Publish"
                      : "Save Draft Shift"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
