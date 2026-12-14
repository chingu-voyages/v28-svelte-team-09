import { cn } from "@/lib/cn";

interface DShiftLogoProps {
  className?: string;
  showWordmark?: boolean;
  tone?: "light" | "dark";
}

export function DShiftLogo({
  className,
  showWordmark = true,
  tone = "light",
}: DShiftLogoProps) {
  return (
    <span className={cn("inline-flex items-center gap-2.5 select-none", className)}>
      <svg
        width="30"
        height="30"
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect
          width="36"
          height="36"
          rx="8"
          fill={tone === "light" ? "#1E293B" : "#0F172A"}
          stroke={tone === "light" ? "#334155" : "#1E293B"}
          strokeWidth="1.5"
        />
        {/* Shift grid blocks symbolizing staggered ops coverage */}
        <rect x="6" y="7" width="12" height="5.5" rx="1.75" fill="#14B8A6" />
        <rect x="20" y="7" width="10" height="5.5" rx="1.75" fill="#475569" />
        <rect x="6" y="15.25" width="7.5" height="5.5" rx="1.75" fill="#475569" />
        <rect x="15.5" y="15.25" width="14.5" height="5.5" rx="1.75" fill="#F59E0B" />
        <rect x="6" y="23.5" width="15.5" height="5.5" rx="1.75" fill="#F8FAFC" />
        {/* Live clock pulse dot */}
        <circle cx="26.75" cy="26.25" r="3.25" fill="#14B8A6" />
      </svg>
      {showWordmark && (
        <span
          className={cn(
            "font-display text-[19px] font-bold tracking-tight leading-none",
            tone === "light" ? "text-white" : "text-slate-900"
          )}
        >
          D<span className="text-teal-400">Shift</span>
        </span>
      )}
    </span>
  );
}
