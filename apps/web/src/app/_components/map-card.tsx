import type { ReactNode } from "react";

/**
 * A card floating over the map. Its corners are its controls' radius plus its
 * padding, so the two curves run parallel; a shadow draws its edge, which
 * suits whatever the map puts behind it. It's frosted glass: the map shows
 * through faintly, blurred, which ties the card to what's under it.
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
      className={`absolute z-10 rounded-[calc(var(--radius-lg)+--spacing(3.5))] bg-background/90 p-3.5 shadow-(--shadow-panel) backdrop-blur-xl backdrop-saturate-150 dark:bg-background/85 ${className}`}
    >
      {children}
    </div>
  );
}
