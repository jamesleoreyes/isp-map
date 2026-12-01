import { type ReactNode, useId } from "react";

/**
 * A titled group of the filter bar's controls. The title, and a unit
 * beside it, name the group for screen readers.
 */
export function Section({
  title,
  aside,
  children,
}: {
  title: string;
  /** What the group's values are in, at the title's end: "Mbps". */
  aside?: string;
  children: (titleId: string) => ReactNode;
}) {
  const titleId = useId();
  const asideId = useId();
  return (
    <fieldset
      aria-labelledby={aside ? `${titleId} ${asideId}` : titleId}
      className="flex min-w-0 flex-col gap-2.5"
    >
      <div className="flex items-baseline justify-between gap-3">
        <h3 id={titleId} className="font-semibold text-sm">
          {title}
        </h3>
        {aside && (
          <span id={asideId} className="text-muted-foreground text-xs">
            {aside}
          </span>
        )}
      </div>
      {children(titleId)}
    </fieldset>
  );
}

/**
 * A labelled control in a section: the label beside it, in a column all
 * the labels share, or above it on a phone.
 */
export function Field({
  label,
  children,
}: {
  label: string;
  children: (labelId: string) => ReactNode;
}) {
  const id = useId();
  return (
    <div className="grid gap-1.5 sm:grid-cols-[4.5rem_minmax(0,1fr)] sm:items-center sm:gap-3">
      <span id={id} className="text-muted-foreground text-xs">
        {label}
      </span>
      {children(id)}
    </div>
  );
}
