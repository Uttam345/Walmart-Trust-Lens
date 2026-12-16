import type React from "react"
import type { Metadata } from "next"
import { Inter } from "next/font/google"
import { Header } from "@/components/header"
import { EnhancedScrollBehavior } from "@/components/enhanced-scroll-behavior"
import { Toaster } from "@/components/ui/toaster"
import "./globals.css"

const inter = Inter({ subsets: ["latin"] })

/** Public site URL from NEXT_PUBLIC_APP_URL, or localhost when it is missing or malformed. */
function siteUrl(): URL {
  try {
    return new URL(process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000")
  } catch {
    return new URL("http://localhost:3000")
  }
}

export const metadata: Metadata = {
  metadataBase: siteUrl(),
  applicationName: "Walmart TrustLens",
  title: {
    default: "Walmart TrustLens - Know before you buy",
    template: "%s - Walmart TrustLens",
  },
  description:
    "Scan a barcode for real product details, ask the shopping assistant a question and get simple eco tips.",
  openGraph: {
    type: "website",
    url: "/",
    siteName: "Walmart TrustLens",
    title: "Walmart TrustLens - Know before you buy",
    description:
      "Scan a barcode for real product details, ask the shopping assistant a question and get simple eco tips.",
  },
  twitter: {
    card: "summary",
    title: "Walmart TrustLens - Know before you buy",
    description:
      "Scan a barcode for real product details, ask the shopping assistant a question and get simple eco tips.",
  },
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={inter.className} suppressHydrationWarning>
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-lg focus:bg-blue-600 focus:px-4 focus:py-2 focus:text-white"
        >
          Skip to content
        </a>
        <EnhancedScrollBehavior />
        <Header />
        <div id="main-content" tabIndex={-1}>
          {children}
        </div>
        <Toaster />
      </body>
    </html>
  )
}
