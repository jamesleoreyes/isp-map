import {
  renderShareImage,
  SHARE_ALT,
  SHARE_SIZE,
} from "./_components/share-image";

export const alt = SHARE_ALT;
export const size = SHARE_SIZE;
export const contentType = "image/png";

// Drawn once, as the site builds: no visitor waits on its fonts.
export const dynamic = "force-static";

/** The card a link to the site shows where it's shared. */
export default function OpenGraphImage() {
  return renderShareImage();
}
