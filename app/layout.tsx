import type { Metadata } from "next";
import "./globals.css";
import { ThemeProvider } from "@/components/theme-provider";
import { ThemeToggle } from "@/components/theme-toggle";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://maheshblogs.vercel.app";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Mahesh's Blog",
    template: "%s | Mahesh's Blog",
  },
  description:
    "Technical articles, tutorials, and thoughts on web development, DevOps, and software engineering by Mahesh.",
  keywords: [
    "blog",
    "web development",
    "programming",
    "tutorials",
    "nextjs",
    "react",
    "devops",
    "webrtc",
  ],
  authors: [{ name: "Mahesh Kumar", url: siteUrl }],
  creator: "Mahesh Kumar",
  publisher: "Mahesh Kumar",
  icons: {
    icon: "https://lh3.googleusercontent.com/a/ACg8ocKSLyQh8sqWmrbeN6nUAhgSywnIz7l31JqD6FJumBjqnd88RLrT=s576-c-no",
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "https://maheshblogs.vercel.app",
    siteName: "Mahesh's Blog",
    title: "Mahesh's Blog",
    description:
      "Technical articles, tutorials, and thoughts on web development, DevOps, and software engineering.",
    images: [
      {
        url: "https://lh3.googleusercontent.com/a/ACg8ocKSLyQh8sqWmrbeN6nUAhgSywnIz7l31JqD6FJumBjqnd88RLrT=s576-c-no",
        width: 512,
        height: 512,
        alt: "Mahesh's Blog",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Mahesh's Blog",
    description:
      "Technical articles, tutorials, and thoughts on web development, DevOps, and software engineering.",
    images: ["https://lh3.googleusercontent.com/a/ACg8ocKSLyQh8sqWmrbeN6nUAhgSywnIz7l31JqD6FJumBjqnd88RLrT=s576-c-no"],
    creator: "@mahesh",
  },
  alternates: {
    canonical: siteUrl,
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <meta
          property="og:logo"
          content="https://lh3.googleusercontent.com/a/ACg8ocKSLyQh8sqWmrbeN6nUAhgSywnIz7l31JqD6FJumBjqnd88RLrT=s576-c-no"
        />
        <link rel="icon" type="image/png" href="https://lh3.googleusercontent.com/a/ACg8ocKSLyQh8sqWmrbeN6nUAhgSywnIz7l31JqD6FJumBjqnd88RLrT=s576-c-no" />
        <link rel="apple-touch-icon" href="https://lh3.googleusercontent.com/a/ACg8ocKSLyQh8sqWmrbeN6nUAhgSywnIz7l31JqD6FJumBjqnd88RLrT=s576-c-no" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin=""
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Montserrat:wght@100..900&family=Roboto+Slab:wght@100..900&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          <ThemeToggle />
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
