import Link from "next/link"
import { Shield, Scan, MessageCircle, Leaf, Clock, Users } from "lucide-react"
import { Button } from "@/components/ui/button"

const icons = {
  scan: Scan,
  chat: MessageCircle,
  leaf: Leaf,
  history: Clock,
  community: Users,
}

export interface SignInGateProps {
  /** What the visitor tried to open, for example "the barcode scanner". */
  feature: string
  description: string
  /** Where to go after sign-in. */
  nextPath: string
  icon?: keyof typeof icons
  /** Short points that explain the value. */
  points: string[]
}

export function SignInGate({ feature, description, nextPath, icon = "scan", points }: SignInGateProps) {
  const Icon = icons[icon]
  const query = `next=${encodeURIComponent(nextPath)}`

  return (
    <main className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-green-50 px-4 py-16">
      <div className="mx-auto w-full max-w-xl">
        <div className="rounded-3xl border border-gray-100 bg-white p-8 shadow-sm sm:p-10">
          <div className="mb-6 flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50">
            <Icon className="h-7 w-7 text-blue-600" />
          </div>

          <h1 className="text-2xl font-bold text-gray-900">Sign in to open {feature}</h1>
          <p className="mt-2 text-gray-600">{description}</p>

          <ul className="mt-6 space-y-2">
            {points.map((point) => (
              <li key={point} className="flex items-start gap-2 text-sm text-gray-600">
                <Shield className="mt-0.5 h-4 w-4 shrink-0 text-green-600" />
                <span>{point}</span>
              </li>
            ))}
          </ul>

          <div className="mt-8 space-y-3">
            <Button asChild size="lg" className="w-full bg-blue-600 text-white hover:bg-blue-700">
              <Link href={`/auth?mode=signup&${query}`}>Create a free account</Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="w-full">
              <Link href={`/auth?${query}`}>I already have an account</Link>
            </Button>
          </div>

          <p className="mt-6 text-center text-sm text-gray-500">
            Free to use. It takes about 20 seconds.
          </p>
        </div>

        <p className="mt-6 text-center text-sm">
          <Link href="/" className="text-gray-500 hover:text-blue-600">
            Back to home
          </Link>
        </p>
      </div>
    </main>
  )
}
