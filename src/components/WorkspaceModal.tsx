"use client";

import { useState } from "react";
import { Building2, Check, LogIn, LogOut, Settings2, UserPlus, X } from "lucide-react";
import type { SafeCompany } from "@/lib/auth";
import { formatCurrency } from "@/lib/schedule-utils";

interface WorkspaceModalProps {
  open: boolean;
  onClose: () => void;
  company: SafeCompany;
  isAuthenticatedSession: boolean;
  onWorkspaceChanged: () => void;
}

type TabKey = "workspace" | "signup" | "login";

export function WorkspaceModal({
  open,
  onClose,
  company,
  isAuthenticatedSession,
  onWorkspaceChanged,
}: WorkspaceModalProps) {
  const [tab, setTab] = useState<TabKey>("workspace");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Settings form
  const [editCompanyName, setEditCompanyName] = useState(company.companyName);
  const [editManagerName, setEditManagerName] = useState(company.managerName);
  const [editBudgetDollars, setEditBudgetDollars] = useState(
    String(Math.round(company.weeklyBudgetCents / 100))
  );
  const [settingsSaved, setSettingsSaved] = useState(false);

  // Sign Up form
  const [signupCompany, setSignupCompany] = useState("");
  const [signupManager, setSignupManager] = useState("");
  const [signupEmail, setSignupEmail] = useState("");
  const [signupPassword, setSignupPassword] = useState("");

  // Sign In form
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");

  if (!open) return null;

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSettingsSaved(false);
    setBusy(true);
    try {
      const budgetVal = Math.max(0, Math.round(Number(editBudgetDollars || 0) * 100));
      const res = await fetch("/api/company", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          companyName: editCompanyName.trim(),
          managerName: editManagerName.trim(),
          weeklyBudgetCents: budgetVal,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Unable to save settings");
        return;
      }
      setSettingsSaved(true);
      onWorkspaceChanged();
    } catch {
      setError("Network error while saving settings");
    } finally {
      setBusy(false);
    }
  }

  async function handleSignup(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          companyName: signupCompany,
          managerName: signupManager,
          email: signupEmail,
          password: signupPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Unable to create workspace");
        return;
      }
      onWorkspaceChanged();
      onClose();
    } catch {
      setError("Network error while creating workspace");
    } finally {
      setBusy(false);
    }
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: loginEmail,
          password: loginPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Invalid email or password");
        return;
      }
      onWorkspaceChanged();
      onClose();
    } catch {
      setError("Network error while signing in");
    } finally {
      setBusy(false);
    }
  }

  async function handleReturnToDemo() {
    setError(null);
    setBusy(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      onWorkspaceChanged();
      onClose();
    } catch {
      setError("Unable to switch workspace");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="workspace-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between bg-[#0F172A] px-5 py-4 text-white">
          <div className="flex items-center gap-2.5">
            <Building2 className="h-5 w-5 text-teal-400" />
            <div>
              <h2 id="workspace-modal-title" className="font-display text-base font-semibold">
                Workspace & Account
              </h2>
              <p className="text-xs text-slate-400">
                Active: <span className="font-medium text-slate-200">{company.companyName}</span>
                {company.isDemo && " (Live Demo)"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-white"
            aria-label="Close workspace modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-slate-200 bg-slate-50 px-5 pt-2">
          <button
            type="button"
            onClick={() => {
              setTab("workspace");
              setError(null);
            }}
            className={`inline-flex items-center gap-1.5 border-b-2 px-3 py-2.5 text-xs font-semibold transition ${
              tab === "workspace"
                ? "border-teal-600 text-teal-700"
                : "border-transparent text-slate-600 hover:text-slate-900"
            }`}
          >
            <Settings2 className="h-3.5 w-3.5" />
            Current Workspace
          </button>
          <button
            type="button"
            onClick={() => {
              setTab("signup");
              setError(null);
            }}
            className={`inline-flex items-center gap-1.5 border-b-2 px-3 py-2.5 text-xs font-semibold transition ${
              tab === "signup"
                ? "border-teal-600 text-teal-700"
                : "border-transparent text-slate-600 hover:text-slate-900"
            }`}
          >
            <UserPlus className="h-3.5 w-3.5" />
            Create Own Workspace
          </button>
          <button
            type="button"
            onClick={() => {
              setTab("login");
              setError(null);
            }}
            className={`inline-flex items-center gap-1.5 border-b-2 px-3 py-2.5 text-xs font-semibold transition ${
              tab === "login"
                ? "border-teal-600 text-teal-700"
                : "border-transparent text-slate-600 hover:text-slate-900"
            }`}
          >
            <LogIn className="h-3.5 w-3.5" />
            Sign In
          </button>
        </div>

        {/* Body */}
        <div className="p-5">
          {error && (
            <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
              {error}
            </div>
          )}

          {tab === "workspace" && (
            <form onSubmit={handleSaveSettings} className="space-y-4">
              <div className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-3 text-xs text-slate-600">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span>
                    Public Roster Slug:{" "}
                    <code className="font-mono font-semibold text-slate-900">
                      /published/{company.slug}
                    </code>
                  </span>
                  <span className="rounded bg-teal-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-teal-800">
                    Budget {formatCurrency(company.weeklyBudgetCents)}/wk
                  </span>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Company Name
                  </label>
                  <input
                    type="text"
                    required
                    value={editCompanyName}
                    onChange={(e) => setEditCompanyName(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Manager Name
                  </label>
                  <input
                    type="text"
                    required
                    value={editManagerName}
                    onChange={(e) => setEditManagerName(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Weekly Labor Budget (USD)
                </label>
                <div className="relative">
                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-mono text-sm text-slate-400">
                    $
                  </span>
                  <input
                    type="number"
                    min="0"
                    step="50"
                    value={editBudgetDollars}
                    onChange={(e) => setEditBudgetDollars(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 py-2 pl-7 pr-3 font-mono text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                {isAuthenticatedSession && !company.isDemo ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleReturnToDemo}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Sign Out to Demo
                  </button>
                ) : (
                  <span className="text-xs text-slate-500">
                    All edits persist live in Postgres.
                  </span>
                )}

                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0D9488] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#0F766E] disabled:opacity-60"
                >
                  {settingsSaved ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      Saved
                    </>
                  ) : busy ? (
                    "Saving..."
                  ) : (
                    "Save Workspace Settings"
                  )}
                </button>
              </div>
            </form>
          )}

          {tab === "signup" && (
            <form onSubmit={handleSignup} className="space-y-3.5">
              <p className="text-xs leading-relaxed text-slate-600">
                Launch a separate persistent company workspace with your own staff roster,
                work areas, labor budget, and dedicated shareable{" "}
                <code className="font-mono text-slate-800">/published/[your-slug]</code> URL.
              </p>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Company Name
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Northstar Roasters"
                    value={signupCompany}
                    onChange={(e) => setSignupCompany(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Manager Name
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Maya Chen"
                    value={signupManager}
                    onChange={(e) => setSignupManager(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Work Email
                </label>
                <input
                  type="email"
                  required
                  placeholder="maya@northstar.co"
                  value={signupEmail}
                  onChange={(e) => setSignupEmail(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Password (min. 6 characters)
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  placeholder="••••••••"
                  value={signupPassword}
                  onChange={(e) => setSignupPassword(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                />
              </div>

              <div className="flex justify-end pt-1">
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0D9488] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#0F766E] disabled:opacity-60"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  {busy ? "Creating..." : "Create Workspace"}
                </button>
              </div>
            </form>
          )}

          {tab === "login" && (
            <form onSubmit={handleLogin} className="space-y-3.5">
              <div className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
                Demo account:{" "}
                <code className="font-mono font-semibold text-slate-900">
                  manager@polarexpress.cafe
                </code>{" "}
                / <code className="font-mono font-semibold text-slate-900">demo1234</code>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Email
                </label>
                <input
                  type="email"
                  required
                  placeholder="manager@company.com"
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Password
                </label>
                <input
                  type="password"
                  required
                  placeholder="••••••••"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                />
              </div>

              <div className="flex justify-end pt-1">
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0D9488] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#0F766E] disabled:opacity-60"
                >
                  <LogIn className="h-3.5 w-3.5" />
                  {busy ? "Signing in..." : "Sign In"}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
