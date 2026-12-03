import {
  captureException,
  dedupeIntegration,
  eventFiltersIntegration,
  globalHandlersIntegration,
  init,
  linkedErrorsIntegration,
} from "@sentry/browser";
import type { Early } from "./error-reports.ts";
import { scrub } from "./error-scrub.ts";
import { DEPLOY } from "./settings.ts";

/**
 * Sentry's browser SDK, as the site's error reports use it: errors nothing
 * caught, which the browser reports to the page, and nothing else. No
 * breadcrumbs, which would hold the addresses of Mapbox's searches; no
 * page address, headers or sessions; and the server is asked not to keep
 * the visitor's IP address. error-reports.ts loads this once the page is
 * idle, and hands it the errors from before.
 */
export function start(dsn: string, early: readonly Early[]): void {
  init({
    dsn,
    release: DEPLOY.commit,
    environment: DEPLOY.environment,
    defaultIntegrations: false,
    integrations: [
      // Drops the noise every site gets, such as errors from extensions.
      eventFiltersIntegration(),
      globalHandlersIntegration(),
      linkedErrorsIntegration(),
      dedupeIntegration(),
    ],
    maxBreadcrumbs: 0,
    sendClientReports: false,
    dataCollection: {
      userInfo: false,
      cookies: false,
      httpHeaders: false,
      httpBodies: [],
      urlQueryParams: false,
    },
    beforeSend: (event) => scrub(event, window.location.pathname),
  });
  for (const { error, rejected } of early) {
    captureException(error, {
      mechanism: {
        handled: false,
        type: rejected
          ? "auto.browser.global_handlers.onunhandledrejection"
          : "auto.browser.global_handlers.onerror",
      },
    });
  }
}
