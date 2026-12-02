import { MARK_PATH, MARK_VIEWBOX } from "./mark";

/**
 * The site's mark, drawn in the text's color with its antenna cut out, so
 * whatever is behind shows through. It sits beside a name, so readers skip it.
 */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox={MARK_VIEWBOX}
      className={className}
      fill="currentColor"
      aria-hidden="true"
    >
      <path fillRule="evenodd" d={MARK_PATH} />
    </svg>
  );
}
