"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import {
  Building2,
  CalendarRange,
  ExternalLink,
  Layers,
  Menu,
  Users,
  X,
} from "lucide-react";
import type { SafeCompany } from "@/lib/auth";
import { cn } from "@/lib/cn";
import { DShiftLogo } from "./DShiftLogo";
import { WorkspaceModal } from "./WorkspaceModal";

interface OpsNavbarProps {
  company: SafeCompany;
  isAuthenticatedSession: boolean;
  onWorkspaceChanged?: () => void;
}

export function OpsNavbar({
  company,
  isAuthenticatedSession,
  onWorkspaceChanged,
}: OpsNavbarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [workspaceOpen, setWorkspaceOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems = [
    {
      href: "/schedule",
      label: "Schedule",
      icon: CalendarRange,
      active: pathname === "/" || pathname.startsWith("/schedule"),
    },
    {
      href: "/people",
      label: "People",
      icon: Users,
      active: pathname.startsWith("/people"),
    },
    {
      href: "/areas",
      label: "Areas",
      icon: Layers,
      active: pathname.startsWith("/areas"),
    },
  ];

  function handleWorkspaceChanged() {
    if (onWorkspaceChanged) {
      onWorkspaceChanged();
    }
    router.refresh();
  }

  return (
    <>
      <header className="no-print sticky top-0 z-30 border-b border-slate-800 bg-[#0F172A] text-white shadow-sm">
        <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-3 px-4 sm:px-6">
          {/* Left: Brand + Active Company */}
          <div className="flex min-w-0 items-center gap-3">
            <Link
              href="/schedule"
              className="rounded-md focus:outline-none focus:ring-2 focus:ring-teal-400"
            >
              <DShiftLogo tone="light" />
            </Link>

            <span className="hidden h-5 w-px bg-slate-700 sm:inline-block" aria-hidden="true" />

            <button
              type="button"
              onClick={() => setWorkspaceOpen(true)}
              className="hidden min-w-0 items-center gap-2 rounded-lg border border-slate-700/90 bg-slate-800/70 px-2.5 py-1 text-left transition hover:border-slate-600 hover:bg-slate-800 sm:inline-flex"
              title="Manage company workspace or switch account"
            >
              <Building2 className="h-3.5 w-3.5 shrink-0 text-teal-400" />
              <span className="max-w-[190px] truncate text-xs font-semibold text-slate-100">
                {company.companyName}
              </span>
              {company.isDemo && (
                <span className="rounded bg-teal-500/20 px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wide text-teal-300">
                  Live Demo
                </span>
              )}
            </button>
          </div>

          {/* Center: Main Ops Navigation (Desktop) */}
          <nav className="hidden items-center gap-1 md:flex" aria-label="Primary navigation">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition",
                    item.active
                      ? "bg-slate-800 text-white shadow-xs ring-1 ring-slate-700"
                      : "text-slate-300 hover:bg-slate-800/60 hover:text-white"
                  )}
                >
                  <Icon
                    className={cn(
                      "h-4 w-4",
                      item.active ? "text-teal-400" : "text-slate-400"
                    )}
                  />
                  {item.label}
                </Link>
              );
            })}

            <Link
              href={`/published/${company.slug}`}
              className="ml-1 inline-flex items-center gap-1.5 rounded-lg border border-teal-500/40 bg-teal-500/10 px-3 py-1.5 text-sm font-medium text-teal-300 transition hover:bg-teal-500/20 hover:text-teal-200"
            >
              Public Roster
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>
          </nav>

          {/* Right: Workspace / Account Button & Mobile Menu Toggle */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setWorkspaceOpen(true)}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-800/80 px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-teal-500/60 hover:bg-slate-800 hover:text-white"
            >
              <span className="h-2 w-2 rounded-full bg-teal-400" aria-hidden="true" />
              <span className="hidden sm:inline">
                {isAuthenticatedSession ? company.managerName : "Workspace / Sign Up"}
              </span>
              <span className="sm:hidden">Workspace</span>
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="inline-flex items-center justify-center rounded-lg border border-slate-700 p-1.5 text-slate-300 transition hover:bg-slate-800 hover:text-white md:hidden"
              aria-label="Toggle navigation menu"
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Navigation Drawer */}
        {mobileMenuOpen && (
          <div className="border-t border-slate-800 bg-slate-900 px-4 py-3 md:hidden">
            <div className="mb-2.5 flex items-center justify-between rounded-lg bg-slate-800/80 px-3 py-2 text-xs">
              <div className="flex min-w-0 items-center gap-2">
                <Building2 className="h-3.5 w-3.5 shrink-0 text-teal-400" />
                <span className="truncate font-semibold text-white">
                  {company.companyName}
                </span>
              </div>
              {company.isDemo && (
                <span className="rounded bg-teal-500/20 px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase text-teal-300">
                  Demo
                </span>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={cn(
                      "inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition",
                      item.active
                        ? "bg-slate-800 text-white ring-1 ring-slate-700"
                        : "bg-slate-800/40 text-slate-300 hover:bg-slate-800 hover:text-white"
                    )}
                  >
                    <Icon
                      className={cn(
                        "h-4 w-4",
                        item.active ? "text-teal-400" : "text-slate-400"
                      )}
                    />
                    {item.label}
                  </Link>
                );
              })}
              <Link
                href={`/published/${company.slug}`}
                onClick={() => setMobileMenuOpen(false)}
                className="inline-flex items-center gap-2 rounded-lg border border-teal-500/30 bg-teal-500/10 px-3 py-2 text-sm font-medium text-teal-300"
              >
                <ExternalLink className="h-4 w-4" />
                Public Roster
              </Link>
            </div>
          </div>
        )}
      </header>

      <WorkspaceModal
        open={workspaceOpen}
        onClose={() => setWorkspaceOpen(false)}
        company={company}
        isAuthenticatedSession={isAuthenticatedSession}
        onWorkspaceChanged={handleWorkspaceChanged}
      />
    </>
  );
}
