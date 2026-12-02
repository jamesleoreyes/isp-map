import { ImageResponse } from "next/og";
import { SITE } from "../_lib/site";
import { MARK_PATH, MARK_VIEWBOX } from "./mark";
import { CARD } from "./share-colors";
import { shareField, shareRiver } from "./share-field";
import { cardFonts } from "./share-fonts";

/** The card a link to the site shows where it's shared, at the size every network asks for. */
export const SHARE_SIZE = { width: 1200, height: 630 };
export const SHARE_ALT = `${SITE.name}: ${SITE.tagline}`;

const SOURCE = "Data: FCC Broadband Data Collection";
const PAD = 72;

/** The map's hexagons, colored by the share of homes served, and a river over them. */
function Field() {
  const { width, height } = SHARE_SIZE;
  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      style={{ position: "absolute", left: 0, top: 0 }}
      aria-hidden="true"
    >
      {shareField(width, height).map((layer) => (
        <path key={layer.color} fill={layer.color} d={layer.d} />
      ))}
      <path
        d={shareRiver(height)}
        fill="none"
        stroke={CARD.water}
        strokeWidth={13}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** The mark and the site's name, side by side, as one. */
function Lockup() {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 26 }}>
      <svg width={92} height={92} viewBox={MARK_VIEWBOX} aria-hidden="true">
        <path fill={CARD.signal} fillRule="evenodd" d={MARK_PATH} />
      </svg>
      <div
        style={{
          fontSize: 100,
          fontWeight: 600,
          letterSpacing: "-0.035em",
          color: CARD.ink,
        }}
      >
        {SITE.name}
      </div>
    </div>
  );
}

/** The name, and the question the site answers, down the card's left. */
function Words() {
  return (
    <div
      style={{
        position: "absolute",
        left: PAD,
        top: PAD,
        bottom: PAD,
        width: 600,
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        gap: 30,
      }}
    >
      <Lockup />
      <div style={{ fontSize: 40, lineHeight: 1.3, color: CARD.slate }}>
        {SITE.tagline}
      </div>
    </div>
  );
}

/** Where the data is from, at the card's foot. */
function Source() {
  return (
    <div
      style={{
        position: "absolute",
        left: PAD,
        bottom: PAD - 8,
        fontSize: 24,
        color: CARD.slate,
      }}
    >
      {SOURCE}
    </div>
  );
}

/** The share card: the site's name and what it answers, beside a patch of its map. */
export async function renderShareImage(): Promise<ImageResponse> {
  const fonts = await cardFonts(SITE.name + SITE.tagline + SOURCE);
  return new ImageResponse(
    <div
      style={{
        display: "flex",
        width: "100%",
        height: "100%",
        position: "relative",
        background: CARD.paper,
        fontFamily: "Inter",
      }}
    >
      <Field />
      <Words />
      <Source />
    </div>,
    { ...SHARE_SIZE, fonts },
  );
}
