"use client";

import { useEffect } from "react";

/**
 * Registers public/sw.js, which keeps the site's own files and shows
 * /offline when a page can't load. It draws nothing. Production builds
 * only, once the page has loaded, so the worker's first fetches wait for
 * the page's own. Never from the dev server: it serves localhost, where a
 * worker would get in the way of hot reloading and of every other server
 * run there, as HSTS would. There it takes away any worker a production
 * build left on the same address.
 */
export function RegisterServiceWorker() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    if (process.env.NODE_ENV !== "production") {
      unregisterAll().catch(() => undefined);
      return;
    }
    if (document.readyState === "complete") {
      register();
      return;
    }
    window.addEventListener("load", register, { once: true });
    return () => window.removeEventListener("load", register);
  }, []);
  return null;
}

function register(): void {
  // The browser asks for the worker's script afresh on every check for a
  // new one, past its own cache. Without a worker, the site works as ever.
  navigator.serviceWorker
    .register("/sw.js", { scope: "/", updateViaCache: "none" })
    .catch(() => undefined);
}

async function unregisterAll(): Promise<void> {
  const registrations = await navigator.serviceWorker.getRegistrations();
  await Promise.all(registrations.map((each) => each.unregister()));
}
