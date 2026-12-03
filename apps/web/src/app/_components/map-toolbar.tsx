"use client";

import { Separator } from "@isp-map/ui/components/separator";
import { MapIcon, MinusIcon, PlusIcon } from "lucide-react";
import {
  type KeyboardEvent,
  type MouseEvent,
  memo,
  type RefObject,
} from "react";
import type { MapRef } from "react-map-gl/mapbox";
import { type ByHand, showCountry, zoomStep } from "../_lib/camera";
import { type Cover, panelCover } from "../_lib/cover";
import { type CameraState, useCameraState } from "../_lib/use-camera-state";
import type { FindMe } from "../_lib/use-locate";
import { LocateTool, ShareTool, type Side, Tool } from "./toolbar-tools";

// One frosted pill, as the cards are, with its buttons' corners nested in
// its own, faded in once the map is there. On a wide screen it's a row in
// the map's bottom right corner, on the legend's line, and it rides the
// edge of the panel beside the map as the panel slides in and out
// (dock.ts). On a narrow one it's a column at the top right, under the
// search.
const BAR =
  "absolute top-36 right-3 z-10 flex flex-col gap-0.5 rounded-[calc(var(--radius-lg)+--spacing(1))] bg-background/90 p-1 shadow-(--shadow-panel) backdrop-blur-xl backdrop-saturate-150 transition-opacity duration-300 ease-out starting:opacity-0 dark:bg-background/85 lg:top-auto lg:bottom-8 lg:flex-row";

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
function ZoomTools({
  camera,
  act,
}: {
  camera: Pick<CameraState, "atMin" | "atMax">;
  act: Act;
}) {
  const { atMin: out, atMax: most } = camera;
  return (
    <>
      <Separator
        orientation="vertical"
        className="mx-0.5 my-auto h-5 max-lg:hidden"
      />
      <Tool
        label={out ? "Zoomed all the way out" : "Zoom out"}
        side="top"
        keys={["−"]}
        className="max-lg:hidden"
        off={out}
        onClick={act((map, cover, byHand) => zoomStep(map, cover, -1, byHand))}
      >
        <MinusIcon />
      </Tool>
      <Tool
        label={most ? "Zoomed all the way in" : "Zoom in"}
        side="top"
        keys={["+"]}
        className="max-lg:hidden"
        off={most}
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
function Compass({
  bearing,
  side,
  act,
}: {
  bearing: number;
  side: Side;
  act: Act;
}) {
  return (
    <Tool
      label="Turn the map north"
      side={side}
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
 * whole country; share this view; and zoom out and in. Each names itself in a tooltip,
 * over the row on a wide screen and beside the column on a narrow one.
 */
export const MapToolbar = memo(function MapToolbar({
  mapRef,
  ready,
  wide,
  panelOpen,
  find,
  shareUrl,
}: {
  mapRef: RefObject<MapRef | null>;
  ready: boolean;
  wide: boolean;
  panelOpen: boolean;
  find: FindMe;
  shareUrl: (href: string) => string;
}) {
  const camera = useCameraState(mapRef, ready);
  const act: Act = (move) => (event) => {
    const map = mapRef.current;
    if (!map) return;
    const cover = panelCover(map, wide, panelOpen);
    move(map, cover, { originalEvent: event.nativeEvent });
  };
  if (!camera) return null;
  const side: Side = wide ? "top" : "left";
  const turned = camera.bearing !== 0 || camera.pitch !== 0;
  return (
    <div
      data-slot="map-toolbar"
      role="toolbar"
      aria-label="Map controls"
      aria-orientation={wide ? "horizontal" : "vertical"}
      onKeyDown={moveFocus}
      className={BAR}
    >
      {turned && <Compass bearing={camera.bearing} side={side} act={act} />}
      <LocateTool find={find} side={side} />
      <Tool
        label="Show the whole country"
        side={side}
        onClick={act((map, cover, byHand) => showCountry(map, cover, byHand))}
      >
        <MapIcon />
      </Tool>
      <ShareTool side={side} wide={wide} shareUrl={shareUrl} />
      <ZoomTools camera={camera} act={act} />
    </div>
  );
});
