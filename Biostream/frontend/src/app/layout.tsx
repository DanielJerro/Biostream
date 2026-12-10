import type { Metadata } from "next";
import "./globals.css";
import { BiostreamProvider } from "@/context/BiostreamContext";
import { AppShell } from "@/components/layout/AppShell";

export const metadata: Metadata = {
  title: "BIOSTREAM | Strategic Ventures — Multimodal Biosignal & 3D Biomechanics",
  description:
    "One Platform. Every Signal. Complete Human Insight. Real-time EEG, EMG, ECG, TMS, Eye Tracking, and 3D Blender Biomechanics platform.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Open+Sans:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="antialiased bg-[#F8FAFC] text-[#1E293B]">
        <BiostreamProvider>
          <AppShell>{children}</AppShell>
        </BiostreamProvider>
      </body>
    </html>
  );
}
