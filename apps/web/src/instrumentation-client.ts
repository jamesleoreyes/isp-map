// Runs in the browser before the page hydrates, as Next's
// instrumentation-client convention promises, so the site's error reports
// start before anything can fail. It loads nothing more until the page is
// idle.
import { startReporting } from "./app/_lib/error-reports.ts";

startReporting();
