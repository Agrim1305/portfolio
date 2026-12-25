import type { Metadata } from "next";
import { Google_Sans, IBM_Plex_Sans, JetBrains_Mono } from "next/font/google";
import { bootScript } from "@/lib/boot-script";
import "./globals.css";
import "./frame.css";

// Everything on the site is set in this, the hero's name included, so it is
// the one font worth preloading.
const plex = IBM_Plex_Sans({ variable: "--font-plex", subsets: ["latin"] });
const jetbrains = JetBrains_Mono({ variable: "--font-jetbrains", subsets: ["latin"], preload: false });
// The Mentorship section only.
const googleSans = Google_Sans({
  variable: "--font-google",
  subsets: ["latin"],
  preload: false,
  // Next has no metrics for it yet to match a fallback to.
  adjustFontFallback: false,
});

// Both taken word for word from the first screen.
const title = "Agrim Sharma | Software engineer in Adelaide";
const description =
  "I build software people actually use. Computer Science (AI) graduate, December 2026. Full working rights in Australia.";

export const metadata: Metadata = {
  metadataBase: new URL("https://agrimsharma.com"),
  title,
  description,
  openGraph: {
    title,
    description,
    url: "/",
    siteName: "Agrim Sharma",
    locale: "en_AU",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    // The head script marks this element before React arrives.
    <html lang="en" data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: bootScript }} />
      </head>
      <body
        className={`${plex.variable} ${jetbrains.variable} ${googleSans.variable} font-sans antialiased`}
      >
        {children}
      </body>
    </html>
  );
}
