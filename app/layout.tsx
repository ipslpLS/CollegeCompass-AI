import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CollegeCompass-AI — College admissions workspace",
  description: "A structured, source-aware college admissions workspace.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
