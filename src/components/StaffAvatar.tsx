import { cn } from "@/lib/cn";
import { getInitials } from "@/lib/schedule-utils";

interface StaffAvatarProps {
  name: string;
  colorHex: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}

const SIZE_CLASSES = {
  sm: "h-7 w-7 text-[11px]",
  md: "h-9 w-9 text-xs",
  lg: "h-11 w-11 text-sm",
} as const;

export function StaffAvatar({
  name,
  colorHex,
  size = "md",
  className,
}: StaffAvatarProps) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-lg font-display font-bold tracking-wide text-white shadow-xs ring-1 ring-black/10 select-none",
        SIZE_CLASSES[size],
        className
      )}
      style={{ backgroundColor: colorHex }}
      aria-hidden="true"
    >
      {getInitials(name)}
    </span>
  );
}
