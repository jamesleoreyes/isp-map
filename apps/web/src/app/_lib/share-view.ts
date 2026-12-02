/** How sharing the view went. */
export type Shared = "shared" | "copied" | "cancelled" | "failed";

/**
 * Shares the page's address: the map's view, as coarse as the page keeps
 * it, and the filters, never an address searched. A touch screen opens its
 * own share sheet, where there is one; anything else copies the link.
 */
export async function shareView(): Promise<Shared> {
  const url = window.location.href;
  const touch = window.matchMedia("(pointer: coarse)").matches;
  if (touch && typeof navigator.share === "function") {
    try {
      await navigator.share({ url, title: document.title });
      return "shared";
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        return "cancelled";
      }
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    return "copied";
  } catch {
    return "failed";
  }
}
