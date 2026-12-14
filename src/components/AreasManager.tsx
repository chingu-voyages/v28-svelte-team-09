"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, Check, Layers, Pencil, Plus, Trash2, X } from "lucide-react";
import type { SafeCompany } from "@/lib/auth";
import { cn } from "@/lib/cn";
import { AREA_COLOR_PRESETS } from "@/lib/schedule-utils";
import type { AreaWithStatsDTO } from "@/lib/workspace-data";
import { OpsNavbar } from "./OpsNavbar";

interface AreasManagerProps {
  company: SafeCompany;
  isAuthenticatedSession: boolean;
  initialAreas: AreaWithStatsDTO[];
}

export function AreasManager({
  company,
  isAuthenticatedSession,
  initialAreas,
}: AreasManagerProps) {
  const [areasList, setAreasList] = useState<AreaWithStatsDTO[]>(initialAreas);
  const [newName, setNewName] = useState("");
  const [newColor, setNewColor] = useState("#BE185D");
  const [editingArea, setEditingArea] = useState<AreaWithStatsDTO | null>(null);
  const [editName, setEditName] = useState("");
  const [editColor, setEditColor] = useState("#0D9488");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 3000);
  }

  async function refreshAreas() {
    const res = await fetch("/api/areas", { cache: "no-store" });
    if (res.ok) {
      const json = await res.json();
      setAreasList(json.areas ?? []);
    }
  }

  async function handleCreateArea(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim()) return;
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/areas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newName.trim(),
          colorHex: newColor.toUpperCase(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to create work area");
        return;
      }
      setAreasList((prev) => [...prev, data.area]);
      showToast(`Created work area "${data.area.name}"`);
      setNewName("");
    } catch {
      setError("Network error while creating area");
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingArea) return;
    setError(null);
    setBusy(true);
    try {
      const res = await fetch(`/api/areas/${editingArea.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editName.trim(),
          colorHex: editColor.toUpperCase(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to update area");
        return;
      }
      setAreasList((prev) =>
        prev.map((a) =>
          a.id === editingArea.id
            ? { ...a, name: data.area.name, colorHex: data.area.colorHex }
            : a
        )
      );
      showToast(`Updated "${data.area.name}"`);
      setEditingArea(null);
    } catch {
      setError("Network error while updating area");
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteArea(area: AreaWithStatsDTO) {
    setError(null);
    setBusy(true);
    try {
      const res = await fetch(`/api/areas/${area.id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Cannot delete this work area");
        return;
      }
      setAreasList((prev) => prev.filter((a) => a.id !== area.id));
      showToast(`Deleted "${area.name}"`);
    } catch {
      setError("Network error while deleting area");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F4F5F7]">
      <OpsNavbar
        company={company}
        isAuthenticatedSession={isAuthenticatedSession}
        onWorkspaceChanged={() => void refreshAreas()}
      />

      <main className="mx-auto max-w-[1200px] px-4 py-6 sm:px-6">
        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
              Work Areas & Stations
            </h1>
            <p className="mt-0.5 text-xs text-slate-500">
              Color-code stations so managers and staff can scan coverage across the weekly
              matrix at a glance.
            </p>
          </div>
          <Link
            href="/schedule"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 shadow-2xs transition hover:bg-slate-50"
          >
            Back to Schedule
            <ArrowRight className="h-3.5 w-3.5 text-teal-600" />
          </Link>
        </div>

        {error && (
          <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
            {error}
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left: Create New Area Card */}
          <section className="lg:col-span-5">
            <form
              onSubmit={handleCreateArea}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
            >
              <div className="mb-4 flex items-center gap-2">
                <Layers className="h-4 w-4 text-teal-600" />
                <h2 className="font-display text-base font-bold text-slate-900">
                  Create Work Area
                </h2>
              </div>

              <div className="space-y-4">
                <div>
                  <label
                    htmlFor="new-area-name"
                    className="mb-1 block text-xs font-semibold text-slate-700"
                  >
                    Area / Station Name *
                  </label>
                  <input
                    id="new-area-name"
                    type="text"
                    required
                    placeholder="e.g. Roasting Room, Patio Bar, Bakery"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                  />
                </div>

                <div>
                  <label
                    htmlFor="new-area-hex"
                    className="mb-1.5 block text-xs font-semibold text-slate-700"
                  >
                    Station Color Token
                  </label>
                  <div className="mb-2.5 flex flex-wrap gap-2">
                    {AREA_COLOR_PRESETS.map((preset) => (
                      <button
                        key={preset.hex}
                        type="button"
                        onClick={() => setNewColor(preset.hex)}
                        title={preset.name}
                        aria-label={`Choose color ${preset.name} (${preset.hex})`}
                        className={cn(
                          "flex h-7 w-7 items-center justify-center rounded-lg text-white transition",
                          newColor.toUpperCase() === preset.hex
                            ? "ring-2 ring-slate-900 ring-offset-2"
                            : "opacity-90 hover:opacity-100"
                        )}
                        style={{ backgroundColor: preset.hex }}
                      >
                        {newColor.toUpperCase() === preset.hex && (
                          <Check className="h-3.5 w-3.5" />
                        )}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      aria-label="Custom color picker"
                      value={/^#[0-9A-Fa-f]{6}$/.test(newColor) ? newColor : "#BE185D"}
                      onChange={(e) => setNewColor(e.target.value.toUpperCase())}
                      className="h-9 w-11 cursor-pointer rounded border border-slate-300 bg-white p-0.5"
                    />
                    <input
                      id="new-area-hex"
                      type="text"
                      pattern="^#[0-9A-Fa-f]{6}$"
                      required
                      value={newColor}
                      onChange={(e) => setNewColor(e.target.value)}
                      placeholder="#BE185D"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm uppercase text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                    />
                  </div>
                </div>

                {/* Live Shift Tile Preview */}
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <span className="mb-1.5 block text-[10.5px] font-semibold uppercase tracking-wider text-slate-500">
                    Shift Tile Preview
                  </span>
                  <div
                    className="rounded-lg border border-slate-200 bg-white px-3 py-2 shadow-2xs"
                    style={{
                      borderLeftWidth: "4px",
                      borderLeftColor: /^#[0-9A-Fa-f]{6}$/.test(newColor)
                        ? newColor
                        : "#0D9488",
                    }}
                  >
                    <div className="flex items-center justify-between font-mono text-xs">
                      <span className="font-semibold text-slate-900">08:00–16:00</span>
                      <span className="text-slate-500">7.5h</span>
                    </div>
                    <span
                      className="mt-1 inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-semibold"
                      style={{
                        backgroundColor: `${
                          /^#[0-9A-Fa-f]{6}$/.test(newColor) ? newColor : "#0D9488"
                        }18`,
                        color: /^#[0-9A-Fa-f]{6}$/.test(newColor) ? newColor : "#0D9488",
                      }}
                    >
                      <span
                        className="h-1.5 w-1.5 rounded-full"
                        style={{
                          backgroundColor: /^#[0-9A-Fa-f]{6}$/.test(newColor)
                            ? newColor
                            : "#0D9488",
                        }}
                      />
                      {newName.trim() || "New Station"}
                    </span>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#0D9488] px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-[#0F766E] disabled:opacity-60"
                >
                  <Plus className="h-4 w-4" />
                  {busy ? "Creating..." : "Create Work Area"}
                </button>
              </div>
            </form>
          </section>

          {/* Right: Existing Areas Grid */}
          <section className="lg:col-span-7">
            <div className="grid gap-3 sm:grid-cols-2">
              {areasList.map((area) => (
                <div
                  key={area.id}
                  className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-2xs transition hover:shadow-xs"
                  style={{
                    borderLeftWidth: "5px",
                    borderLeftColor: area.colorHex,
                  }}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          className="h-3 w-3 rounded-full"
                          style={{ backgroundColor: area.colorHex }}
                        />
                        <h3 className="font-display text-base font-bold text-slate-900">
                          {area.name}
                        </h3>
                      </div>
                      <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-600">
                        {area.colorHex}
                      </span>
                    </div>

                    <div className="mt-3 flex items-center gap-3 font-mono text-xs text-slate-500 tabular-nums">
                      <span>{area.weekShiftCount} shifts this week</span>
                      <span>·</span>
                      <span>{area.totalShiftCount} total</span>
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-end gap-1.5 border-t border-slate-100 pt-3">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingArea(area);
                        setEditName(area.name);
                        setEditColor(area.colorHex);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Edit
                    </button>
                    <button
                      type="button"
                      disabled={busy || areasList.length <= 1}
                      onClick={() => void handleDeleteArea(area)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-500 transition hover:border-red-300 hover:bg-red-50 hover:text-red-700 disabled:opacity-40"
                      title={
                        areasList.length <= 1
                          ? "At least one work area is required"
                          : `Delete ${area.name}`
                      }
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      </main>

      {/* Edit Area Modal */}
      {editingArea && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setEditingArea(null);
          }}
        >
          <div className="w-full max-w-md overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between bg-[#0F172A] px-5 py-4 text-white">
              <h2 className="font-display text-base font-semibold">Edit Work Area</h2>
              <button
                type="button"
                onClick={() => setEditingArea(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSaveEdit} className="space-y-4 p-5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Area Name
                </label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Color Hex
                </label>
                <div className="mb-2 flex flex-wrap gap-2">
                  {AREA_COLOR_PRESETS.map((preset) => (
                    <button
                      key={preset.hex}
                      type="button"
                      onClick={() => setEditColor(preset.hex)}
                      className={cn(
                        "h-7 w-7 rounded-lg transition",
                        editColor.toUpperCase() === preset.hex &&
                          "ring-2 ring-slate-900 ring-offset-2"
                      )}
                      style={{ backgroundColor: preset.hex }}
                    />
                  ))}
                </div>
                <input
                  type="text"
                  pattern="^#[0-9A-Fa-f]{6}$"
                  required
                  value={editColor}
                  onChange={(e) => setEditColor(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm uppercase text-slate-900"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingArea(null)}
                  className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="rounded-lg bg-[#0D9488] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0F766E] disabled:opacity-60"
                >
                  {busy ? "Saving..." : "Save Area"}
                </button>
              </div>
            </form>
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
