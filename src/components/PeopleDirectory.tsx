"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  DollarSign,
  Eye,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Search,
  ShieldAlert,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import type { SafeCompany } from "@/lib/auth";
import { cn } from "@/lib/cn";
import {
  AVATAR_COLOR_PRESETS,
  formatCurrency,
  formatHours,
  formatWeekRange,
} from "@/lib/schedule-utils";
import type { EmployeeWithWeeklyStatsDTO } from "@/lib/workspace-data";
import { OpsNavbar } from "./OpsNavbar";
import { StaffAvatar } from "./StaffAvatar";

interface PeopleDirectoryProps {
  company: SafeCompany;
  isAuthenticatedSession: boolean;
  weekStart: string;
  initialEmployees: EmployeeWithWeeklyStatsDTO[];
}

interface EmployeeFormState {
  name: string;
  roleTitle: string;
  hourlyWageDollars: string;
  email: string;
  phone: string;
  address: string;
  emergencyContactName: string;
  emergencyContactPhone: string;
  avatarColor: string;
}

const EMPTY_FORM: EmployeeFormState = {
  name: "",
  roleTitle: "",
  hourlyWageDollars: "22",
  email: "",
  phone: "",
  address: "",
  emergencyContactName: "",
  emergencyContactPhone: "",
  avatarColor: AVATAR_COLOR_PRESETS[0],
};

