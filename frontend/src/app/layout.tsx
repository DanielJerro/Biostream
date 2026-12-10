import type { Metadata } from "next";
import "./globals.css";
import { BiostreamProvider } from "@/context/BiostreamContext";
import { AppShell } from "@/components/layout/AppShell";

export const metadata: Metadata = {
  title: "BIOSTREAM | Strategic Ventures — Multimodal Biosignal & 3D Biomechanics",
  description:
    "One Platform. Every Signal. Complete Human Insight. Real-time EEG, EMG, ECG, TMS, Eye Tracking, and 3D Biomechanics platform.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="antialiased bg-[#060B16] text-slate-100">
        <BiostreamProvider>
          <AppShell>{children}</AppShell>
        </BiostreamProvider>
      </body>
    </html>
  );
}
