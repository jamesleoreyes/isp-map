import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import type { ReactNode } from "react";
import "./globals.css";
import { InlineScript } from "./_components/inline-script";
import { THEME_SCRIPT } from "./_lib/theme-script";
import { Providers } from "./providers";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

export const metadata: Metadata = {
  title: "ISP Map: Home internet across the US",
  description:
    "See what share of homes can get the internet service you want, anywhere in the US, from the FCC's broadband data.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // The site draws light or dark, and theme.css says which to the browser.
  colorScheme: "light dark",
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
      </body>
    </html>
  );
}
