import type { Metadata, Viewport } from "next";
import { Fraunces, Plus_Jakarta_Sans } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-jakarta", display: "swap" });
const fraunces = Fraunces({ subsets: ["latin"], variable: "--font-fraunces", display: "swap" });

export const metadata: Metadata = {
  title: { default: "Aror Alumni — One University. Countless Connections.", template: "%s · Aror Alumni" },
  description:
    "The official alumni network of Aror University of Art, Architecture, Design & Heritage, Sukkur. Reconnect with classmates and build meaningful professional relationships.",
  icons: { icon: "/aror-logo.jpg" },
};

export const viewport: Viewport = {
  themeColor: "#F8F4EA",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${jakarta.variable} ${fraunces.variable}`}>
      <body className="min-h-dvh font-sans">
        {children}
        <Toaster />
      </body>
    </html>
  );
}
