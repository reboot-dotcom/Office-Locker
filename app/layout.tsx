import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";

import BrandingProvider from "@/components/shared/BrandingProvider";
import { DEFAULT_BRANDING } from "@/lib/branding";

import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: DEFAULT_BRANDING.systemName,
  description:
    "Office Management and Equipment Tracking System",
};

export default function RootLayout({
  children,
}: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <BrandingProvider>
          {children}
        </BrandingProvider>
      </body>
    </html>
  );
}