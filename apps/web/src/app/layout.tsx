import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import type { ReactNode } from "react";
import "./globals.css";
import { CountVisits } from "./_components/count-visits";
import { InlineScript } from "./_components/inline-script";
import { RegisterServiceWorker } from "./_components/register-service-worker";
import { INDEXED, SITE } from "./_lib/site";
import { THEME_SCRIPT } from "./_lib/theme-script";
import { Providers } from "./providers";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

// The icons, the share card and the manifest are files beside this one,
// which Next links from every page.
export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: { default: SITE.title, template: `%s · ${SITE.name}` },
  description: SITE.description,
  applicationName: SITE.name,
  openGraph: {
    type: "website",
    siteName: SITE.name,
    locale: "en_US",
    // Read from each page's own path, so every page shares its own address.
    url: "./",
  },
  twitter: { card: "summary_large_image" },
  // Opened from a phone's home screen, the site is an app of its own, as
  // the manifest's display says too. Next writes the standard name for
  // that, and Safari is given its own, which its status bar style also
  // needs. The default bar takes the theme color below, light or dark,
  // with text that reads on it; a translucent one would lay white text
  // over the light map.
  appleWebApp: { capable: true, title: SITE.name, statusBarStyle: "default" },
  other: { "apple-mobile-web-app-capable": "yes" },
  // Speeds and counts aren't phone numbers, so Safari shouldn't link them.
  formatDetection: { telephone: false },
  category: "utilities",
  robots: INDEXED ? null : { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // The site draws light or dark, and theme.css says which to the browser.
  colorScheme: "light dark",
  // The browser's own bars take theme.css's background, light or dark.
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#121722" },
  ],
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    // The head's script sets data-theme before the first paint, so React
    // finds an attribute it didn't write.
    <html lang="en" className={inter.variable} suppressHydrationWarning>
      <head>
        <InlineScript html={THEME_SCRIPT} />
      </head>
      <body>
        <Providers>{children}</Providers>
        <RegisterServiceWorker />
        <CountVisits />
      </body>
    </html>
  );
}
