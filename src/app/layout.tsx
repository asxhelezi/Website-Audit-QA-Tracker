import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { ViewProvider } from "@/lib/view-context";
import { ToastProvider } from "@/components/ui/Toast";
import { AppShell } from "@/components/layout/AppShell";
import { DiscussionNotifier } from "@/components/layout/DiscussionNotifier";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "division5 QA Tracker", template: "%s · division5 QA Tracker" },
  description: "Website audit & QA issue tracker",
  icons: { icon: "/division5-icon.png", apple: "/division5-icon.png" },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#051c29" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} antialiased`}>
      <body className="font-sans">
        <ViewProvider>
          <ToastProvider>
            <DiscussionNotifier />
            <AppShell>{children}</AppShell>
          </ToastProvider>
        </ViewProvider>
      </body>
    </html>
  );
}
