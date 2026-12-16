import type { Metadata } from "next"
import Link from "next/link"
import { Shield, Check } from "lucide-react"
import { AuthForm } from "@/components/auth-form"

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in or create an account to use TrustLens.",
}

const points = [
  "Scan barcodes with your camera or by hand",
  "Ask the shopping assistant a question",
  "Keep a list of the products you looked up",
]

/** Only a path on this site is accepted for the redirect. */
function safeNext(value?: string): string {
  if (!value || !value.startsWith("/") || value.startsWith("//")) return "/scanner"
  if (value.includes("\\") || /[\u0000-\u001f\s]/.test(value)) return "/scanner"
  return value
}

export default async function AuthPage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string; next?: string }>
}) {
  const params = await searchParams
  const nextPath = safeNext(params.next)
  const initialMode = params.mode === "signup" ? "signup" : "signin"

  return (
    <main className="min-h-screen bg-gradient-to-b from-blue-50 to-white px-4 py-12 sm:py-16">
      <div className="mx-auto grid w-full max-w-4xl gap-10 lg:grid-cols-2 lg:items-center">
        {/* What the account is for */}
        <div>
          <Link href="/" className="inline-flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600">
              <Shield className="h-5 w-5 text-white" />
            </span>
            <span className="text-lg font-bold text-gray-900">TrustLens</span>
          </Link>

          <h1 className="mt-6 text-3xl font-bold text-gray-900">One account, three tools.</h1>
          <p className="mt-2 text-gray-600">
            One account gives you the scanner, the assistant and your scan history.
          </p>

          <ul className="mt-6 space-y-3">
            {points.map((point) => (
              <li key={point} className="flex items-start gap-2 text-sm text-gray-700">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-green-600" />
                <span>{point}</span>
              </li>
            ))}
          </ul>

          <p className="mt-6 text-sm text-gray-500">
            Just looking?{" "}
            <Link href="/" className="font-medium text-blue-600 hover:underline">
              Go back to the home page
            </Link>
          </p>
        </div>

        {/* The form */}
        <div className="rounded-3xl border border-gray-100 bg-white p-6 shadow-sm sm:p-8">
          <AuthForm initialMode={initialMode} nextPath={nextPath} />
        </div>
      </div>
    </main>
  )
}
