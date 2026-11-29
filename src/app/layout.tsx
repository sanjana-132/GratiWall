import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";
import { ThemeProvider } from "@/components/theme-provider";

// Main sans-serif font for body text.
const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

// Monospace font used for code/numbers.
const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// Metadata shown in the browser tab, search results, and social previews.
export const metadata: Metadata = {
  title: "GratiWall — Campus Appreciation & Recognition",
  description:
    "GratiWall is Woxsen University's campus appreciation platform — a warm, moderated space to celebrate the faculty, peers, and staff who make campus life better.",
  keywords: [
    "GratiWall",
    "Woxsen University",
    "appreciation",
    "recognition",
    "campus",
    "gratitude",
  ],
  authors: [{ name: "GratiWall @ Woxsen University" }],
  icons: {
    icon: "https://z-cdn.chatglm.cn/z-ai/static/logo.svg",
  },
  openGraph: {
    title: "GratiWall — Campus Appreciation & Recognition",
    description:
      "A warm, moderated space for the Woxsen community to celebrate each other.",
    siteName: "GratiWall",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "GratiWall — Campus Appreciation & Recognition",
    description:
      "A warm, moderated space for the Woxsen community to celebrate each other.",
  },
};

// Root layout that wraps every page: loads fonts, sets up dark/light theme, and mounts the toast popups.
export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased bg-background text-foreground`}
      >
        {/* ThemeProvider enables dark/light mode and applies the class to <html>. */}
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          {children}
          {/* Toaster renders the small pop-up confirmation messages triggered by useToast(). */}
          <Toaster />
        </ThemeProvider>
      </body>
    </html>
  );
}
