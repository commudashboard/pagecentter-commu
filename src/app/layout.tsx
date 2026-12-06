import type { Metadata } from "next";
import { Anuphan, Inter } from "next/font/google";
import "./globals.css";

const appleLatinFallback = Inter({
  subsets: ["latin"],
  axes: ["opsz"],
  variable: "--font-apple-latin",
  display: "swap",
  adjustFontFallback: false,
});

const appleThaiFallback = Anuphan({
  subsets: ["thai", "latin"],
  variable: "--font-apple-thai",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Communication_center | ศูนย์กลางการสื่อสารและระบบงานของทีม",
  description:
    "Internal Communication Portal — รวมทางลัดระบบงานสำคัญ เครื่องมือเชื่อมต่อ ประกาศข่าวสาร และผลงานของทีม Communication Center",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="th"
      className={`${appleLatinFallback.variable} ${appleThaiFallback.variable} scroll-smooth`}
    >
      <body className="min-h-screen font-sans antialiased">{children}</body>
    </html>
  );
}
