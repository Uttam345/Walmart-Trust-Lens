"use client"

import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Scan, MessageCircle } from "lucide-react"
import { useSessionEmail } from "@/hooks/use-session"

export function Hero() {
  const email = useSessionEmail()

  return (
    <section className="relative overflow-hidden py-20 sm:py-28">
      <div className="absolute inset-0 bg-gradient-to-br from-blue-50 via-white to-green-50" />
      <div className="relative mx-auto max-w-4xl px-4 text-center sm:px-6 lg:px-8">
        <p className="mb-4 inline-block rounded-full bg-white px-3 py-1 text-xs font-medium text-blue-700 shadow-sm">
          A shopping tool by Walmart
        </p>

        <h1 className="text-4xl font-bold leading-tight text-gray-900 sm:text-5xl lg:text-6xl">
          Know before you buy
        </h1>

        <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-gray-600 sm:text-xl">
          Scan a barcode to see the product name, brand and price. Ask the assistant a question.
          Get one simple tip about what you buy.
        </p>

        <div className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row">
          {email ? (
            <>
              <Button asChild size="lg" className="w-full bg-blue-600 text-white hover:bg-blue-700 sm:w-auto">
                <Link href="/scanner">
                  <Scan className="mr-2 h-5 w-5" />
                  Open the scanner
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="w-full sm:w-auto">
                <Link href="/assistant">
                  <MessageCircle className="mr-2 h-5 w-5" />
                  Ask the assistant
                </Link>
              </Button>
            </>
          ) : (
            <>
              <Button asChild size="lg" className="w-full bg-blue-600 text-white hover:bg-blue-700 sm:w-auto">
                <Link href="/auth?mode=signup">
                  <Scan className="mr-2 h-5 w-5" />
                  Create a free account
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="w-full sm:w-auto">
                <Link href="/auth">Sign in</Link>
              </Button>
            </>
          )}
        </div>

        <p className="mt-4 text-sm text-gray-500">
          {email
            ? "Your scans and history are saved to your account."
            : "Free. No card. Sign in takes about 20 seconds."}
        </p>
      </div>
    </section>
  )
}
