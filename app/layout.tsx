import type { Metadata, Viewport } from "next";
import { DM_Sans, Inter } from "next/font/google";
import { SwRegister } from "@/components/sw-register";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"], display: "swap" });
// DM Sans is close to the Terebra wordmark: used for headings and figures.
const dmSans = DM_Sans({ variable: "--font-dm-sans", subsets: ["latin"], display: "swap" });

export const metadata: Metadata = {
  title: { default: "Terebra ERP", template: "%s · Terebra ERP" },
  description: "Purchasing, stock, invoicing and M-Pesa collections for Terebra Agri Services.",
  applicationName: "Terebra ERP",
  manifest: "/manifest.json",
  appleWebApp: { title: "Terebra ERP", capable: true, statusBarStyle: "black-translucent" },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#0B0B0B",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${inter.variable} ${dmSans.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col font-sans"><SwRegister />{children}</body>
    </html>
  );
}
