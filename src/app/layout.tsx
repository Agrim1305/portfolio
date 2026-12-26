import type { Metadata, Viewport } from "next";
import { Archivo, Google_Sans, JetBrains_Mono } from "next/font/google";
import { bootScript } from "@/lib/boot-script";
import "./globals.css";
import "./frame.css";

// Everything on the site is set in this, the hero's name included, so it is
// the one font worth preloading.
// Its width moves too: the big numbers open out.
const archivo = Archivo({ variable: "--font-archivo", subsets: ["latin"], axes: ["wdth"] });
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
  "I build software people actually use, from the backend to the AI on top. Computer Science (AI) graduate, December 2026. Full working rights in Australia.";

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

// The browser's own bars and scrollbars, in the page's colour.
export const viewport: Viewport = { themeColor: "#0b0c0f", colorScheme: "dark" };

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
        className={`${archivo.variable} ${jetbrains.variable} ${googleSans.variable} font-sans antialiased`}
      >
        {children}
      </body>
    </html>
  );
}
