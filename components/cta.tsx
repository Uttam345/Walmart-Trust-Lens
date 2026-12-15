"use client"

import Link from "next/link"
import { Button } from "@/components/ui/button"
import { useSessionEmail } from "@/hooks/use-session"

export function CTA() {
  const email = useSessionEmail()

  return (
    <section className="bg-gradient-to-r from-blue-600 to-green-600 py-20">
      <div className="mx-auto max-w-3xl px-4 text-center sm:px-6 lg:px-8">
        <h2 className="text-3xl font-bold text-white sm:text-4xl">
          {email ? "Start your next scan" : "Ready to try it?"}
        </h2>
        <p className="mx-auto mt-4 max-w-xl text-lg text-blue-50">
          {email
            ? "Look up a product by barcode, or ask the assistant a question."
            : "Make an account, then scan your first product."}
        </p>
        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          {email ? (
            <>
              <Button asChild size="lg" className="w-full bg-white text-blue-700 hover:bg-gray-100 sm:w-auto">
                <Link href="/scanner">Open the scanner</Link>
              </Button>
              <Button
                asChild
                size="lg"
                variant="outline"
                className="w-full border-white bg-transparent text-white hover:bg-white hover:text-blue-700 sm:w-auto"
              >
                <Link href="/assistant">Ask the assistant</Link>
              </Button>
            </>
          ) : (
            <>
              <Button asChild size="lg" className="w-full bg-white text-blue-700 hover:bg-gray-100 sm:w-auto">
                <Link href="/auth?mode=signup">Create a free account</Link>
              </Button>
              <Button
                asChild
                size="lg"
                variant="outline"
                className="w-full border-white bg-transparent text-white hover:bg-white hover:text-blue-700 sm:w-auto"
              >
                <Link href="/auth">Sign in</Link>
              </Button>
            </>
          )}
        </div>
      </div>
    </section>
  )
}
