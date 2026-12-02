import { cn } from "@isp-map/ui/lib/utils";
import { createContext, useContext } from "react";

/**
 * The letter a place compared goes by, on its panel and on its mark on the
 * map; dashed for the next place to come.
 */
export function Letter({
  letter,
  next = false,
}: {
  letter: string;
  next?: boolean;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "grid size-5 shrink-0 place-items-center rounded-full font-semibold text-[0.6875rem]",
        next
          ? "border border-muted-foreground/50 border-dashed text-muted-foreground"
          : "bg-foreground text-background",
      )}
    >
      {letter}
    </span>
  );
}

/**
 * How the places compared order their providers, all in one order: the
 * cheapest first or not, and each provider's place in that order.
 */
export type SharedOrder = { byPrice: boolean; rank: (ispId: number) => number };

/**
 * The place a panel stands for while places are compared, in tabs: the
 * letter it goes by, and its name, which for a hexagon says it's an area,
 * in its neighborhood or town. A panel heads itself with them, and its ×
 * takes the place out of the comparison. Its lists keep to the order the
 * comparison sets, whose toggle and key it leaves to the comparison.
 */
export type PanelPlace = { letter: string; title: string; order?: SharedOrder };

const ComparedContext = createContext<PanelPlace | null>(null);

export const ComparedPanel = ComparedContext.Provider;

/** The place compared this panel stands for, if it's one. */
export function useComparedPanel(): PanelPlace | null {
  return useContext(ComparedContext);
}
