import { type ReactNode, useId } from "react";
import { InfoTip } from "./info-tip";

/**
 * A titled group of the filter bar's controls. The title, and a unit
 * beside it, name the group for screen readers; an ⓘ by the title can
 * say what its terms mean.
 */
export function Section({
  title,
  aside,
  info,
  children,
}: {
  title: string;
  /** What the group's values are in, at the title's end: "Mbps". */
  aside?: string;
  /** What the group's terms mean, behind an ⓘ. */
  info?: ReactNode;
  children: (titleId: string) => ReactNode;
}) {
  const titleId = useId();
  const asideId = useId();
  return (
    <fieldset
      aria-labelledby={aside ? `${titleId} ${asideId}` : titleId}
      className="flex min-w-0 flex-col gap-2.5"
    >
      <div className="flex items-center justify-between gap-3">
        <span className="flex items-center gap-1">
          <h3 id={titleId} className="font-semibold text-sm">
            {title}
          </h3>
          {info && <InfoTip label={title}>{info}</InfoTip>}
        </span>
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
  info,
  children,
}: {
  label: string;
  /** What the label means, behind an ⓘ. */
  info?: ReactNode;
  children: (labelId: string) => ReactNode;
}) {
  const id = useId();
  return (
    <div className="grid gap-1.5 sm:grid-cols-[4.5rem_minmax(0,1fr)] sm:items-center sm:gap-3">
      <span className="flex items-center gap-0.5">
        <span id={id} className="text-muted-foreground text-xs">
          {label}
        </span>
        {info && <InfoTip label={label}>{info}</InfoTip>}
      </span>
      {children(id)}
    </div>
  );
}