export function PeopleDirectory({
  company,
  isAuthenticatedSession,
  weekStart,
  initialEmployees,
}: PeopleDirectoryProps) {
  const [employees, setEmployees] = useState<EmployeeWithWeeklyStatsDTO[]>(initialEmployees);
  const [query, setQuery] = useState("");
  const [sortBy, setSortBy] = useState<"name" | "hours" | "wage">("name");
  const [modalMode, setModalMode] = useState<"create" | "edit" | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<EmployeeFormState>(EMPTY_FORM);
  const [viewingEmployee, setViewingEmployee] =
    useState<EmployeeWithWeeklyStatsDTO | null>(null);
  const [deletingEmployee, setDeletingEmployee] =
    useState<EmployeeWithWeeklyStatsDTO | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 3000);
  }

  async function refreshPeople() {
    const res = await fetch("/api/employees", { cache: "no-store" });
    if (res.ok) {
      const json = await res.json();
      setEmployees(json.employees ?? []);
    }
  }

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q
      ? employees.filter(
          (e) =>
            e.name.toLowerCase().includes(q) ||
            e.roleTitle.toLowerCase().includes(q) ||
            e.email.toLowerCase().includes(q) ||
            e.phone.toLowerCase().includes(q)
        )
      : [...employees];

    list.sort((a, b) => {
      if (sortBy === "hours") return b.weeklyHours - a.weeklyHours;
      if (sortBy === "wage") return b.hourlyWageCents - a.hourlyWageCents;
      return a.name.localeCompare(b.name);
    });
    return list;
  }, [employees, query, sortBy]);

  const summary = useMemo(() => {
    const count = employees.length;
    const avgWageCents =
      count > 0
        ? Math.round(employees.reduce((sum, e) => sum + e.hourlyWageCents, 0) / count)
        : 0;
    const weeklyPayrollCents = employees.reduce(
      (sum, e) => sum + e.weeklyEstimatedPayCents,
      0
    );
    const overtimeCount = employees.filter((e) => e.weeklyHours > 40).length;
    return { count, avgWageCents, weeklyPayrollCents, overtimeCount };
  }, [employees]);

  function openCreateModal() {
    setError(null);
    setEditingId(null);
    setForm({
      ...EMPTY_FORM,
      avatarColor:
        AVATAR_COLOR_PRESETS[employees.length % AVATAR_COLOR_PRESETS.length],
    });
    setModalMode("create");
  }

  function openEditModal(emp: EmployeeWithWeeklyStatsDTO) {
    setError(null);
    setEditingId(emp.id);
    setForm({
      name: emp.name,
      roleTitle: emp.roleTitle,
      hourlyWageDollars: String(emp.hourlyWageCents / 100),
      email: emp.email,
      phone: emp.phone,
      address: emp.address,
      emergencyContactName: emp.emergencyContactName,
      emergencyContactPhone: emp.emergencyContactPhone,
      avatarColor: emp.avatarColor,
    });
    setModalMode("edit");
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);

    const wageCents = Math.max(0, Math.round(Number(form.hourlyWageDollars || 0) * 100));
    const payload = {
      name: form.name.trim(),
      roleTitle: form.roleTitle.trim() || "Team Member",
      hourlyWageCents: wageCents,
      email: form.email.trim(),
      phone: form.phone.trim(),
      address: form.address.trim(),
      emergencyContactName: form.emergencyContactName.trim(),
      emergencyContactPhone: form.emergencyContactPhone.trim(),
      avatarColor: form.avatarColor,
    };

    try {
      const isEdit = modalMode === "edit" && editingId !== null;
      const res = await fetch(isEdit ? `/api/employees/${editingId}` : "/api/employees", {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to save employee");
        return;
      }

      if (isEdit) {
        setEmployees((prev) =>
          prev.map((emp) =>
            emp.id === editingId
              ? {
                  ...emp,
                  ...data.employee,
                  weeklyEstimatedPayCents: Math.round(
                    emp.weeklyHours * data.employee.hourlyWageCents
                  ),
                }
              : emp
          )
        );
        showToast(`Updated ${data.employee.name}`);
      } else {
        setEmployees((prev) => [...prev, data.employee]);
        showToast(`Added ${data.employee.name} to team`);
      }

      setModalMode(null);
      setEditingId(null);
    } catch {
      setError("Network error while saving employee");
    } finally {
      setBusy(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deletingEmployee) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/employees/${deletingEmployee.id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Delete failed");
      const name = deletingEmployee.name;
      setEmployees((prev) => prev.filter((e) => e.id !== deletingEmployee.id));
      setDeletingEmployee(null);
      showToast(`Removed ${name} (their shifts moved to Open Shifts)`);
    } catch {
      setError("Failed to delete employee");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F4F5F7]">
      <OpsNavbar
        company={company}
        isAuthenticatedSession={isAuthenticatedSession}
        onWorkspaceChanged={() => void refreshPeople()}
      />

      <main className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6">
        {/* Page Header */}
        <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
              People Directory
            </h1>
            <p className="mt-0.5 text-xs text-slate-500">
              Manage staff roster, hourly pay rates, emergency contacts, and weekly hour loads (
              {formatWeekRange(weekStart)}).
            </p>
          </div>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#0D9488] px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-[#0F766E]"
          >
            <UserPlus className="h-4 w-4" />
            Add Employee
          </button>
        </div>

        {/* Summary KPI Strip */}
        <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs">
            <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <span>Active Staff</span>
              <Users className="h-4 w-4 text-teal-600" />
            </div>
            <p className="mt-1.5 font-mono text-2xl font-bold text-slate-900 tabular-nums">
              {summary.count}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs">
            <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <span>Avg Hourly Rate</span>
              <DollarSign className="h-4 w-4 text-teal-600" />
            </div>
            <p className="mt-1.5 font-mono text-2xl font-bold text-slate-900 tabular-nums">
              {formatCurrency(summary.avgWageCents, true)}
              <span className="text-xs font-medium text-slate-500">/hr</span>
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs">
            <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <span>This Week Est. Pay</span>
              <DollarSign className="h-4 w-4 text-teal-600" />
            </div>
            <p className="mt-1.5 font-mono text-2xl font-bold text-slate-900 tabular-nums">
              {formatCurrency(summary.weeklyPayrollCents)}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs">
            <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <span>Overtime (&gt;40h)</span>
              <AlertTriangle
                className={cn(
                  "h-4 w-4",
                  summary.overtimeCount > 0 ? "text-red-600" : "text-teal-600"
                )}
              />
            </div>
            <p
              className={cn(
                "mt-1.5 font-mono text-2xl font-bold tabular-nums",
                summary.overtimeCount > 0 ? "text-red-700" : "text-slate-900"
              )}
            >
              {summary.overtimeCount}
            </p>
          </div>
        </div>

        {/* Search & Sort Toolbar */}
        <div className="mb-4 flex flex-col gap-2.5 rounded-xl border border-slate-200 bg-white p-3 shadow-2xs sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 sm:max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              placeholder="Search staff by name, role, email, or phone..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
          </div>

          <div className="flex items-center gap-2 text-xs">
            <span className="font-semibold text-slate-500">Sort by:</span>
            {(
              [
                { key: "name", label: "Name" },
                { key: "hours", label: "Weekly Hours" },
                { key: "wage", label: "Hourly Wage" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setSortBy(opt.key)}
                className={cn(
                  "rounded-lg border px-2.5 py-1.5 font-semibold transition",
                  sortBy === opt.key
                    ? "border-slate-900 bg-slate-900 text-white"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Employee List (Desktop Table + Mobile Cards) */}
        {filtered.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white px-6 py-12 text-center shadow-2xs">
            <p className="font-display text-base font-semibold text-slate-900">
              No matching employees found
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {query
                ? `No team members matched "${query}". Try clearing your search filter.`
                : "Click Add Employee to build your team roster."}
            </p>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs md:block">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="px-4 py-3">Employee</th>
                    <th className="px-4 py-3">Hourly Rate</th>
                    <th className="px-4 py-3">This Week</th>
                    <th className="px-4 py-3">Contact</th>
                    <th className="px-4 py-3">Emergency Contact</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {filtered.map((emp) => {
                    const isOT = emp.weeklyHours > 40;
                    return (
                      <tr key={emp.id} className="transition hover:bg-slate-50/70">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            <StaffAvatar
                              name={emp.name}
                              colorHex={emp.avatarColor}
                              size="md"
                            />
                            <div>
                              <p className="font-display font-bold text-slate-900">
                                {emp.name}
                              </p>
                              <p className="text-xs text-slate-500">{emp.roleTitle}</p>
                            </div>
                          </div>
                        </td>

                        <td className="px-4 py-3 font-mono text-sm font-semibold text-slate-900 tabular-nums">
                          {formatCurrency(emp.hourlyWageCents, true)}/hr
                        </td>

                        <td className="px-4 py-3">
                          <div className="flex items-center gap-1.5 font-mono text-xs tabular-nums">
                            <span
                              className={cn(
                                "rounded px-2 py-0.5 font-semibold",
                                isOT
                                  ? "bg-red-100 text-red-800"
                                  : "bg-slate-100 text-slate-800"
                              )}
                            >
                              {formatHours(emp.weeklyHours)}
                            </span>
                            <span className="text-slate-500">
                              ({formatCurrency(emp.weeklyEstimatedPayCents)})
                            </span>
                            {isOT && (
                              <span className="rounded bg-red-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                                OT
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="px-4 py-3 text-xs text-slate-600">
                          <div className="space-y-0.5">
                            {emp.email && <p>{emp.email}</p>}
                            {emp.phone && (
                              <p className="font-mono text-slate-500">{emp.phone}</p>
                            )}
                            {!emp.email && !emp.phone && (
                              <span className="text-slate-400">Not listed</span>
                            )}
                          </div>
                        </td>

                        <td className="px-4 py-3 text-xs text-slate-600">
                          {emp.emergencyContactName || emp.emergencyContactPhone ? (
                            <div>
                              <p className="font-medium text-slate-800">
                                {emp.emergencyContactName || "Emergency Contact"}
                              </p>
                              <p className="font-mono text-slate-500">
                                {emp.emergencyContactPhone}
                              </p>
                            </div>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>

                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => setViewingEmployee(emp)}
                              className="rounded-lg border border-slate-200 p-1.5 text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
                              aria-label={`View details for ${emp.name}`}
                              title="View details"
                            >
                              <Eye className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditModal(emp)}
                              className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-teal-400 hover:bg-teal-50 hover:text-teal-800"
                              aria-label={`Edit ${emp.name}`}
                            >
                              <span className="inline-flex items-center gap-1">
                                <Pencil className="h-3.5 w-3.5" />
                                Edit
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeletingEmployee(emp)}
                              className="rounded-lg border border-slate-200 p-1.5 text-slate-500 transition hover:border-red-300 hover:bg-red-50 hover:text-red-700"
                              aria-label={`Delete ${emp.name}`}
                              title="Delete employee"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="space-y-3 md:hidden">
              {filtered.map((emp) => (
                <div
                  key={emp.id}
                  className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <StaffAvatar name={emp.name} colorHex={emp.avatarColor} size="md" />
                      <div>
                        <h2 className="font-display text-base font-bold text-slate-900">
                          {emp.name}
                        </h2>
                        <p className="text-xs text-slate-500">{emp.roleTitle}</p>
                      </div>
                    </div>
                    <span className="rounded-md bg-slate-100 px-2 py-1 font-mono text-xs font-bold text-slate-900 tabular-nums">
                      {formatCurrency(emp.hourlyWageCents)}/hr
                    </span>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 font-mono text-xs text-slate-600 tabular-nums">
                    <span
                      className={cn(
                        "rounded px-2 py-0.5 font-semibold",
                        emp.weeklyHours > 40
                          ? "bg-red-100 text-red-800"
                          : "bg-teal-50 text-teal-800"
                      )}
                    >
                      {formatHours(emp.weeklyHours)} this wk
                    </span>
                    <span>{formatCurrency(emp.weeklyEstimatedPayCents)} est.</span>
                    {emp.weeklyHours > 40 && (
                      <span className="rounded bg-red-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                        OT
                      </span>
                    )}
                  </div>

                  <div className="mt-2.5 space-y-1 text-xs text-slate-600">
                    {emp.phone && <p className="font-mono">{emp.phone}</p>}
                    {emp.email && <p className="truncate">{emp.email}</p>}
                  </div>

                  <div className="mt-3 flex items-center justify-end gap-2 border-t border-slate-100 pt-3">
                    <button
                      type="button"
                      onClick={() => setViewingEmployee(emp)}
                      className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700"
                    >
                      Details
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditModal(emp)}
                      className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeletingEmployee(emp)}
                      className="rounded-lg border border-red-200 px-2.5 py-1.5 text-xs font-semibold text-red-700"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </main>

      {/* Add / Edit Employee Modal */}
      {modalMode && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="employee-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setModalMode(null);
          }}
        >
          <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between bg-[#0F172A] px-5 py-4 text-white">
              <div className="flex items-center gap-2.5">
                <StaffAvatar
                  name={form.name || "New"}
                  colorHex={form.avatarColor}
                  size="sm"
                />
                <h2 id="employee-modal-title" className="font-display text-base font-semibold">
                  {modalMode === "edit" ? "Edit Employee" : "Add Employee"}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setModalMode(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4 p-5">
              {error && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                  {error}
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="emp-name"
                    className="mb-1 block text-xs font-semibold text-slate-700"
                  >
                    Full Name *
                  </label>
                  <input
                    id="emp-name"
                    type="text"
                    required
                    placeholder="e.g. Nadia Osei"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                  />
                </div>
                <div>
                  <label
                    htmlFor="emp-role"
                    className="mb-1 block text-xs font-semibold text-slate-700"
                  >
                    Role Title
                  </label>
                  <input
                    id="emp-role"
                    type="text"
                    placeholder="e.g. Senior Roaster"
                    value={form.roleTitle}
                    onChange={(e) => setForm({ ...form, roleTitle: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="emp-wage"
                    className="mb-1 block text-xs font-semibold text-slate-700"
                  >
                    Hourly Wage (USD) *
                  </label>
                  <div className="relative">
                    <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-mono text-sm text-slate-400">
                      $
                    </span>
                    <input
                      id="emp-wage"
                      type="number"
                      min="0"
                      step="0.25"
                      required
                      value={form.hourlyWageDollars}
                      onChange={(e) =>
                        setForm({ ...form, hourlyWageDollars: e.target.value })
                      }
                      className="w-full rounded-lg border border-slate-300 py-2 pl-7 pr-3 font-mono text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                    />
                  </div>
                </div>
                <div>
                  <label
                    htmlFor="emp-phone"
                    className="mb-1 block text-xs font-semibold text-slate-700"
                  >
                    Phone
                  </label>
                  <input
                    id="emp-phone"
                    type="tel"
                    placeholder="(503) 555-0199"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="emp-email"
                    className="mb-1 block text-xs font-semibold text-slate-700"
                  >
                    Email
                  </label>
                  <input
                    id="emp-email"
                    type="email"
                    placeholder="nadia@polarexpress.cafe"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                  />
                </div>
                <div>
                  <label
                    htmlFor="emp-address"
                    className="mb-1 block text-xs font-semibold text-slate-700"
                  >
                    Address
                  </label>
                  <input
                    id="emp-address"
                    type="text"
                    placeholder="123 Main St, Portland, OR"
                    value={form.address}
                    onChange={(e) => setForm({ ...form, address: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                  />
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
                <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                  <ShieldAlert className="h-3.5 w-3.5 text-amber-600" />
                  Emergency Contact
                </p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="emp-em-name"
                      className="mb-1 block text-[11px] font-medium text-slate-600"
                    >
                      Contact Name
                    </label>
                    <input
                      id="emp-em-name"
                      type="text"
                      placeholder="e.g. Kwame Osei"
                      value={form.emergencyContactName}
                      onChange={(e) =>
                        setForm({ ...form, emergencyContactName: e.target.value })
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="emp-em-phone"
                      className="mb-1 block text-[11px] font-medium text-slate-600"
                    >
                      Contact Phone
                    </label>
                    <input
                      id="emp-em-phone"
                      type="tel"
                      placeholder="(503) 555-0180"
                      value={form.emergencyContactPhone}
                      onChange={(e) =>
                        setForm({ ...form, emergencyContactPhone: e.target.value })
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                    />
                  </div>
                </div>
              </div>

              <div>
                <span className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Badge Color
                </span>
                <div className="flex flex-wrap gap-2">
                  {AVATAR_COLOR_PRESETS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setForm({ ...form, avatarColor: hex })}
                      className={cn(
                        "h-7 w-7 rounded-lg transition",
                        form.avatarColor === hex && "ring-2 ring-slate-900 ring-offset-2"
                      )}
                      style={{ backgroundColor: hex }}
                      aria-label={`Select badge color ${hex}`}
                    />
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => setModalMode(null)}
                  className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="rounded-lg bg-[#0D9488] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0F766E] disabled:opacity-60"
                >
                  {busy
                    ? "Saving..."
                    : modalMode === "edit"
                      ? "Save Changes"
                      : "Save Employee"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* View Employee Details Modal */}
      {viewingEmployee && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setViewingEmployee(null);
          }}
        >
          <div className="w-full max-w-md overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between bg-[#0F172A] px-5 py-4 text-white">
              <div className="flex items-center gap-3">
                <StaffAvatar
                  name={viewingEmployee.name}
                  colorHex={viewingEmployee.avatarColor}
                  size="lg"
                />
                <div>
                  <h2 className="font-display text-lg font-bold">
                    {viewingEmployee.name}
                  </h2>
                  <p className="text-xs text-slate-300">{viewingEmployee.roleTitle}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setViewingEmployee(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3 p-5 text-sm">
              <div className="grid grid-cols-2 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono">
                <div>
                  <span className="block font-sans text-[11px] font-semibold uppercase text-slate-500">
                    Hourly Wage
                  </span>
                  <span className="text-base font-bold text-slate-900">
                    {formatCurrency(viewingEmployee.hourlyWageCents, true)}/hr
                  </span>
                </div>
                <div>
                  <span className="block font-sans text-[11px] font-semibold uppercase text-slate-500">
                    This Week
                  </span>
                  <span className="text-base font-bold text-slate-900">
                    {formatHours(viewingEmployee.weeklyHours)}
                  </span>
                </div>
              </div>

              <div className="space-y-2 text-xs text-slate-700">
                <p className="flex items-center gap-2">
                  <Mail className="h-3.5 w-3.5 text-slate-400" />
                  <span>{viewingEmployee.email || "No email provided"}</span>
                </p>
                <p className="flex items-center gap-2">
                  <Phone className="h-3.5 w-3.5 text-slate-400" />
                  <span className="font-mono">
                    {viewingEmployee.phone || "No phone provided"}
                  </span>
                </p>
                <p className="flex items-center gap-2">
                  <MapPin className="h-3.5 w-3.5 text-slate-400" />
                  <span>{viewingEmployee.address || "No address provided"}</span>
                </p>
              </div>

              <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-3 text-xs">
                <p className="font-semibold text-amber-950">Emergency Contact</p>
                <p className="mt-1 text-amber-900">
                  {viewingEmployee.emergencyContactName || "Not set"}{" "}
                  {viewingEmployee.emergencyContactPhone && (
                    <span className="font-mono">
                      · {viewingEmployee.emergencyContactPhone}
                    </span>
                  )}
                </p>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    const target = viewingEmployee;
                    setViewingEmployee(null);
                    openEditModal(target);
                  }}
                  className="rounded-lg bg-[#0D9488] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0F766E]"
                >
                  Edit Profile
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deletingEmployee && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-5 shadow-2xl">
            <h2 className="font-display text-base font-bold text-slate-900">
              Remove {deletingEmployee.name}?
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
              This permanently removes {deletingEmployee.name} from the directory. Any
              existing shifts assigned to them will safely become{" "}
              <strong>Vacant / Open Shifts</strong> on the schedule.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeletingEmployee(null)}
                className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleConfirmDelete}
                className="rounded-lg bg-red-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60"
              >
                {busy ? "Removing..." : "Remove Employee"}
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 rounded-xl border border-teal-700 bg-[#0F172A] px-4 py-2.5 text-xs font-semibold text-teal-300 shadow-lg"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
