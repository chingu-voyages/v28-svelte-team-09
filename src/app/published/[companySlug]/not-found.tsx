import Link from "next/link";
import { DShiftLogo } from "@/components/DShiftLogo";

export default function PublishedNotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F4F5F7] px-4 text-center">
      <DShiftLogo tone="dark" className="mb-6" />
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <h1 className="font-display text-xl font-bold text-slate-900">
          Published Roster Not Found
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          We couldn&apos;t find a company schedule matching that URL. Double-check the link
          from your manager or open the live Polar Express Café demo roster.
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          <Link
            href="/published/polar-express-cafe"
            className="rounded-lg bg-[#0D9488] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#0F766E]"
          >
            View Polar Express Café Roster
          </Link>
          <Link
            href="/schedule"
            className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            Open Schedule Board
          </Link>
        </div>
      </div>
    </div>
  );
}
