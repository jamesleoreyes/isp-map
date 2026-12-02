"use client";

import {
  ToggleGroup,
  ToggleGroupItem,
} from "@isp-map/ui/components/toggle-group";
import { cn } from "@isp-map/ui/lib/utils";
import {
  type RefObject,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

/** One option of a segmented control. */
export type Segment<T extends string = string> = { value: T; label: string };

// A track with the chosen option raised out of it: light enough that a row
// of them never outweighs what they filter. The track's corners are an
// option's radius plus its padding, so the two curves run parallel.
const TRACK = "relative rounded-lg bg-muted p-0.5";
// The options sit over the thumb, which raises the chosen one.
const OPTION =
  "relative rounded-md px-2.5 text-muted-foreground text-sm transition-[color] duration-150 ease-out hover:bg-transparent hover:text-foreground data-pressed:bg-transparent data-pressed:text-foreground";
// Filling its row, the options share the width evenly; otherwise each is as
// wide as its name, which a shared width would cut short.
const SHARED = "flex-1 px-2";
// The raised part slides to the option chosen over 200ms, with the site's
// ease-out, so the eye follows the change. It takes its first place, and
// any after a resize, without moving.
const THUMB =
  "pointer-events-none absolute inset-y-0.5 left-0 rounded-md bg-background shadow-(--shadow-raised) transition-[translate,width] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] data-[moving=false]:transition-none data-[shown=false]:opacity-0 motion-reduce:transition-none dark:bg-input";

type Thumb = { left: number; width: number; moving: boolean };

/**
 * Where the chosen option is in the track. A new choice slides it there;
 * the first, a resize, and a track coming out of hiding only place it.
 */
function useThumb(
  track: RefObject<HTMLDivElement | null>,
  value: string,
): Thumb | null {
  const [thumb, setThumb] = useState<Thumb | null>(null);
  const shown = useRef<string | null>(null);
  const place = useCallback(
    (moving: boolean) => {
      const chosen =
        track.current?.querySelector<HTMLElement>("[data-pressed]");
      if (!chosen || chosen.offsetWidth === 0) {
        setThumb(null);
        return;
      }
      setThumb({ left: chosen.offsetLeft, width: chosen.offsetWidth, moving });
    },
    [track],
  );
  useLayoutEffect(() => {
    place(shown.current !== null && shown.current !== value);
    shown.current = value;
  }, [place, value]);
  useEffect(() => {
    const element = track.current;
    if (!element) return;
    const observer = new ResizeObserver(() => place(false));
    observer.observe(element);
    return () => observer.disconnect();
  }, [track, place]);
  return thumb;
}

/** A choice of one among a few, as a segmented control. */
export function Segmented<T extends string>({
  labelledBy,
  options,
  value,
  onChange,
  fill = true,
}: {
  /** The ids of what names the control. */
  labelledBy: string;
  options: readonly Segment<T>[];
  value: T;
  onChange: (next: T) => void;
  /** Whether it fills its row, its options sharing the width. */
  fill?: boolean;
}) {
  const track = useRef<HTMLDivElement>(null);
  const thumb = useThumb(track, value);
  return (
    <ToggleGroup
      ref={track}
      aria-labelledby={labelledBy}
      size="sm"
      value={[value]}
      onValueChange={(next) => {
        if (next[0]) onChange(next[0] as T);
      }}
      className={cn(TRACK, fill && "w-full")}
    >
      <span
        aria-hidden="true"
        data-shown={thumb !== null}
        data-moving={thumb?.moving ?? false}
        className={THUMB}
        style={
          thumb
            ? { translate: `${thumb.left}px 0`, width: thumb.width }
            : undefined
        }
      />
      {options.map((option) => (
        <ToggleGroupItem
          key={option.value}
          value={option.value}
          className={cn(OPTION, fill && SHARED)}
        >
          {option.label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
