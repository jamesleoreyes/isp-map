import type { ErrorEvent, StackFrame } from "@sentry/browser";

/** An address's query and fragment: a URL's, or a path's, as the API's are named in errors. */
const ADDRESS_TAIL = /((?:https?:\/\/|\/)[^\s?#"'<>]*)[?#][^\s"'<>]*/gi;
/** A number precise enough to be a point on the map. */
const PRECISE = /-?\b\d{1,3}\.\d{4,}\b/g;

const scrubAddress = (address: string) =>
  address.replace(/[?#][\s\S]*/, "").replace(PRECISE, "…");

/** Text with no address's query or fragment, and no number precise enough to place someone. */
export function scrubText(text: string): string {
  return text.replace(ADDRESS_TAIL, "$1").replace(PRECISE, "…");
}

// A frame with no file of its own is named by the page's address, ?at= and all.
function scrubFrame(frame: StackFrame): void {
  if (frame.filename) frame.filename = scrubAddress(frame.filename);
  if (frame.abs_path) frame.abs_path = scrubAddress(frame.abs_path);
}

/**
 * A report of one of the site's errors, as it may leave the browser: the
 * error and where in the site's code it happened, with the page named by
 * its path alone. A query holds the map's view and the filters, so it goes
 * from every address in the report, as visits.ts cuts it for Vercel Web
 * Analytics. Nothing of the visitor stays: no request, user, breadcrumbs or
 * extra data, whatever put them there.
 */
export function scrub(event: ErrorEvent, page: string): ErrorEvent {
  event.request = undefined;
  event.user = undefined;
  event.breadcrumbs = undefined;
  event.extra = undefined;
  event.server_name = undefined;
  event.tags = { ...event.tags, page: scrubAddress(page) };
  if (event.message) event.message = scrubText(event.message);
  for (const exception of event.exception?.values ?? []) {
    if (exception.value) exception.value = scrubText(exception.value);
    for (const frame of exception.stacktrace?.frames ?? []) scrubFrame(frame);
  }
  return event;
}
