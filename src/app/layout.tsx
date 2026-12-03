import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Communication_center",
  description: "Internal team communication hub and operations portal",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="th">
      <body>{children}</body>
    </html>
  );
}
