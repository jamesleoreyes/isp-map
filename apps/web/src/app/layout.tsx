import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import type { ReactNode } from "react";
import "./globals.css";
import { Providers } from "./providers";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

export const metadata: Metadata = {
  title: "ISP Map: home internet across the US",
  description:
    "See what share of homes can get the internet service you want, anywhere in the US, from the FCC's broadband data.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // The site follows the system's scheme, so the browser's own parts can too.
  colorScheme: "light dark",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={inter.variable}>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
