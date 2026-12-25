import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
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
  title: "Networking Notes",
  description: "Interactive networking curriculum and study notes.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="h-full m-0 font-sans text-[#ececf1] bg-[#171717]">
        <main className="app-scroll h-full overflow-y-auto p-6 md:p-8 bg-[#171717] text-[#ececf1]">
          {children}
        </main>
      </body>
    </html>
  );
}
