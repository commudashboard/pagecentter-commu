import type { Metadata } from "next";
import { IBM_Plex_Sans_Thai, Space_Grotesk } from "next/font/google";
import "./globals.css";

const ibmPlexSansThai = IBM_Plex_Sans_Thai({
  subsets: ["thai", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-ibm-thai",
  display: "swap",
});

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-space-grotesk",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Communication_center | ศูนย์กลางการสื่อสารและระบบงานของทีม",
  description:
    "Internal Communication Command Hub — รวมทางลัดระบบงานสำคัญ ประกาศข่าวสาร และผลงานของทีม Communication Center",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="th"
      className={`${ibmPlexSansThai.variable} ${spaceGrotesk.variable} scroll-smooth`}
    >
      <body className="min-h-screen font-sans antialiased">{children}</body>
    </html>
  );
}
