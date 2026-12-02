import type { ImageResponse } from "next/og";

type Font = NonNullable<
  NonNullable<ConstructorParameters<typeof ImageResponse>[1]>["fonts"]
>[number];

/** Long enough for Google Fonts to answer, short enough that the build never hangs on it. */
const WAIT = 10_000;

/**
 * Inter at one weight, cut down to the card's own letters, from Google
 * Fonts as next/font fetches the page's. Null when it can't be had.
 */
async function inter(weight: 400 | 600, text: string): Promise<Font | null> {
  try {
    const query = `family=Inter:wght@${weight}&text=${encodeURIComponent(text)}`;
    const css = await fetch(`https://fonts.googleapis.com/css2?${query}`, {
      signal: AbortSignal.timeout(WAIT),
    }).then((response) => response.text());
    const url = /src: url\((.+?)\) format\('(?:opentype|truetype)'\)/.exec(
      css,
    )?.[1];
    if (!url) throw new Error("Google Fonts sent no font.");
    const font = await fetch(url, { signal: AbortSignal.timeout(WAIT) });
    if (!font.ok) throw new Error(`Google Fonts answered ${font.status}.`);
    return { name: "Inter", data: await font.arrayBuffer(), weight };
  } catch (error) {
    console.warn(`The share card is drawn without Inter ${weight}.`, error);
    return null;
  }
}

/**
 * The share card's fonts: Inter in the two weights it uses. The card is
 * drawn once, as the site builds, so this runs then and never for a
 * visitor. Without them the card falls back to next/og's own font.
 */
export async function cardFonts(text: string): Promise<Font[]> {
  const fonts = await Promise.all([inter(400, text), inter(600, text)]);
  return fonts.filter((font) => font !== null);
}
