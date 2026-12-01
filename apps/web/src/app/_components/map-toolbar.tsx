"use client";

import { Button } from "@isp-map/ui/components/button";
import { Separator } from "@isp-map/ui/components/separator";
import { Spinner } from "@isp-map/ui/components/spinner";
import { cn } from "@isp-map/ui/lib/utils";
import {
  LocateFixedIcon,
  LocateOffIcon,
  MapIcon,
  MinusIcon,
  PlusIcon,
} from "lucide-react";
import {
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
  type RefObject,
  useCallback,
} from "react";
import type { MapRef } from "react-map-gl/mapbox";
import {
  type ByHand,
  type Cover,
  panelCover,
  showCountry,
  showPoint,
  ZOOM_LIMITS,
  zoomStep,
} from "../_lib/camera";
import { useCameraState } from "../_lib/use-camera-state";
import { type Locating, type Point, useLocate } from "../_lib/use-locate";

// One frosted pill, as the cards are, with its buttons' corners nested in
// its own, faded in once the map is there. On a wide screen it's a row in
// the bottom right corner, on the legend's line, and it never moves: an
// open panel stops short of it (selection-panel.tsx). On a narrow one it's
// a column at the top right, under the search.
const BAR =
  "absolute top-36 right-3 z-10 flex flex-col gap-0.5 rounded-[calc(var(--radius-lg)+--spacing(1))] bg-background/90 p-1 shadow-(--shadow-panel) backdrop-blur-xl backdrop-saturate-150 transition-opacity duration-300 ease-out starting:opacity-0 dark:bg-background/85 lg:top-auto lg:bottom-8 lg:flex-row";

// A tool that can't act now says so, and keeps its focus: a disabled
// button would drop it.
const TOOL =
  "rounded-lg transition-[scale,background-color,opacity] duration-150 ease-out active:scale-[0.96] aria-disabled:cursor-default aria-disabled:opacity-64 aria-disabled:hover:bg-transparent aria-disabled:active:scale-100";

function Tool({
  label,
  onClick,
  off = false,
  className,
  children,
}: {
  label: string;
  onClick: (event: MouseEvent) => void;
  off?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Button
      variant="ghost"
      size="icon-lg"
      aria-label={label}
      title={label}
      aria-disabled={off || undefined}
      onClick={off ? undefined : onClick}
      className={cn(TOOL, className)}
    >
      {children}
    </Button>
  );
}

const LOCATE: Record<Locating, { label: string; icon: ReactNode }> = {
  idle: { label: "Show where I am", icon: <LocateFixedIcon /> },
  locating: { label: "Finding where you are", icon: <Spinner /> },
  failed: { label: "Your location isn't available", icon: <LocateOffIcon /> },
};

/** The arrow keys move between the toolbar's buttons, as in any toolbar. */
function moveFocus(event: KeyboardEvent<HTMLDivElement>) {
  const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[
    event.key
  ];
  if (!step) return;
  const tools = [
    ...event.currentTarget.querySelectorAll<HTMLButtonElement>("button"),
  ].filter((tool) => tool.offsetParent !== null);
  const at = tools.indexOf(document.activeElement as HTMLButtonElement);
  tools[(at + step + tools.length) % tools.length]?.focus();
  event.preventDefault();
}

/** A camera move asked for here: the map, what the cards cover, and the click that asked. */
type Move = (map: MapRef, cover: Cover, byHand: ByHand) => void;
type Act = (move: Move) => (event: MouseEvent) => void;

/**
 * Zoom out and in, as − and + read left to right, + nearest the corner.
 * Each holds at its end of the map's range. A phone pinches instead.
 */
function ZoomTools({ zoom, act }: { zoom: number; act: Act }) {
  return (
    <>
      <Separator
        orientation="vertical"
        className="mx-0.5 my-auto h-5 max-lg:hidden"
      />
      <Tool
        label="Zoom out"
        className="max-lg:hidden"
        off={zoom <= ZOOM_LIMITS.min}
        onClick={act((map, cover, byHand) => zoomStep(map, cover, -1, byHand))}
      >
        <MinusIcon />
      </Tool>
      <Tool
        label="Zoom in"
        className="max-lg:hidden"
        off={zoom >= ZOOM_LIMITS.max}
        onClick={act((map, cover, byHand) => zoomStep(map, cover, 1, byHand))}
      >
        <PlusIcon />
      </Tool>
    </>
  );
}

/**
 * A compass's needle, its north half red and its south half drawn in
 * outline, turned so it points where north is on the map.
 */
function Needle({ bearing }: { bearing: number }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      style={{ rotate: `${-bearing}deg` }}
    >
      <path d="M12 3 16 12H8z" className="fill-destructive" />
      <path
        d="M12 21 8 12h8z"
        className="fill-none stroke-current"
        strokeWidth={1.75}
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * Turns the map back to north and flat, there only while it's turned or
 * tilted, its needle pointing north. It comes at the end away from the
 * corner the toolbar's pinned to, so nothing else moves when it does.
 */
function Compass({ bearing, act }: { bearing: number; act: Act }) {
  return (
    <Tool
      label="Turn the map north"
      className="starting:opacity-0 max-lg:order-last"
      onClick={act((map, _cover, byHand) =>
        map.resetNorthPitch({ duration: 400 }, byHand),
      )}
    >
      <Needle bearing={bearing} />
    </Tool>
  );
}

/**
 * The map's own controls, in a pill at its corner: once the map has turned
 * or tilted, point it north again; find where the visitor is; show the
 * whole country; and zoom out and in.
 */
export function MapToolbar({
  mapRef,
  ready,
  wide,
  panelOpen,
  onLocated,
}: {
  mapRef: RefObject<MapRef | null>;
  ready: boolean;
  wide: boolean;
  panelOpen: boolean;
  onLocated: (point: Point) => void;
}) {
  const camera = useCameraState(mapRef, ready);
  const act: Act = (move) => (event) => {
    const map = mapRef.current;
    if (!map) return;
    const cover = panelCover(map, wide, panelOpen);
    move(map, cover, { originalEvent: event.nativeEvent });
  };
  const found = useCallback(
    (point: Point) => {
      const map = mapRef.current;
      if (map) showPoint(map, point, panelCover(map, wide, panelOpen));
      onLocated(point);
    },
    [mapRef, wide, panelOpen, onLocated],
  );
  const locate = useLocate(found);
  if (!camera) return null;
  const turned = camera.bearing !== 0 || camera.pitch !== 0;
  return (
    <div
      role="toolbar"
      aria-label="Map controls"
      aria-orientation={wide ? "horizontal" : "vertical"}
      onKeyDown={moveFocus}
      className={BAR}
    >
      {turned && <Compass bearing={camera.bearing} act={act} />}
      <Tool
        label={LOCATE[locate.state].label}
        off={locate.state === "locating"}
        onClick={locate.locate}
      >
        {LOCATE[locate.state].icon}
      </Tool>
      <Tool
        label="Show the whole country"
        onClick={act((map, cover, byHand) => showCountry(map, cover, byHand))}
      >
        <MapIcon />
      </Tool>
      <ZoomTools zoom={camera.zoom} act={act} />
      <span className="sr-only" aria-live="polite">
        {locate.state === "failed" ? LOCATE.failed.label : ""}
      </span>
    </div>
  );
}
