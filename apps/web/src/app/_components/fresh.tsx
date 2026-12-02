import { cn } from "@isp-map/ui/lib/utils";
import type { ReactNode } from "react";

/**
 * A value that shows it changed: each new one comes in from faint and a
 * touch blurred, over 200ms, so a change of filter reads as the panel's
 * answer moving, not its text swapped. The key is the value itself, so
 * only a new value plays it.
 */
export function Fresh({
  value,
  className,
  children,
}: {
  value: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      key={value}
      className={cn(
        "transition-[opacity,filter] duration-200 ease-out starting:opacity-40 starting:blur-[2px]",
        className,
      )}
    >
      {children}
    </span>
  );
}
