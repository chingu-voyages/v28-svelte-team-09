"use client";

import Link from "next/link";
import { useState } from "react";
import { Check, Copy, ExternalLink, Send, ShieldCheck, X } from "lucide-react";
import { formatWeekRange } from "@/lib/schedule-utils";

interface PublishModalProps {
  open: boolean;
  onClose: () => void;
  companySlug: string;
  companyName: string;
  weekStart: string;
  draftCount: number;
  affectedStaffCount: number;
  totalPublishedCount: number;
  onPublished: (count: number) => void;
}

export function PublishModal({
  open,
  onClose,
  companySlug,
  companyName,
  weekStart,
  draftCount,
  affectedStaffCount,
  totalPublishedCount,
  onPublished,
}: PublishModalProps) {
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [justPublishedCount, setJustPublishedCount] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const publicPath = `/published/${companySlug}`;
  const fullShareUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}${publicPath}`
      : `https://dshift.vercel.app${publicPath}`;

  async function handleCopyLink() {
    try {
      await navigator.clipboard.writeText(fullShareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  async function handlePublish() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/schedule/publish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ weekStart }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to publish draft shifts");
        return;
      }
      setJustPublishedCount(data.publishedCount ?? draftCount);
      onPublished(data.publishedCount ?? draftCount);
    } catch {
      setError("Network error while publishing shifts");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="publish-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          setJustPublishedCount(null);
          onClose();
        }
      }}
    >
      <div className="w-full max-w-md overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between bg-[#0F172A] px-5 py-4 text-white">
          <div className="flex items-center gap-2.5">
            <Send className="h-5 w-5 text-teal-400" />
            <div>
              <h2 id="publish-modal-title" className="font-display text-base font-semibold">
                Publish Weekly Schedule
              </h2>
              <p className="font-mono text-xs text-slate-400">{formatWeekRange(weekStart)}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setJustPublishedCount(null);
              onClose();
            }}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-white"
            aria-label="Close publish modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
              {error}
            </div>
          )}

          {justPublishedCount !== null ? (
            <div className="rounded-xl border border-teal-200 bg-teal-50 p-4">
              <div className="flex items-center gap-2 text-teal-800">
                <ShieldCheck className="h-5 w-5 text-teal-600" />
                <p className="font-display text-sm font-bold">
                  Published {justPublishedCount} draft{" "}
                  {justPublishedCount === 1 ? "shift" : "shifts"}!
                </p>
              </div>
              <p className="mt-1 text-xs text-teal-700">
                The live public roster for <strong>{companyName}</strong> is now up to date.
                Share the read-only link below with your team.
              </p>
            </div>
          ) : draftCount > 0 ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
              <p className="font-display text-sm font-bold text-amber-950">
                Ready to publish {draftCount} unpublished{" "}
                {draftCount === 1 ? "shift" : "shifts"}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-amber-900/90">
                Publishing locks in draft shifts for{" "}
                <strong className="font-mono">{affectedStaffCount}</strong>{" "}
                {affectedStaffCount === 1 ? "team member" : "team members"} and makes them
                visible on your public read-only staff roster.
              </p>
            </div>
          ) : (
            <div className="rounded-xl border border-teal-200 bg-teal-50 p-4">
              <div className="flex items-center gap-2 text-teal-900">
                <ShieldCheck className="h-5 w-5 text-teal-600" />
                <p className="font-display text-sm font-bold">All shifts are published</p>
              </div>
              <p className="mt-1 text-xs text-teal-800">
                All <strong className="font-mono">{totalPublishedCount}</strong> shifts for this
                week are live on your public staff roster.
              </p>
            </div>
          )}

          {/* Shareable No-Auth Public Link */}
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Shareable Read-Only Staff Roster Link (No Login Required)
            </label>
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                readOnly
                value={fullShareUrl}
                className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-700 focus:outline-none"
              />
              <button
                type="button"
                onClick={handleCopyLink}
                className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-teal-600" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copy
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-4">
            <Link
              href={publicPath}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              Open Public Roster
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setJustPublishedCount(null);
                  onClose();
                }}
                className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                Close
              </button>

              {draftCount > 0 && justPublishedCount === null && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={handlePublish}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0D9488] px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#0F766E] disabled:opacity-60"
                >
                  <Send className="h-3.5 w-3.5" />
                  {busy ? "Publishing..." : `Publish ${draftCount} Shifts`}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
