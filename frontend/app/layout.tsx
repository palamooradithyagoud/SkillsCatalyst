import type { Metadata } from "next";
import { Inter, Caveat, Playfair_Display } from "next/font/google";
import "./globals.css";
import AppShell from "@/components/AppShell";
import QueryProvider from "@/lib/query-provider";
import { AuthProvider } from "@/lib/auth";
import { TransitionProvider } from "@/providers/TransitionProvider";
import { ThemeProvider } from "next-themes";

const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-inter",
});

const caveat = Caveat({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-caveat",
});

const playfair = Playfair_Display({
  subsets: ["latin"],
  style: ["italic", "normal"],
  weight: ["600", "700"],
  display: "swap",
  variable: "--font-serif-display",
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || "https://skillscatalyst.in"),
  title: {
    default: "SkillsCatalyst — Targeted Career Roadmaps & Placement Prep",
    template: "%s | SkillsCatalyst",
  },
  description:
    "Pick a career goal. Get the exact roadmap. Practise until you're interview-ready — with an AI mentor checking your code and resume. Built by students at Vardhaman College of Engineering, Hyderabad.",
  keywords: [
    "SkillsCatalyst",
    "Placement preparation",
    "DSA sheet",
    "Tech interview questions",
    "AI career mentor",
    "ATS resume review",
    "Vardhaman College of Engineering",
    "Career roadmaps",
  ],
  authors: [{ name: "SkillsCatalyst Team" }],
  creator: "SkillsCatalyst",
  publisher: "SkillsCatalyst",
  icons: {
    icon: [
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/favicon.ico", sizes: "any" },
      { url: "/icon.png", type: "image/png" },
      { url: "/favicon-32x32.png", sizes: "32x32", type: "image/png" },
      { url: "/favicon-16x16.png", sizes: "16x16", type: "image/png" },
    ],
    shortcut: "/favicon.ico",
    apple: [
      { url: "/apple-icon.png", sizes: "180x180", type: "image/png" },
      { url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
  },
  manifest: "/site.webmanifest",
  openGraph: {
    type: "website",
    locale: "en_IN",
    url: "https://skillscatalyst.in",
    siteName: "SkillsCatalyst",
    title: "SkillsCatalyst — Targeted Career Roadmaps & Placement Prep",
    description:
      "Pick a career goal. Get the exact roadmap. Practise until you're interview-ready — with an AI mentor checking your code and resume.",
    images: [
      {
        url: "/logo_full_black_v2.png",
        width: 1200,
        height: 630,
        alt: "SkillsCatalyst — Placement Preparation Platform",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "SkillsCatalyst — Targeted Career Roadmaps & Placement Prep",
    description:
      "Pick a career goal. Get the exact roadmap. Practise until you're interview-ready.",
    images: ["/logo_full_black_v2.png"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${caveat.variable} ${playfair.variable}`}
      data-scroll-behavior="smooth"
      suppressHydrationWarning
    >
      <head>
        <link rel="icon" href="/favicon.ico" sizes="any" />
        <link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png" />
        <link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png" />
        <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />
        <link rel="manifest" href="/site.webmanifest" />
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var t=localStorage.getItem("theme");var d=t==="dark"||((!t||t==="system")&&!window.matchMedia("(prefers-color-scheme: light)").matches);document.documentElement.classList.toggle("dark",d);}catch(e){}`,
          }}
        />
      </head>
      <body className={`${inter.className} antialiased flex flex-col min-h-screen bg-white text-[#18191F] dark:bg-[#10110E] dark:text-white`} suppressHydrationWarning>
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
          <QueryProvider>
            <TransitionProvider>
              <AuthProvider>
                <AppShell>{children}</AppShell>
              </AuthProvider>
            </TransitionProvider>
          </QueryProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
