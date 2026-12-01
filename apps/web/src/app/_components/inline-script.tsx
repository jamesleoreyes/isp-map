"use client";

/**
 * A script the browser runs as it parses the server's page, before the
 * first paint. The client renders it inert (text/plain), since React never
 * runs a script it renders itself and warns about one that looks runnable.
 */
export function InlineScript({ html }: { html: string }) {
  return (
    <script
      type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
      suppressHydrationWarning
      // biome-ignore lint/security/noDangerouslySetInnerHtml: only the site's own constants
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
