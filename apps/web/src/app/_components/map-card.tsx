import type { ReactNode } from "react";

/**
 * A card floating over the map. Its corners are its controls' radius plus its
 * padding, so the two curves run parallel; a shadow draws its edge, which
 * suits whatever the map puts behind it.
 */
export function MapCard({
  className,
  children,
}: {
  className: string;
  children: ReactNode;
}) {
  return (
    <div
      className={`absolute z-10 rounded-[calc(var(--radius-lg)+--spacing(3.5))] bg-background/95 p-3.5 shadow-(--shadow-panel) backdrop-blur ${className}`}
    >
      {children}
    </div>
  );
}
